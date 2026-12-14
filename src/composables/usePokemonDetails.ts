import { ref, shallowRef, watch } from 'vue'

import { errorMessage } from '@/api/pokeapi'
import { fetchPokemonDetails } from '@/api/pokemonDetails'
import type { PokemonDetails } from '@/types/pokemon'

/** Loads the details of the Pokémon at `url`; `null` loads nothing. */
export function usePokemonDetails(initialUrl: string | null = null) {
  const url = ref(initialUrl)
  const details = shallowRef<PokemonDetails | null>(null)
  const isLoading = ref(false)
  const error = ref<string | null>(null)
  /** Grows with each load; an answer for an older load is dropped. */
  let generation = 0

  async function load(): Promise<void> {
    const current = ++generation
    const target = url.value
    details.value = null
    error.value = null
    if (!target) {
      isLoading.value = false
      return
    }
    isLoading.value = true
    try {
      const result = await fetchPokemonDetails(target)
      if (current === generation) details.value = result
    } catch (err) {
      if (current === generation) error.value = errorMessage(err)
    } finally {
      if (current === generation) isLoading.value = false
    }
  }

  watch(url, load, { immediate: true })

  /**
   * Shows the Pokémon at `target`. The same URL loads again only if its last load
   * failed in whole or in part; complete details stay as they are.
   */
  function show(target: string): void {
    if (url.value !== target) url.value = target
    else if (error.value || details.value?.failedSections.length) void load()
  }

  return { url, details, isLoading, error, show, retry: load }
}
