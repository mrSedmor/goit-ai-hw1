<script setup lang="ts">
import { useInfiniteScroll } from '@vueuse/core'
import { computed, ref, shallowRef } from 'vue'

import { isSearchableQuery } from '@/api/pokeapi'
import { PAGE_SIZE, usePokemonList } from '@/composables/usePokemonList'
import type { Pokemon } from '@/types/pokemon'
import PokemonCard from './PokemonCard.vue'
import PokemonDetailsModal from './PokemonDetailsModal.vue'
import PokemonErrorCard from './PokemonErrorCard.vue'

/** Search text as typed, trimmed; empty shows all Pokémon. */
const { query = '' } = defineProps<{ query?: string }>()

const emptyDescription = computed(() => {
  if (!query) return 'The Pokédex is empty right now.'
  if (!isSearchableQuery(query))
    return 'Search by the English name in Latin letters, e.g. “pikachu”.'
  return `No Pokémon match “${query}”.`
})

const {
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
} = usePokemonList(PAGE_SIZE, () => query)

/** The card whose details are open; kept after closing so the window can animate out. */
const selected = shallowRef<{ url: string; pokemon: Pokemon } | null>(null)
const isDetailsOpen = ref(false)

function openDetails(url: string, pokemon: Pokemon): void {
  selected.value = { url, pokemon }
  isDetailsOpen.value = true
}

useInfiniteScroll(window, loadMore, {
  distance: 400,
  // While a page loads, wait: when it ends, this check runs again and fills the screen.
  canLoadMore: () => canLoadMore.value && !isLoading.value,
})
</script>

<template>
  <section aria-label="Pokémon gallery" :aria-busy="isLoading">
    <ul
      v-if="isInitialLoading"
      class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      aria-label="Loading Pokémon"
    >
      <li v-for="n in PAGE_SIZE" :key="n">
        <UCard :ui="{ body: 'flex flex-col gap-3 p-4 sm:p-4' }">
          <USkeleton class="aspect-square w-full" />
          <USkeleton class="h-6 w-2/3" />
          <div class="flex gap-2">
            <USkeleton class="size-7" />
            <USkeleton class="size-7" />
          </div>
          <USkeleton class="h-12 w-full" />
        </UCard>
      </li>
    </ul>

    <ul
      v-else-if="cards.length"
      class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
    >
      <li v-for="card in cards" :key="card.name">
        <PokemonCard
          v-if="card.status === 'loaded'"
          :pokemon="card.pokemon"
          @open="openDetails(card.url, card.pokemon)"
        />
        <PokemonErrorCard
          v-else
          :name="card.name"
          :error="card.status === 'error' ? card.error : undefined"
          :loading="card.status === 'retrying'"
          @retry="retryCard(card.name)"
        />
      </li>
    </ul>

    <div
      v-if="isLoading && !isInitialLoading"
      class="flex items-center justify-center gap-2 py-8 text-muted"
      role="status"
    >
      <UIcon name="i-lucide-loader-circle" class="size-6 animate-spin text-primary" />
      <span>Loading more Pokémon…</span>
    </div>

    <UAlert
      v-if="error"
      class="mt-6"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      title="Could not load Pokémon"
      :description="error"
      :actions="[{ label: 'Try again', color: 'error', variant: 'solid', onClick: retry }]"
    />

    <UEmpty
      v-if="isEmpty"
      icon="i-lucide-search-x"
      title="No Pokémon found"
      :description="emptyDescription"
    />

    <p v-if="!hasMore && cards.length" class="py-8 text-center text-sm text-muted">
      <template v-if="query">
        Found {{ total ?? cards.length }} Pokémon matching “{{ query }}”.
      </template>
      <template v-else>You have seen all {{ total ?? cards.length }} Pokémon.</template>
    </p>

    <PokemonDetailsModal
      v-if="selected"
      v-model:open="isDetailsOpen"
      :url="selected.url"
      :pokemon="selected.pokemon"
    />
  </section>
</template>
