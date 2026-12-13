<script setup lang="ts">
import PokemonGallery from '@/components/PokemonGallery.vue'
</script>

<template>
  <UApp>
    <header class="border-b border-default bg-primary text-inverted">
      <div class="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <h1 class="text-3xl font-bold tracking-tight">Pokédex</h1>
        <p class="mt-1 text-sm opacity-90">
          Browse Pokémon from PokeAPI. Scroll down to load more.
        </p>
      </div>
    </header>
    <main class="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <PokemonGallery />
    </main>
  </UApp>
</template>
