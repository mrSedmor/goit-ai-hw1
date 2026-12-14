<script setup lang="ts">
import { ref } from 'vue'

import type { PokemonLink } from '@/types/pokemon'

defineProps<{
  link: PokemonLink
  /** The Pokémon shown in the window: highlighted. */
  highlighted?: boolean
  /** False for the Pokémon already open: the tile is not a button. */
  selectable?: boolean
}>()

defineEmits<{ select: [] }>()

const imageFailed = ref(false)
</script>

<template>
  <component
    :is="selectable ? 'button' : 'div'"
    :type="selectable ? 'button' : undefined"
    :aria-current="highlighted ? 'true' : undefined"
    class="flex w-full flex-col items-center gap-1 rounded-lg p-2 text-center"
    :class="[
      highlighted ? 'bg-elevated ring-2 ring-primary' : '',
      selectable
        ? 'cursor-pointer hover:bg-elevated focus-visible:outline-2 focus-visible:outline-primary'
        : '',
    ]"
    @click="selectable && $emit('select')"
  >
    <img
      v-if="!imageFailed"
      :src="link.imageUrl"
      alt=""
      class="size-16 object-contain"
      width="64"
      height="64"
      loading="lazy"
      @error="imageFailed = true"
    />
    <UIcon v-else name="i-lucide-image-off" class="size-16 p-4 text-muted" aria-hidden="true" />
    <span class="w-full break-words text-sm font-medium capitalize text-highlighted">
      {{ link.name }}
    </span>
  </component>
</template>
