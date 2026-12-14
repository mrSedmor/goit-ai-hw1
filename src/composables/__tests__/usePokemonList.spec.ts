import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'

import { fetchPokemon, fetchPokemonPage, fetchPokemonSearchPage } from '@/api/pokeapi'
import { usePokemonList } from '@/composables/usePokemonList'
import type { Pokemon, PokemonCardState, PokemonPage } from '@/types/pokemon'

vi.mock('@/api/pokeapi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/pokeapi')>()),
  fetchPokemonPage: vi.fn<typeof fetchPokemonPage>(),
  fetchPokemonSearchPage: vi.fn<typeof fetchPokemonSearchPage>(),
  fetchPokemon: vi.fn<typeof fetchPokemon>(),
}))

const fetchPageMock = vi.mocked(fetchPokemonPage)
const fetchPokemonMock = vi.mocked(fetchPokemon)
const fetchSearchMock = vi.mocked(fetchPokemonSearchPage)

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
    fetchSearchMock.mockReset()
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

  it('loads search results page by page when a query is given', async () => {
    fetchSearchMock
      .mockResolvedValueOnce({ cards: [loaded(1), loaded(2)], total: 3, hasMore: true })
      .mockResolvedValueOnce({ cards: [loaded(3)], total: 3, hasMore: false })

    const list = usePokemonList(2, 'chu')
    await list.loadMore()
    await list.loadMore()

    expect(fetchSearchMock).toHaveBeenNthCalledWith(1, 'chu', 0, 2)
    expect(fetchSearchMock).toHaveBeenNthCalledWith(2, 'chu', 2, 2)
    expect(fetchPageMock).not.toHaveBeenCalled()
    expect(list.cards.value.map((c) => c.name)).toEqual(['p1', 'p2', 'p3'])
    expect(list.total.value).toBe(3)
    expect(list.hasMore.value).toBe(false)
  })

  it('reports an empty search result', async () => {
    fetchSearchMock.mockResolvedValueOnce({ cards: [], total: 0, hasMore: false })
    const list = usePokemonList(2, 'zzzz')
    await list.loadMore()
    expect(list.isEmpty.value).toBe(true)
  })

  describe('when the query changes', () => {
    function deferredPage() {
      let resolve: (page: PokemonPage) => void = () => {}
      const promise = new Promise<PokemonPage>((r) => (resolve = r))
      return { promise, resolve }
    }

    it('drops the answer for the old query and loads the new one', async () => {
      const oldPage = deferredPage()
      fetchSearchMock
        .mockReturnValueOnce(oldPage.promise)
        .mockResolvedValueOnce({ cards: [loaded(2)], total: 1, hasMore: false })

      const query = ref('a')
      const list = usePokemonList(2, query)
      const oldLoad = list.loadMore()

      query.value = 'b'
      await nextTick()
      await vi.waitFor(() => expect(list.cards.value.map((c) => c.name)).toEqual(['p2']))
      expect(fetchSearchMock).toHaveBeenLastCalledWith('b', 0, 2)

      oldPage.resolve({ cards: [loaded(1)], total: 5, hasMore: true })
      await oldLoad
      expect(list.cards.value.map((c) => c.name)).toEqual(['p2'])
      expect(list.total.value).toBe(1)
      expect(list.hasMore.value).toBe(false)
      expect(list.isLoading.value).toBe(false)
    })

    it('drops an error for the old query', async () => {
      let rejectOld: (err: Error) => void = () => {}
      fetchSearchMock
        .mockReturnValueOnce(new Promise((_r, reject) => (rejectOld = reject)))
        .mockResolvedValueOnce({ cards: [loaded(2)], total: 1, hasMore: false })

      const query = ref('a')
      const list = usePokemonList(2, query)
      const oldLoad = list.loadMore()
      query.value = 'b'
      await nextTick()
      await vi.waitFor(() => expect(list.cards.value).toHaveLength(1))

      rejectOld(new Error('Network down'))
      await oldLoad
      expect(list.error.value).toBeNull()
      expect(list.cards.value.map((c) => c.name)).toEqual(['p2'])
    })

    it('starts from the first page with a clean state', async () => {
      fetchSearchMock.mockRejectedValueOnce(new Error('Network down'))
      const allPage = deferredPage()
      fetchPageMock.mockReturnValueOnce(allPage.promise)

      const query = ref('a')
      const list = usePokemonList(2, query)
      await list.loadMore()
      expect(list.error.value).toBe('Network down')

      query.value = ''
      await nextTick()
      expect(list.error.value).toBeNull()
      expect(list.isInitialLoading.value).toBe(true)

      allPage.resolve({ cards: [loaded(1)], total: 3, hasMore: true })
      await vi.waitFor(() => expect(list.cards.value.map((c) => c.name)).toEqual(['p1']))
      expect(fetchPageMock).toHaveBeenLastCalledWith(0, 2)
      expect(list.hasMore.value).toBe(true)
    })

    it('ignores a card retry that ends after the query changed', async () => {
      fetchSearchMock
        .mockResolvedValueOnce({ cards: [failed(1)], total: 1, hasMore: false })
        .mockResolvedValueOnce({ cards: [failed(1)], total: 1, hasMore: false })
      let resolveRetry: (p: Pokemon) => void = () => {}
      fetchPokemonMock.mockReturnValueOnce(new Promise((r) => (resolveRetry = r)))

      const query = ref('p')
      const list = usePokemonList(2, query)
      await list.loadMore()
      const retry = list.retryCard('p1')

      query.value = 'p1'
      await nextTick()
      await vi.waitFor(() => expect(fetchSearchMock).toHaveBeenCalledTimes(2))
      await vi.waitFor(() => expect(list.cards.value).toEqual([failed(1)]))

      resolveRetry(makePokemon(1))
      await retry
      expect(list.cards.value).toEqual([failed(1)])
    })
  })
})
