<script setup lang="ts">
import { refDebounced } from '@vueuse/core'
import { computed, ref } from 'vue'

import PokemonGallery from '@/components/PokemonGallery.vue'
import PokemonSearch from '@/components/PokemonSearch.vue'

const SEARCH_DEBOUNCE_MS = 300

const search = ref('')
const debouncedSearch = refDebounced(search, SEARCH_DEBOUNCE_MS)
/** The text as typed, without outer spaces; the search normalizes it. */
const query = computed(() => debouncedSearch.value.trim())
</script>

<template>
  <UApp>
    <header class="border-b border-default bg-red-600 text-white dark:bg-red-900">
      <div class="mx-auto flex max-w-7xl items-start justify-between gap-4 px-4 py-6 sm:px-6">
        <div>
          <h1 class="text-3xl font-bold tracking-tight">Pokédex</h1>
          <p class="mt-1 text-sm">
            Browse Pokémon from PokeAPI or search them by name. Scroll down to load more.
          </p>
        </div>
        <!-- Narrow screens: icon button; wider screens: switch. Both share one color mode. -->
        <UColorModeButton
          class="shrink-0 text-white hover:bg-white/15 active:bg-white/20 sm:hidden"
        />
        <UColorModeSwitch color="neutral" class="mt-2 hidden shrink-0 sm:inline-flex" />
      </div>
    </header>
    <main class="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <PokemonSearch v-model="search" />
      <PokemonGallery :query="query" />
    </main>
  </UApp>
</template>
