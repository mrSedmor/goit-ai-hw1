import { beforeEach, describe, expect, it, vi } from 'vitest'

import { fetchPokemon, fetchPokemonPage } from '@/api/pokeapi'
import { usePokemonList } from '@/composables/usePokemonList'
import type { Pokemon, PokemonCardState } from '@/types/pokemon'

vi.mock('@/api/pokeapi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/pokeapi')>()),
  fetchPokemonPage: vi.fn<typeof fetchPokemonPage>(),
  fetchPokemon: vi.fn<typeof fetchPokemon>(),
}))

const fetchPageMock = vi.mocked(fetchPokemonPage)
const fetchPokemonMock = vi.mocked(fetchPokemon)

function makePokemon(id: number): Pokemon {
  return { id, name: `p${id}`, imageUrl: null, types: [], heightM: 1, weightKg: 1 }
}

function loaded(id: number): PokemonCardState {
  return { status: 'loaded', name: `p${id}`, url: `/pokemon/${id}/`, pokemon: makePokemon(id) }
}

function failed(id: number, error = 'PokeAPI request failed: 429'): PokemonCardState {
  return { status: 'error', name: `p${id}`, url: `/pokemon/${id}/`, error }
}

describe('usePokemonList', () => {
  beforeEach(() => {
    fetchPageMock.mockReset()
    fetchPokemonMock.mockReset()
  })

  it('loads the first page and then the next page', async () => {
    fetchPageMock
      .mockResolvedValueOnce({ cards: [loaded(1), loaded(2)], total: 3, hasMore: true })
      .mockResolvedValueOnce({ cards: [loaded(3)], total: 3, hasMore: false })

    const list = usePokemonList(2)
    const first = list.loadMore()
    expect(list.isInitialLoading.value).toBe(true)
    await first

    expect(fetchPageMock).toHaveBeenLastCalledWith(0, 2)
    expect(list.cards.value.map((c) => c.name)).toEqual(['p1', 'p2'])
    expect(list.isInitialLoading.value).toBe(false)
    expect(list.hasMore.value).toBe(true)

    await list.loadMore()
    expect(fetchPageMock).toHaveBeenLastCalledWith(2, 2)
    expect(list.cards.value.map((c) => c.name)).toEqual(['p1', 'p2', 'p3'])
    expect(list.hasMore.value).toBe(false)
    expect(list.canLoadMore.value).toBe(false)
  })

  it('counts failed cards in the offset of the next page', async () => {
    fetchPageMock
      .mockResolvedValueOnce({ cards: [loaded(1), failed(2)], total: 4, hasMore: true })
      .mockResolvedValueOnce({ cards: [loaded(3), loaded(4)], total: 4, hasMore: false })

    const list = usePokemonList(2)
    await list.loadMore()
    await list.loadMore()

    expect(fetchPageMock).toHaveBeenLastCalledWith(2, 2)
    expect(list.cards.value.map((c) => [c.name, c.status])).toEqual([
      ['p1', 'loaded'],
      ['p2', 'error'],
      ['p3', 'loaded'],
      ['p4', 'loaded'],
    ])
    expect(list.error.value).toBeNull()
  })

  it('retries one failed card', async () => {
    fetchPageMock.mockResolvedValueOnce({ cards: [loaded(1), failed(2)], total: 2, hasMore: false })
    let resolveRetry: (p: Pokemon) => void = () => {}
    fetchPokemonMock.mockReturnValueOnce(new Promise((r) => (resolveRetry = r)))

    const list = usePokemonList(2)
    await list.loadMore()

    const retry = list.retryCard('p2')
    expect(fetchPokemonMock).toHaveBeenCalledWith('/pokemon/2/')
    expect(list.cards.value[1]?.status).toBe('retrying')

    resolveRetry(makePokemon(2))
    await retry
    expect(list.cards.value[1]).toEqual(loaded(2))
    expect(list.cards.value[0]).toEqual(loaded(1))
  })

  it('shows the error again when a card retry fails', async () => {
    fetchPageMock.mockResolvedValueOnce({ cards: [failed(1)], total: 1, hasMore: false })
    fetchPokemonMock.mockRejectedValueOnce(new Error('Network down'))

    const list = usePokemonList(1)
    await list.loadMore()
    await list.retryCard('p1')

    expect(list.cards.value[0]).toEqual(failed(1, 'Network down'))
  })

  it('does not request after the end of the list', async () => {
    fetchPageMock.mockResolvedValueOnce({ cards: [loaded(1)], total: 1, hasMore: false })
    const list = usePokemonList(2)
    await list.loadMore()
    await list.loadMore()
    expect(fetchPageMock).toHaveBeenCalledTimes(1)
  })

  it('ignores a second call while a request is running', async () => {
    fetchPageMock.mockResolvedValue({ cards: [loaded(1)], total: 5, hasMore: true })
    const list = usePokemonList(1)
    await Promise.all([list.loadMore(), list.loadMore()])
    expect(fetchPageMock).toHaveBeenCalledTimes(1)
  })

  it('reports an empty list', async () => {
    fetchPageMock.mockResolvedValueOnce({ cards: [], total: 0, hasMore: false })
    const list = usePokemonList()
    await list.loadMore()
    expect(list.isEmpty.value).toBe(true)
  })

  it('keeps loaded cards on a page error and loads again on retry', async () => {
    fetchPageMock
      .mockResolvedValueOnce({ cards: [loaded(1)], total: 3, hasMore: true })
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce({ cards: [loaded(2)], total: 3, hasMore: true })

    const list = usePokemonList(1)
    await list.loadMore()
    await list.loadMore()

    expect(list.error.value).toBe('Network down')
    expect(list.cards.value).toHaveLength(1)
    expect(list.canLoadMore.value).toBe(false)
    expect(list.isEmpty.value).toBe(false)

    await list.retry()
    expect(list.error.value).toBeNull()
    expect(list.cards.value.map((c) => c.name)).toEqual(['p1', 'p2'])
    expect(fetchPageMock).toHaveBeenLastCalledWith(1, 1)
  })
})
