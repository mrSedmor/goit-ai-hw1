import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  ALL_POKEMON_LIMIT,
  API_BASE,
  REQUEST_TIMEOUT_MS,
  clearPokemonNamesCache,
  clearTypeIconCache,
  decimetresToMetres,
  fetchPokemon,
  fetchPokemonPage,
  fetchPokemonSearchPage,
  fetchTypeIcon,
  getTypeIconUrl,
  hectogramsToKilograms,
  isSearchableQuery,
  mapPokemon,
  normalizeQuery,
} from '@/api/pokeapi'
import type { ApiPokemon } from '@/types/pokemon'

const rawPikachu: ApiPokemon = {
  id: 25,
  name: 'pikachu',
  height: 4,
  weight: 60,
  sprites: {
    front_default: 'sprite.png',
    other: { 'official-artwork': { front_default: 'artwork.png' } },
  },
  types: [{ slot: 1, type: { name: 'electric', url: `${API_BASE}/type/13/` } }],
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status })
}

describe('unit conversion', () => {
  it('converts decimetres to metres', () => {
    expect(decimetresToMetres(4)).toBe(0.4)
    expect(decimetresToMetres(17)).toBe(1.7)
  })

  it('converts hectograms to kilograms', () => {
    expect(hectogramsToKilograms(60)).toBe(6)
    expect(hectogramsToKilograms(905)).toBe(90.5)
  })
})

describe('mapPokemon', () => {
  it('maps the API shape to a card model', () => {
    const types = [{ name: 'electric', iconUrl: 'electric.png' }]
    expect(mapPokemon(rawPikachu, types)).toEqual({
      id: 25,
      name: 'pikachu',
      imageUrl: 'artwork.png',
      types,
      heightM: 0.4,
      weightKg: 6,
    })
  })

  it('falls back to the default sprite, then to null', () => {
    const noArtwork = { ...rawPikachu, sprites: { front_default: 'sprite.png' } }
    expect(mapPokemon(noArtwork, []).imageUrl).toBe('sprite.png')

    const noImages = { ...rawPikachu, sprites: { front_default: null } }
    expect(mapPokemon(noImages, []).imageUrl).toBeNull()
  })
})

describe('type icons', () => {
  beforeEach(() => clearTypeIconCache())
  afterEach(() => vi.unstubAllGlobals())

  it('reads the Scarlet/Violet symbol icon', () => {
    expect(
      getTypeIconUrl({
        name: 'fire',
        sprites: { 'generation-ix': { 'scarlet-violet': { symbol_icon: 'fire.png' } } },
      }),
    ).toBe('fire.png')
    expect(getTypeIconUrl({ name: 'stellar', sprites: {} })).toBeNull()
  })

  it('requests each type only once', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonResponse({
        name: 'fire',
        sprites: { 'generation-ix': { 'scarlet-violet': { symbol_icon: 'fire.png' } } },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const [first, second] = await Promise.all([fetchTypeIcon('fire'), fetchTypeIcon('fire')])
    expect(first).toBe('fire.png')
    expect(second).toBe('fire.png')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('gives null when the type request fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(async () => jsonResponse({}, 500)),
    )
    await expect(fetchTypeIcon('fire')).resolves.toBeNull()
  })

  it('requests a type again after a failed request', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(
        jsonResponse({
          name: 'fire',
          sprites: { 'generation-ix': { 'scarlet-violet': { symbol_icon: 'fire.png' } } },
        }),
      )
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchTypeIcon('fire')).resolves.toBeNull()
    await expect(fetchTypeIcon('fire')).resolves.toBe('fire.png')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})

describe('fetchPokemonPage', () => {
  beforeEach(() => clearTypeIconCache())
  afterEach(() => vi.unstubAllGlobals())

  it('loads a list page with details and type icons', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = String(input)
      if (url.startsWith(`${API_BASE}/pokemon?`)) {
        return jsonResponse({
          count: 1350,
          next: `${API_BASE}/pokemon?offset=1&limit=1`,
          results: [{ name: 'pikachu', url: `${API_BASE}/pokemon/25/` }],
        })
      }
      if (url === `${API_BASE}/pokemon/25/`) return jsonResponse(rawPikachu)
      if (url === `${API_BASE}/type/electric`) {
        return jsonResponse({
          name: 'electric',
          sprites: { 'generation-ix': { 'scarlet-violet': { symbol_icon: 'electric.png' } } },
        })
      }
      throw new Error(`Unexpected URL ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    const page = await fetchPokemonPage(0, 1)

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE}/pokemon?limit=1&offset=0`,
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
    expect(page.total).toBe(1350)
    expect(page.hasMore).toBe(true)
    expect(page.cards).toHaveLength(1)
    const card = page.cards[0]
    expect(card?.status).toBe('loaded')
    if (card?.status !== 'loaded') return
    expect(card.pokemon.types).toEqual([{ name: 'electric', iconUrl: 'electric.png' }])
  })

  it('keeps loaded cards and marks failed ones when one detail request fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(async (input) => {
        const url = String(input)
        if (url.startsWith(`${API_BASE}/pokemon?`)) {
          return jsonResponse({
            count: 2,
            next: null,
            results: [
              { name: 'pikachu', url: `${API_BASE}/pokemon/25/` },
              { name: 'raichu', url: `${API_BASE}/pokemon/26/` },
            ],
          })
        }
        if (url === `${API_BASE}/pokemon/25/`) return jsonResponse(rawPikachu)
        if (url === `${API_BASE}/pokemon/26/`) return jsonResponse({}, 429)
        return jsonResponse({ name: 'electric', sprites: {} })
      }),
    )

    const page = await fetchPokemonPage(0, 2)

    expect(page.cards.map((c) => [c.name, c.status])).toEqual([
      ['pikachu', 'loaded'],
      ['raichu', 'error'],
    ])
    const failed = page.cards[1]
    expect(failed?.status === 'error' && failed.error).toBe('PokeAPI request failed: 429')
    expect(failed?.url).toBe(`${API_BASE}/pokemon/26/`)
  })

  it('throws when the list request fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(async () => jsonResponse({}, 503)),
    )
    await expect(fetchPokemonPage(0, 24)).rejects.toThrow('PokeAPI request failed: 503')
  })
})

describe('normalizeQuery', () => {
  it('trims, lowers the case and joins words with -', () => {
    expect(normalizeQuery('  PIKA ')).toBe('pika')
    expect(normalizeQuery('Mr  Mime')).toBe('mr-mime')
  })

  it('drops punctuation, as PokeAPI names have none', () => {
    expect(normalizeQuery('Mr. Mime')).toBe('mr-mime')
    expect(normalizeQuery('Mime Jr.')).toBe('mime-jr')
    expect(normalizeQuery("Farfetch'd")).toBe('farfetchd')
    expect(normalizeQuery('Sirfetch’d')).toBe('sirfetchd')
  })

  it('drops accents', () => {
    expect(normalizeQuery('Flabébé')).toBe('flabebe')
  })

  it('tells a query with nothing searchable from one with Latin letters or digits', () => {
    expect(isSearchableQuery('Пікачу')).toBe(false)
    expect(isSearchableQuery('!!!')).toBe(false)
    expect(isSearchableQuery('Mr. Mime')).toBe(true)
    expect(isSearchableQuery('25')).toBe(true)
  })

  it('keeps the - of names that have one', () => {
    expect(normalizeQuery('Ho-Oh')).toBe('ho-oh')
    expect(normalizeQuery('Porygon-Z')).toBe('porygon-z')
  })
})

describe('fetchPokemonSearchPage', () => {
  const allNames = ['pikachu', 'raichu', 'bulbasaur', 'pichu'].map((name, index) => ({
    name,
    url: `${API_BASE}/pokemon/${index + 1}/`,
  }))

  function stubApi(): ReturnType<typeof vi.fn<typeof fetch>> {
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = String(input)
      if (url === `${API_BASE}/pokemon?limit=${ALL_POKEMON_LIMIT}`) {
        return jsonResponse({ count: allNames.length, next: null, results: allNames })
      }
      const entry = allNames.find((e) => e.url === url)
      if (entry) return jsonResponse({ ...rawPikachu, name: entry.name, types: [] })
      throw new Error(`Unexpected URL ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  beforeEach(() => clearPokemonNamesCache())
  afterEach(() => vi.unstubAllGlobals())

  it('finds names that contain the query, case ignored', async () => {
    stubApi()
    const page = await fetchPokemonSearchPage('CHU', 0, 24)
    expect(page.cards.map((c) => c.name)).toEqual(['pikachu', 'raichu', 'pichu'])
    expect(page.cards.every((c) => c.status === 'loaded')).toBe(true)
    expect(page.total).toBe(3)
    expect(page.hasMore).toBe(false)
  })

  it('finds a name typed with punctuation', async () => {
    stubApi()
    const page = await fetchPokemonSearchPage("Pika'chu.", 0, 24)
    expect(page.cards.map((c) => c.name)).toEqual(['pikachu'])
  })

  it('returns the matches page by page', async () => {
    stubApi()
    const first = await fetchPokemonSearchPage('chu', 0, 2)
    expect(first.cards.map((c) => c.name)).toEqual(['pikachu', 'raichu'])
    expect(first.hasMore).toBe(true)

    const second = await fetchPokemonSearchPage('chu', 2, 2)
    expect(second.cards.map((c) => c.name)).toEqual(['pichu'])
    expect(second.hasMore).toBe(false)
  })

  it('returns an empty page when nothing matches', async () => {
    stubApi()
    await expect(fetchPokemonSearchPage('zzzz', 0, 24)).resolves.toEqual({
      cards: [],
      total: 0,
      hasMore: false,
    })
  })

  it('finds nothing, without requests, for a query with nothing searchable', async () => {
    const fetchMock = stubApi()
    for (const query of ['Пікачу', 'ピカチュウ', '!!!']) {
      await expect(fetchPokemonSearchPage(query, 0, 24)).resolves.toEqual({
        cards: [],
        total: 0,
        hasMore: false,
      })
    }
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('requests the list of names only once', async () => {
    const fetchMock = stubApi()
    await fetchPokemonSearchPage('zzzz', 0, 24)
    await fetchPokemonSearchPage('yyyy', 0, 24)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('requests the list of names again after a failed request', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({}, 503))
      .mockResolvedValueOnce(jsonResponse({ count: 0, next: null, results: [] }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchPokemonSearchPage('pika', 0, 24)).rejects.toThrow(
      'PokeAPI request failed: 503',
    )
    await expect(fetchPokemonSearchPage('pika', 0, 24)).resolves.toMatchObject({ total: 0 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})

describe('request timeout', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('turns a request that hangs into an error after the timeout', async () => {
    vi.useFakeTimers()
    // A request that never answers; it rejects only when its signal aborts.
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(
        (_input, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () =>
              reject(new DOMException('The operation was aborted.', 'AbortError')),
            )
          }),
      ),
    )

    const result = fetchPokemon(`${API_BASE}/pokemon/25/`).catch((err: unknown) => err)
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS)

    const error = await result
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toBe(
      `PokeAPI request timed out after ${REQUEST_TIMEOUT_MS / 1000} s`,
    )
  })
})
