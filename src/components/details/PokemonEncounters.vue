<script setup lang="ts">
import { computed, ref } from 'vue'

import type { EncounterLocation } from '@/types/pokemon'

const props = defineProps<{
  locations: EncounterLocation[]
  /** Out of 255; higher is easier. */
  captureRate?: number
}>()

/** Locations shown before "Show all". */
const VISIBLE_COUNT = 5

const showAll = ref(false)
const visible = computed(() =>
  showAll.value ? props.locations : props.locations.slice(0, VISIBLE_COUNT),
)

function levels(location: EncounterLocation): string {
  return location.minLevel === location.maxLevel
    ? `Lv. ${location.minLevel}`
    : `Lv. ${location.minLevel}–${location.maxLevel}`
}
</script>

<template>
  <section aria-labelledby="details-catch">
    <h3 id="details-catch" class="mb-3 font-semibold text-highlighted">
      Where to find and how to catch
    </h3>

    <dl v-if="captureRate !== undefined" class="mb-3 rounded-md bg-elevated px-3 py-2 text-sm">
      <dt class="text-muted">Capture rate</dt>
      <dd class="font-medium text-highlighted">
        {{ captureRate }} / 255
        <span class="font-normal text-muted">(higher is easier)</span>
      </dd>
    </dl>

    <template v-if="locations.length">
      <ul class="flex flex-col gap-2 text-sm">
        <li
          v-for="location in visible"
          :key="location.name"
          class="rounded-md border border-default px-3 py-2"
        >
          <p class="font-medium text-highlighted">{{ location.name }}</p>
          <p class="text-muted">
            {{ location.methods.join(', ') }} · {{ levels(location) }}
            <template v-if="location.maxChance > 0">· up to {{ location.maxChance }}%</template>
          </p>
          <p class="text-muted">{{ location.games.join(', ') }}</p>
        </li>
      </ul>
      <UButton
        v-if="locations.length > VISIBLE_COUNT"
        class="mt-2"
        color="neutral"
        variant="link"
        :icon="showAll ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
        @click="showAll = !showAll"
      >
        {{ showAll ? 'Show less' : `Show all (${locations.length})` }}
      </UButton>
    </template>
  </section>
</template>
