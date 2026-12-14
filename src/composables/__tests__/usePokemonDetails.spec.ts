import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

import { fetchPokemonDetails } from '@/api/pokemonDetails'
import { usePokemonDetails } from '@/composables/usePokemonDetails'
import type { PokemonDetails } from '@/types/pokemon'

vi.mock('@/api/pokemonDetails', () => ({
  fetchPokemonDetails: vi.fn<typeof fetchPokemonDetails>(),
}))

const fetchMock = vi.mocked(fetchPokemonDetails)

function makeDetails(id: number): PokemonDetails {
  return {
    pokemon: { id, name: `p${id}`, imageUrl: null, types: [], heightM: 1, weightKg: 1 },
    speciesId: id,
    rarity: [],
    stats: [],
    abilities: [],
    matchups: [],
    evolution: [],
    forms: [],
    locations: [],
    failedSections: [],
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

async function flush(): Promise<void> {
  await new Promise((r) => setTimeout(r, 0))
}

describe('usePokemonDetails', () => {
  beforeEach(() => fetchMock.mockReset())

  it('loads the details of the URL', async () => {
    fetchMock.mockResolvedValueOnce(makeDetails(1))
    const { details, isLoading } = usePokemonDetails('/pokemon/1/')
    expect(isLoading.value).toBe(true)
    await flush()

    expect(fetchMock).toHaveBeenCalledWith('/pokemon/1/')
    expect(details.value?.pokemon.id).toBe(1)
    expect(isLoading.value).toBe(false)
  })

  it('drops the answer for a previous URL', async () => {
    const slow = deferred<PokemonDetails>()
    fetchMock.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(makeDetails(2))
    const { details, isLoading, show } = usePokemonDetails('/pokemon/1/')

    show('/pokemon/2/')
    await nextTick()
    await flush()
    slow.resolve(makeDetails(1))
    await flush()

    expect(details.value?.pokemon.id).toBe(2)
    expect(isLoading.value).toBe(false)
  })

  it('shows an error and loads again on retry', async () => {
    fetchMock
      .mockRejectedValueOnce(new Error('PokeAPI request failed: 500'))
      .mockResolvedValueOnce(makeDetails(1))
    const { details, error, retry } = usePokemonDetails('/pokemon/1/')
    await flush()
    expect(error.value).toBe('PokeAPI request failed: 500')
    expect(details.value).toBeNull()

    await retry()
    expect(error.value).toBeNull()
    expect(details.value?.pokemon.id).toBe(1)
  })

  it('loads the same URL again after a failed load', async () => {
    fetchMock
      .mockRejectedValueOnce(new Error('Failed to fetch'))
      .mockResolvedValueOnce(makeDetails(1))
    const { details, error, show } = usePokemonDetails('/pokemon/1/')
    await flush()
    expect(error.value).toBe('Failed to fetch')

    show('/pokemon/1/')
    await flush()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(error.value).toBeNull()
    expect(details.value?.pokemon.id).toBe(1)
  })

  it('loads the same URL again after a partial load', async () => {
    fetchMock
      .mockResolvedValueOnce({ ...makeDetails(1), failedSections: ['locations'] })
      .mockResolvedValueOnce(makeDetails(1))
    const { details, show } = usePokemonDetails('/pokemon/1/')
    await flush()

    show('/pokemon/1/')
    await flush()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(details.value?.failedSections).toEqual([])
  })

  it('keeps complete details of the same URL without a new request', async () => {
    fetchMock.mockResolvedValueOnce(makeDetails(1))
    const { details, show } = usePokemonDetails('/pokemon/1/')
    await flush()

    show('/pokemon/1/')
    await flush()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(details.value?.pokemon.id).toBe(1)
  })
})
