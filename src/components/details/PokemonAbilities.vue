<script setup lang="ts">
import type { PokemonAbility } from '@/types/pokemon'

defineProps<{ abilities: PokemonAbility[] }>()
</script>

<template>
  <section aria-labelledby="details-abilities">
    <h3 id="details-abilities" class="mb-3 font-semibold text-highlighted">Abilities</h3>
    <ul class="flex flex-col gap-2">
      <li
        v-for="ability in abilities"
        :key="ability.name"
        class="rounded-md bg-elevated px-3 py-2 text-sm"
      >
        <p class="flex items-center gap-2 font-medium text-highlighted">
          {{ ability.name }}
          <UBadge v-if="ability.isHidden" color="neutral" variant="subtle" size="sm">Hidden</UBadge>
        </p>
        <p v-if="ability.description" class="mt-1 text-muted">{{ ability.description }}</p>
      </li>
    </ul>
  </section>
</template>
