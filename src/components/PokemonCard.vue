<script setup lang="ts">
import { ref } from 'vue'

import type { Pokemon } from '@/types/pokemon'
import PokemonTypeIcon from './PokemonTypeIcon.vue'

defineProps<{ pokemon: Pokemon }>()

const emit = defineEmits<{ open: [] }>()

const imageFailed = ref(false)
const numberFormat = new Intl.NumberFormat('en', { maximumFractionDigits: 1 })
</script>

<template>
  <UCard
    as="article"
    role="button"
    tabindex="0"
    aria-haspopup="dialog"
    :aria-label="`Show details for ${pokemon.name}`"
    class="h-full cursor-pointer transition-shadow hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    :ui="{ body: 'flex flex-col items-center gap-3 p-4 sm:p-4' }"
    @click="emit('open')"
    @keydown.enter.self.prevent="emit('open')"
    @keydown.space.self.prevent="emit('open')"
  >
    <div class="flex aspect-square w-full items-center justify-center rounded-lg bg-elevated">
      <img
        v-if="pokemon.imageUrl && !imageFailed"
        :src="pokemon.imageUrl"
        :alt="pokemon.name"
        class="size-4/5 object-contain"
        width="475"
        height="475"
        loading="lazy"
        @error="imageFailed = true"
      />
      <UIcon v-else name="i-lucide-image-off" class="size-12 text-muted" aria-label="No image" />
    </div>

    <div class="flex w-full items-baseline justify-between gap-2">
      <h2 class="truncate text-lg font-semibold capitalize text-highlighted">
        {{ pokemon.name }}
      </h2>
      <span class="text-sm text-muted">#{{ String(pokemon.id).padStart(4, '0') }}</span>
    </div>

    <ul class="flex w-full flex-wrap items-center gap-2" aria-label="Types">
      <li v-for="type in pokemon.types" :key="type.name">
        <PokemonTypeIcon :type="type" :focusable="false" />
      </li>
    </ul>

    <dl class="grid w-full grid-cols-2 gap-2 text-sm">
      <div class="rounded-md bg-elevated px-3 py-2">
        <dt class="text-muted">Height</dt>
        <dd class="font-medium text-highlighted">{{ numberFormat.format(pokemon.heightM) }} m</dd>
      </div>
      <div class="rounded-md bg-elevated px-3 py-2">
        <dt class="text-muted">Weight</dt>
        <dd class="font-medium text-highlighted">{{ numberFormat.format(pokemon.weightKg) }} kg</dd>
      </div>
    </dl>
  </UCard>
</template>
