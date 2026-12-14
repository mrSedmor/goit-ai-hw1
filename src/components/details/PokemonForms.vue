<script setup lang="ts">
import type { PokemonLink } from '@/types/pokemon'
import PokemonLinkTile from './PokemonLinkTile.vue'

defineProps<{ forms: PokemonLink[] }>()

defineEmits<{ select: [url: string] }>()
</script>

<template>
  <section aria-labelledby="details-forms">
    <h3 id="details-forms" class="mb-3 font-semibold text-highlighted">Other forms</h3>
    <ul class="flex flex-wrap gap-2">
      <li v-for="form in forms" :key="form.id" class="w-24">
        <PokemonLinkTile :link="form" selectable @select="$emit('select', form.url)" />
      </li>
    </ul>
  </section>
</template>
