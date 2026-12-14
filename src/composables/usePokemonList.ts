import { computed, ref, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'

import { errorMessage, fetchPokemon, fetchPokemonPage, fetchPokemonSearchPage } from '@/api/pokeapi'
import type { PokemonCardState } from '@/types/pokemon'

export const PAGE_SIZE = 24

/**
 * Lists all Pokémon, or with a non-empty `query` only those whose name contains it.
 * A new query clears the list and loads its first page.
 */
export function usePokemonList(pageSize = PAGE_SIZE, query: MaybeRefOrGetter<string> = '') {
  const cards = shallowRef<PokemonCardState[]>([])
  const total = ref<number | null>(null)
  const isLoading = ref(false)
  const error = ref<string | null>(null)
  const hasMore = ref(true)
  /** Offset of the next page: counts every card, failed ones too. */
  let nextOffset = 0
  /** Grows with each new query; an answer for an older query is dropped. */
  let generation = 0

  const isInitialLoading = computed(() => isLoading.value && cards.value.length === 0)
  const isEmpty = computed(
    () => !isLoading.value && !error.value && !hasMore.value && cards.value.length === 0,
  )
  const canLoadMore = computed(() => hasMore.value && !error.value)

  async function loadMore(): Promise<void> {
    if (isLoading.value || !canLoadMore.value) return

    const current = generation
    const search = toValue(query)
    isLoading.value = true
    try {
      const page = search
        ? await fetchPokemonSearchPage(search, nextOffset, pageSize)
        : await fetchPokemonPage(nextOffset, pageSize)
      if (current !== generation) return
      cards.value = [...cards.value, ...page.cards]
      nextOffset += page.cards.length
      total.value = page.total
      hasMore.value = page.hasMore && page.cards.length > 0
    } catch (err) {
      if (current !== generation) return
      error.value = errorMessage(err)
    } finally {
      if (current === generation) isLoading.value = false
    }
  }

  function reset(): void {
    generation += 1
    cards.value = []
    total.value = null
    isLoading.value = false
    error.value = null
    hasMore.value = true
    nextOffset = 0
  }

  watch(
    () => toValue(query),
    () => {
      reset()
      void loadMore()
    },
  )

  async function retry(): Promise<void> {
    error.value = null
    await loadMore()
  }

  function replaceCard(name: string, next: PokemonCardState): void {
    cards.value = cards.value.map((card) => (card.name === name ? next : card))
  }

  /** Loads the details of one failed card again. */
  async function retryCard(name: string): Promise<void> {
    const card = cards.value.find((c) => c.name === name)
    if (!card || card.status !== 'error') return

    const { url } = card
    const current = generation
    replaceCard(name, { status: 'retrying', name, url })
    try {
      const pokemon = await fetchPokemon(url)
      if (current !== generation) return
      replaceCard(name, { status: 'loaded', name, url, pokemon })
    } catch (err) {
      if (current !== generation) return
      replaceCard(name, { status: 'error', name, url, error: errorMessage(err) })
    }
  }

  return {
    cards,
    total,
    isLoading,
    isInitialLoading,
    isEmpty,
    error,
    hasMore,
    canLoadMore,
    loadMore,
    retry,
    retryCard,
  }
}
