<script setup lang="ts">
import type { DamageMultiplier, TypeMatchups } from '@/types/pokemon'
import { getTypeClass } from '@/utils/typeColors'

defineProps<{ matchups: TypeMatchups }>()

const LABELS: Record<DamageMultiplier, string> = {
  4: '×4',
  2: '×2',
  0.5: '×½',
  0.25: '×¼',
  0: '×0',
}
</script>

<template>
  <section aria-labelledby="details-matchups">
    <h3 id="details-matchups" class="mb-1 font-semibold text-highlighted">Damage taken</h3>
    <p class="mb-3 text-sm text-muted">Damage from attacks of each type; other types deal ×1.</p>
    <dl class="flex flex-col gap-2 text-sm">
      <div v-for="group in matchups" :key="group.multiplier" class="flex items-start gap-3">
        <dt class="w-8 shrink-0 pt-0.5 font-semibold text-highlighted">
          {{ LABELS[group.multiplier] }}
        </dt>
        <dd class="flex flex-wrap gap-1.5">
          <UBadge
            v-for="type in group.types"
            :key="type"
            :class="getTypeClass(type)"
            class="capitalize"
            variant="solid"
          >
            {{ type }}
          </UBadge>
        </dd>
      </div>
    </dl>
  </section>
</template>
