import { computed, ref, shallowRef } from 'vue'

import { errorMessage, fetchPokemon, fetchPokemonPage } from '@/api/pokeapi'
import type { PokemonCardState } from '@/types/pokemon'

export const PAGE_SIZE = 24

export function usePokemonList(pageSize = PAGE_SIZE) {
  const cards = shallowRef<PokemonCardState[]>([])
  const total = ref<number | null>(null)
  const isLoading = ref(false)
  const error = ref<string | null>(null)
  const hasMore = ref(true)
  /** Offset of the next page: counts every card, failed ones too. */
  let nextOffset = 0

  const isInitialLoading = computed(() => isLoading.value && cards.value.length === 0)
  const isEmpty = computed(
    () => !isLoading.value && !error.value && !hasMore.value && cards.value.length === 0,
  )
  const canLoadMore = computed(() => hasMore.value && !error.value)

  async function loadMore(): Promise<void> {
    if (isLoading.value || !canLoadMore.value) return

    isLoading.value = true
    try {
      const page = await fetchPokemonPage(nextOffset, pageSize)
      cards.value = [...cards.value, ...page.cards]
      nextOffset += page.cards.length
      total.value = page.total
      hasMore.value = page.hasMore && page.cards.length > 0
    } catch (err) {
      error.value = errorMessage(err)
    } finally {
      isLoading.value = false
    }
  }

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
    replaceCard(name, { status: 'retrying', name, url })
    try {
      const pokemon = await fetchPokemon(url)
      replaceCard(name, { status: 'loaded', name, url, pokemon })
    } catch (err) {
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
