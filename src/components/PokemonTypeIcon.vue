<script setup lang="ts">
import { ref } from 'vue'

import type { PokemonType } from '@/types/pokemon'
import { getTypeClass } from '@/utils/typeColors'

const { focusable = true } = defineProps<{
  type: PokemonType
  /** False inside a focusable card: the icon is no Tab stop of its own. */
  focusable?: boolean
}>()

/** True when the icon file did not load; the text badge is shown instead. */
const iconFailed = ref(false)
</script>

<template>
  <UTooltip v-if="type.iconUrl && !iconFailed" :text="type.name" :content="{ side: 'top' }">
    <img
      :src="type.iconUrl"
      :alt="type.name"
      :aria-label="type.name"
      :tabindex="focusable ? 0 : undefined"
      class="size-7 rounded-md focus-visible:outline-2 focus-visible:outline-primary"
      width="28"
      height="28"
      loading="lazy"
      @error="iconFailed = true"
    />
  </UTooltip>
  <UBadge v-else :class="getTypeClass(type.name)" class="capitalize" variant="solid">
    {{ type.name }}
  </UBadge>
</template>
