import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { API_BASE, clearTypeIconCache } from '@/api/pokeapi'
import {
  artworkUrl,
  clearPokemonDetailsCache,
  computeTypeMatchups,
  fetchPokemonDetails,
  evolutionBranches,
  formatApiName,
  formatEvolutionCondition,
  formatGeneration,
  groupEncounters,
  mapAbility,
  pickEnglish,
} from '@/api/pokemonDetails'
import type {
  ApiChainLink,
  ApiEncounter,
  ApiEvolutionDetail,
  ApiPokemon,
  ApiPokemonSpecies,
  ApiType,
} from '@/types/pokemon'

const en = { name: 'en', url: '' }
const ja = { name: 'ja', url: '' }

function res(kind: string, name: string, id: number) {
  return { name, url: `${API_BASE}/${kind}/${id}/` }
}

function type(
  name: string,
  from: { double?: string[]; half?: string[]; none?: string[] },
): ApiType {
  const list = (names: string[] = []) => names.map((n) => ({ name: n, url: '' }))
  return {
    name,
    damage_relations: {
      double_damage_from: list(from.double),
      half_damage_from: list(from.half),
      no_damage_from: list(from.none),
    },
  }
}

function detail(fields: Partial<ApiEvolutionDetail>): ApiEvolutionDetail {
  return {
    trigger: { name: 'level-up', url: '' },
    item: null,
    held_item: null,
    min_level: null,
    min_happiness: null,
    time_of_day: '',
    needs_overworld_rain: false,
    turn_upside_down: false,
    gender: null,
    region: null,
    ...fields,
  }
}

function link(name: string, id: number, details: ApiEvolutionDetail[], next: ApiChainLink[] = []) {
  return {
    species: res('pokemon-species', name, id),
    evolution_details: details,
    evolves_to: next,
  }
}

describe('text helpers', () => {
  it('formats API names', () => {
    expect(formatApiName('kanto-route-2')).toBe('Kanto Route 2')
    expect(formatGeneration('generation-ix')).toBe('Generation IX')
  })

  it('picks the last English text and joins its lines', () => {
    const entries = [
      { flavor_text: 'Old\ftext.', language: en },
      { flavor_text: 'New\ntext­\nhere.', language: en },
      { flavor_text: '日本語', language: ja },
    ]
    expect(pickEnglish(entries, (e) => e.flavor_text)).toBe('New texthere.')
  })

  it('gives null without English text', () => {
    expect(pickEnglish([{ flavor_text: '日本語', language: ja }], (e) => e.flavor_text)).toBeNull()
    expect(pickEnglish([{ flavor_text: '  ', language: en }], (e) => e.flavor_text)).toBeNull()
  })

  it('describes an ability by its short effect, else by its flavor text', () => {
    const flavor = [{ flavor_text: 'Flavor.', language: en }]
    expect(
      mapAbility('lightning-rod', true, {
        name: 'lightning-rod',
        effect_entries: [{ short_effect: 'Draws Electric moves.', language: en }],
        flavor_text_entries: flavor,
      }),
    ).toEqual({ name: 'Lightning Rod', isHidden: true, description: 'Draws Electric moves.' })
    expect(
      mapAbility('x', false, { name: 'x', effect_entries: [], flavor_text_entries: flavor })
        .description,
    ).toBe('Flavor.')
    expect(mapAbility('x', false, null).description).toBeNull()
  })
})

describe('computeTypeMatchups', () => {
  it('multiplies the relations of two types and leaves out ×1', () => {
    // Charizard: fire + flying.
    const fire = type('fire', {
      double: ['water', 'ground', 'rock'],
      half: ['fire', 'grass', 'bug', 'steel', 'fairy', 'ice'],
    })
    const flying = type('flying', {
      double: ['electric', 'ice', 'rock'],
      half: ['grass', 'fighting', 'bug'],
      none: ['ground'],
    })
    expect(computeTypeMatchups([fire, flying])).toEqual([
      { multiplier: 4, types: ['rock'] },
      { multiplier: 2, types: ['electric', 'water'] },
      { multiplier: 0.5, types: ['fairy', 'fighting', 'fire', 'steel'] },
      { multiplier: 0.25, types: ['bug', 'grass'] },
      { multiplier: 0, types: ['ground'] },
    ])
  })

  it('gives no groups for no types', () => {
    expect(computeTypeMatchups([])).toEqual([])
  })
})

describe('formatEvolutionCondition', () => {
  it('formats a level', () => {
    expect(formatEvolutionCondition([detail({ min_level: 16 })])).toBe('Level 16')
  })

  it('formats an item', () => {
    expect(
      formatEvolutionCondition([
        detail({ trigger: { name: 'use-item', url: '' }, item: res('item', 'water-stone', 84) }),
      ]),
    ).toBe('Use Water Stone')
  })

  it('formats a trade with a held item', () => {
    expect(
      formatEvolutionCondition([
        detail({ trigger: { name: 'trade', url: '' }, held_item: res('item', 'metal-coat', 1) }),
      ]),
    ).toBe('Trade holding Metal Coat')
  })

  it('formats friendship at a time of day', () => {
    expect(formatEvolutionCondition([detail({ min_happiness: 160, time_of_day: 'night' })])).toBe(
      'Level up with friendship 160+ at night',
    )
  })

  it('joins different ways with "or" and drops repeats', () => {
    const stone = detail({
      trigger: { name: 'use-item', url: '' },
      item: res('item', 'thunder-stone', 83),
    })
    expect(
      formatEvolutionCondition([stone, stone, { ...stone, region: res('region', 'alola', 7) }]),
    ).toBe('Use Thunder Stone or use Thunder Stone in Alola')
  })

  it('lists the locations of one way together', () => {
    const at = (name: string) => detail({ location: res('location', name, 1) })
    const stone = detail({
      trigger: { name: 'use-item', url: '' },
      item: res('item', 'leaf-stone', 85),
    })
    expect(
      formatEvolutionCondition([
        at('eterna-forest'),
        at('pinwheel-forest'),
        stone,
        at('eterna-forest'),
      ]),
    ).toBe('Level up at Eterna Forest, Pinwheel Forest or use Leaf Stone')
  })

  it('gives null without details', () => {
    expect(formatEvolutionCondition([])).toBeNull()
    expect(formatEvolutionCondition([detail({ trigger: null })])).toBeNull()
  })
})

describe('evolutionBranches', () => {
  const names = (branches: { name: string }[][]) => branches.map((b) => b.map((s) => s.name))

  it('gives one branch for a linear chain', () => {
    const chain = link(
      'bulbasaur',
      1,
      [],
      [
        link(
          'ivysaur',
          2,
          [detail({ min_level: 16 })],
          [link('venusaur', 3, [detail({ min_level: 32 })])],
        ),
      ],
    )
    expect(evolutionBranches(chain)).toEqual([
      [
        {
          id: 1,
          name: 'bulbasaur',
          url: `${API_BASE}/pokemon/1/`,
          imageUrl: artworkUrl(1),
          condition: null,
        },
        expect.objectContaining({ id: 2, name: 'ivysaur', condition: 'Level 16' }),
        expect.objectContaining({ id: 3, name: 'venusaur', condition: 'Level 32' }),
      ],
    ])
  })

  it('gives one branch per last stage', () => {
    const item = (name: string) =>
      detail({ trigger: { name: 'use-item', url: '' }, item: res('item', name, 1) })
    const chain = link(
      'eevee',
      133,
      [],
      [link('vaporeon', 134, [item('water-stone')]), link('jolteon', 135, [item('thunder-stone')])],
    )
    const branches = evolutionBranches(chain)
    expect(names(branches)).toEqual([
      ['eevee', 'vaporeon'],
      ['eevee', 'jolteon'],
    ])
    expect(branches[1]?.[1]?.condition).toBe('Use Thunder Stone')
  })

  it('keeps each child with its own parent', () => {
    const level = (n: number) => [detail({ min_level: n })]
    const chain = link(
      'wurmple',
      265,
      [],
      [
        link('silcoon', 266, level(7), [link('beautifly', 267, level(10))]),
        link('cascoon', 268, level(7), [link('dustox', 269, level(10))]),
      ],
    )
    expect(names(evolutionBranches(chain))).toEqual([
      ['wurmple', 'silcoon', 'beautifly'],
      ['wurmple', 'cascoon', 'dustox'],
    ])
  })

  it('gives no branches when the Pokémon does not evolve', () => {
    expect(evolutionBranches(link('tauros', 128, []))).toEqual([])
  })
})

describe('groupEncounters', () => {
  it('joins the games, methods, levels and chances of one area', () => {
    const encounters: ApiEncounter[] = [
      {
        location_area: res('location-area', 'viridian-forest-area', 1),
        version_details: [
          {
            version: res('version', 'red', 1),
            max_chance: 5,
            encounter_details: [
              { min_level: 3, max_level: 5, chance: 5, method: res('m', 'walk', 1) },
            ],
          },
          {
            version: res('version', 'yellow', 3),
            max_chance: 10,
            encounter_details: [
              { min_level: 8, max_level: 8, chance: 10, method: res('m', 'walk', 1) },
              { min_level: 4, max_level: 4, chance: 1, method: res('m', 'gift', 2) },
            ],
          },
        ],
      },
    ]
    expect(groupEncounters(encounters)).toEqual([
      {
        name: 'Viridian Forest',
        games: ['Red', 'Yellow'],
        methods: ['Walk', 'Gift'],
        minLevel: 3,
        maxLevel: 8,
        maxChance: 10,
      },
    ])
  })
})

/* fetchPokemonDetails */

const rawPokemon: ApiPokemon = {
  id: 25,
  name: 'pikachu',
  height: 4,
  weight: 60,
  base_experience: 112,
  sprites: { front_default: 'sprite.png' },
  types: [{ slot: 1, type: res('type', 'electric', 13) }],
  abilities: [
    { slot: 3, is_hidden: true, ability: res('ability', 'lightning-rod', 31) },
    { slot: 1, is_hidden: false, ability: res('ability', 'static', 9) },
  ],
  stats: [{ base_stat: 35, stat: res('stat', 'hp', 1) }],
  species: res('pokemon-species', 'pikachu', 25),
}

const fullSpecies: ApiPokemonSpecies = {
  id: 25,
  name: 'pikachu',
  capture_rate: 190,
  is_baby: false,
  is_legendary: true,
  is_mythical: false,
  flavor_text_entries: [{ flavor_text: 'Electric\nmouse.', language: en }],
  genera: [{ genus: 'Mouse Pokémon', language: en }],
  generation: res('generation', 'generation-i', 1),
  habitat: res('pokemon-habitat', 'forest', 2),
  evolution_chain: { url: `${API_BASE}/evolution-chain/10/` },
  varieties: [
    { is_default: true, pokemon: res('pokemon', 'pikachu', 25) },
    { is_default: false, pokemon: res('pokemon', 'pikachu-gmax', 10199) },
  ],
}

/** Species with nothing optional: no texts, habitat, generation, chain or other forms. */
const bareSpecies: ApiPokemonSpecies = {
  ...fullSpecies,
  capture_rate: null,
  is_legendary: false,
  flavor_text_entries: [{ flavor_text: 'ピカチュウ', language: ja }],
  genera: [],
  generation: null,
  habitat: null,
  evolution_chain: null,
  varieties: [{ is_default: true, pokemon: res('pokemon', 'pikachu', 25) }],
}

const responses: Record<string, unknown> = {
  [`${API_BASE}/pokemon/25/`]: rawPokemon,
  [`${API_BASE}/type/electric`]: {
    ...type('electric', { double: ['ground'], half: ['electric', 'flying', 'steel'] }),
    sprites: { 'generation-ix': { 'scarlet-violet': { symbol_icon: 'electric.png' } } },
  },
  [`${API_BASE}/ability/9/`]: {
    name: 'static',
    effect_entries: [{ short_effect: 'May paralyze on contact.', language: en }],
    flavor_text_entries: [],
  },
  [`${API_BASE}/ability/31/`]: {
    name: 'lightning-rod',
    effect_entries: [{ short_effect: 'Draws in Electric moves.', language: en }],
    flavor_text_entries: [],
  },
  [`${API_BASE}/pokemon/25/encounters`]: [],
  [`${API_BASE}/evolution-chain/10/`]: {
    chain: link('pichu', 172, [], [link('pikachu', 25, [detail({ min_happiness: 220 })])]),
  },
}

function stubFetch(overrides: Record<string, unknown> = {}) {
  const all: Record<string, unknown> = {
    ...responses,
    [`${API_BASE}/pokemon-species/25/`]: fullSpecies,
    ...overrides,
  }
  const fetchMock = vi.fn<typeof fetch>(async (input) => {
    const url = String(input)
    if (!(url in all)) return new Response('{}', { status: 404 })
    const body = all[url]
    if (body instanceof Error) throw body
    return new Response(JSON.stringify(body), { status: 200 })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Every text value in the result, to look for "undefined" and "null". */
function allValues(value: unknown): unknown[] {
  if (Array.isArray(value)) return value.flatMap(allValues)
  if (value && typeof value === 'object') return Object.values(value).flatMap(allValues)
  return [value]
}

describe('fetchPokemonDetails', () => {
  beforeEach(() => {
    clearTypeIconCache()
    clearPokemonDetailsCache()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('loads every section', async () => {
    stubFetch()
    const details = await fetchPokemonDetails(`${API_BASE}/pokemon/25/`)

    expect(details.pokemon).toMatchObject({ id: 25, name: 'pikachu', heightM: 0.4 })
    expect(details.pokemon.types).toEqual([{ name: 'electric', iconUrl: 'electric.png' }])
    expect(details).toMatchObject({
      speciesId: 25,
      description: 'Electric mouse.',
      genus: 'Mouse Pokémon',
      generation: 'Generation I',
      habitat: 'Forest',
      baseExperience: 112,
      captureRate: 190,
      rarity: ['Legendary'],
      stats: [{ name: 'HP', value: 35 }],
      failedSections: [],
    })
    expect(details.abilities.map((a) => [a.name, a.isHidden])).toEqual([
      ['Static', false],
      ['Lightning Rod', true],
    ])
    expect(details.matchups[0]).toEqual({ multiplier: 2, types: ['ground'] })
    expect(details.evolution.map((branch) => branch.map((s) => s.name))).toEqual([
      ['pichu', 'pikachu'],
    ])
    expect(details.evolution[0]?.[1]?.condition).toBe('Level up with friendship 220+')
    expect(details.forms.map((f) => [f.name, f.url])).toEqual([
      ['pikachu-gmax', `${API_BASE}/pokemon/10199/`],
    ])
    expect(details.locations).toEqual([])
  })

  it('leaves out the fields PokeAPI has no value for', async () => {
    stubFetch({
      [`${API_BASE}/pokemon-species/25/`]: bareSpecies,
      [`${API_BASE}/pokemon/25/`]: { ...rawPokemon, base_experience: null },
    })
    const details = await fetchPokemonDetails(`${API_BASE}/pokemon/25/`)

    for (const key of [
      'description',
      'genus',
      'generation',
      'habitat',
      'baseExperience',
      'captureRate',
    ]) {
      expect(details).not.toHaveProperty(key)
    }
    expect(details.rarity).toEqual([])
    expect(details.evolution).toEqual([])
    expect(details.forms).toEqual([])
    expect(details.failedSections).toEqual([])
    const values = allValues(details)
    expect(values).not.toContain(undefined)
    expect(values.filter((v) => typeof v === 'string' && /undefined|null|^$/.test(v))).toEqual([])
  })

  it('marks failed optional sections and keeps the rest', async () => {
    stubFetch({
      [`${API_BASE}/pokemon/25/encounters`]: new TypeError('Failed to fetch'),
      [`${API_BASE}/evolution-chain/10/`]: new TypeError('Failed to fetch'),
      [`${API_BASE}/ability/9/`]: new TypeError('Failed to fetch'),
    })
    const details = await fetchPokemonDetails(`${API_BASE}/pokemon/25/`)

    expect([...details.failedSections].sort()).toEqual(['abilities', 'evolution', 'locations'])
    expect(details.locations).toEqual([])
    expect(details.evolution).toEqual([])
    expect(details.abilities.map((a) => a.description)).toEqual([null, 'Draws in Electric moves.'])
    expect(details.description).toBe('Electric mouse.')
  })

  it('marks matchups as failed when a type does not load', async () => {
    stubFetch({ [`${API_BASE}/type/electric`]: new TypeError('Failed to fetch') })
    const details = await fetchPokemonDetails(`${API_BASE}/pokemon/25/`)

    expect(details.failedSections).toEqual(['matchups'])
    expect(details.matchups).toEqual([])
    expect(details.pokemon.types).toEqual([{ name: 'electric', iconUrl: null }])
  })

  it('fails when the species does not load', async () => {
    stubFetch({ [`${API_BASE}/pokemon-species/25/`]: new TypeError('Failed to fetch') })
    await expect(fetchPokemonDetails(`${API_BASE}/pokemon/25/`)).rejects.toThrow('Failed to fetch')
  })

  it('caches complete details but loads again after a failed section', async () => {
    const fetchMock = stubFetch()
    await fetchPokemonDetails(`${API_BASE}/pokemon/25/`)
    const calls = fetchMock.mock.calls.length
    await fetchPokemonDetails(`${API_BASE}/pokemon/25/`)
    expect(fetchMock).toHaveBeenCalledTimes(calls)

    clearPokemonDetailsCache()
    stubFetch({ [`${API_BASE}/pokemon/25/encounters`]: new TypeError('Failed to fetch') })
    await fetchPokemonDetails(`${API_BASE}/pokemon/25/`)
    const retryMock = stubFetch()
    const details = await fetchPokemonDetails(`${API_BASE}/pokemon/25/`)
    expect(retryMock).toHaveBeenCalled()
    expect(details.failedSections).toEqual([])
  })
})
