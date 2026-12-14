<script setup lang="ts">
import type { EvolutionStage } from '@/types/pokemon'
import PokemonLinkTile from './PokemonLinkTile.vue'

defineProps<{
  /** Branches, each from the first stage to a last one. */
  evolution: EvolutionStage[][]
  /** Species of the open Pokémon; its stage is highlighted. */
  speciesId: number
  /** Id of the open Pokémon; its stage is not a button. */
  currentId: number
}>()

defineEmits<{ select: [url: string] }>()
</script>

<template>
  <section aria-labelledby="details-evolution">
    <h3 id="details-evolution" class="mb-3 font-semibold text-highlighted">Evolution</h3>
    <ul class="flex flex-col gap-3">
      <li v-for="(branch, index) in evolution" :key="index">
        <ol class="flex items-start justify-center gap-1 sm:gap-2" aria-label="Evolution branch">
          <template v-for="(stage, position) in branch" :key="stage.id">
            <li v-if="position > 0" aria-hidden="true" class="mt-9 flex shrink-0 text-muted">
              <UIcon name="i-lucide-chevron-right" class="size-5" />
            </li>
            <li class="flex max-w-28 min-w-0 flex-1 basis-0 flex-col items-center gap-1">
              <PokemonLinkTile
                :link="stage"
                :highlighted="stage.id === speciesId"
                :selectable="stage.id !== currentId"
                @select="$emit('select', stage.url)"
              />
              <p v-if="stage.condition" class="text-center text-xs text-muted">
                {{ stage.condition }}
              </p>
            </li>
          </template>
        </ol>
      </li>
    </ul>
  </section>
</template>
