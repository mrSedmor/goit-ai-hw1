<script setup lang="ts">
import { computed } from 'vue'

import type { PokemonStat } from '@/types/pokemon'

const props = defineProps<{ stats: PokemonStat[] }>()

/** The highest base stat a Pokémon can have. */
const MAX_STAT = 255

const total = computed(() => props.stats.reduce((sum, stat) => sum + stat.value, 0))
</script>

<template>
  <section aria-labelledby="details-stats">
    <h3 id="details-stats" class="mb-3 font-semibold text-highlighted">Base stats</h3>
    <dl class="grid grid-cols-[auto_2.5rem_1fr] items-center gap-x-3 gap-y-2 text-sm">
      <template v-for="stat in stats" :key="stat.name">
        <dt class="text-muted">{{ stat.name }}</dt>
        <dd class="text-end font-medium tabular-nums text-highlighted">{{ stat.value }}</dd>
        <dd>
          <UProgress :model-value="stat.value" :max="MAX_STAT" size="sm" :aria-label="stat.name" />
        </dd>
      </template>
      <dt class="font-medium text-muted">Total</dt>
      <dd class="text-end font-semibold tabular-nums text-highlighted">{{ total }}</dd>
    </dl>
  </section>
</template>
