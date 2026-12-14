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
    <header class="border-b border-default bg-primary text-inverted">
      <div class="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <h1 class="text-3xl font-bold tracking-tight">Pokédex</h1>
        <p class="mt-1 text-sm opacity-90">
          Browse Pokémon from PokeAPI or search them by name. Scroll down to load more.
        </p>
      </div>
    </header>
    <main class="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <PokemonSearch v-model="search" />
      <PokemonGallery :query="query" />
    </main>
  </UApp>
</template>
