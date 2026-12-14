<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'

import { usePokemonDetails } from '@/composables/usePokemonDetails'
import type { DetailsSection, Pokemon } from '@/types/pokemon'
import PokemonAbilities from './details/PokemonAbilities.vue'
import PokemonEncounters from './details/PokemonEncounters.vue'
import PokemonEvolution from './details/PokemonEvolution.vue'
import PokemonForms from './details/PokemonForms.vue'
import PokemonStats from './details/PokemonStats.vue'
import PokemonTypeMatchups from './details/PokemonTypeMatchups.vue'
import PokemonTypeIcon from './PokemonTypeIcon.vue'

const props = defineProps<{
  /** Details URL of the card that opened the window. */
  url: string
  /** Data of that card, shown while the details load. */
  pokemon?: Pokemon
}>()

const open = defineModel<boolean>('open', { required: true })

/** `currentUrl`: the Pokémon shown now; an evolution stage or a form replaces it. */
const { url: currentUrl, details, isLoading, error, show, retry } = usePokemonDetails(props.url)
// Each opening starts at the card that opened the window and reloads a failed load.
watch([() => props.url, open], ([url, isOpen]) => {
  if (isOpen) show(url)
})

const pokemon = computed<Pokemon | null>(
  () => details.value?.pokemon ?? (currentUrl.value === props.url ? (props.pokemon ?? null) : null),
)

const SECTION_LABELS: Record<DetailsSection, string> = {
  abilities: 'Ability descriptions',
  matchups: 'Damage taken',
  evolution: 'Evolution',
  locations: 'Locations',
}

const failedText = computed(() =>
  details.value?.failedSections.map((section) => SECTION_LABELS[section]).join(', '),
)

const showCatching = computed(
  () =>
    details.value !== null &&
    (details.value.captureRate !== undefined || details.value.locations.length > 0),
)

const numberFormat = new Intl.NumberFormat('en', { maximumFractionDigits: 1 })
const imageFailed = ref(false)
watch(currentUrl, () => (imageFailed.value = false))
const top = useTemplateRef<HTMLElement>('top')

async function select(url: string): Promise<void> {
  show(url)
  await nextTick()
  top.value?.scrollIntoView({ block: 'start' })
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="pokemon?.name ?? 'Pokémon details'"
    :description="details?.genus"
    :ui="{ content: 'sm:max-w-3xl', title: 'capitalize text-xl' }"
  >
    <template #body>
      <div ref="top" class="flex scroll-mt-6 flex-col gap-6">
        <UAlert
          v-if="error"
          color="neutral"
          variant="subtle"
          icon="i-lucide-circle-alert"
          title="Could not load the details"
          :description="error"
          :actions="[{ label: 'Try again', color: 'neutral', variant: 'solid', onClick: retry }]"
        />

        <div class="grid gap-4 sm:grid-cols-[14rem_1fr]">
          <div class="flex aspect-square items-center justify-center rounded-lg bg-elevated">
            <img
              v-if="pokemon?.imageUrl && !imageFailed"
              :src="pokemon.imageUrl"
              :alt="pokemon.name"
              class="size-4/5 object-contain"
              width="475"
              height="475"
              @error="imageFailed = true"
            />
            <USkeleton v-else-if="!pokemon && isLoading" class="size-4/5" />
            <UIcon
              v-else
              name="i-lucide-image-off"
              class="size-12 text-muted"
              aria-label="No image"
            />
          </div>

          <div v-if="pokemon" class="flex flex-col gap-3">
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-sm text-muted">#{{ String(pokemon.id).padStart(4, '0') }}</span>
              <template v-if="details">
                <UBadge
                  v-for="label in details.rarity"
                  :key="label"
                  variant="solid"
                  class="bg-amber-400 text-zinc-900"
                  icon="i-lucide-sparkles"
                >
                  {{ label }}
                </UBadge>
              </template>
            </div>

            <ul class="flex flex-wrap items-center gap-2" aria-label="Types">
              <li v-for="type in pokemon.types" :key="type.name">
                <PokemonTypeIcon :type="type" />
              </li>
            </ul>

            <dl class="grid grid-cols-2 gap-2 text-sm">
              <div class="rounded-md bg-elevated px-3 py-2">
                <dt class="text-muted">Height</dt>
                <dd class="font-medium text-highlighted">
                  {{ numberFormat.format(pokemon.heightM) }} m
                </dd>
              </div>
              <div class="rounded-md bg-elevated px-3 py-2">
                <dt class="text-muted">Weight</dt>
                <dd class="font-medium text-highlighted">
                  {{ numberFormat.format(pokemon.weightKg) }} kg
                </dd>
              </div>
              <template v-if="details">
                <div v-if="details.generation" class="rounded-md bg-elevated px-3 py-2">
                  <dt class="text-muted">Generation</dt>
                  <dd class="font-medium text-highlighted">{{ details.generation }}</dd>
                </div>
                <div v-if="details.habitat" class="rounded-md bg-elevated px-3 py-2">
                  <dt class="text-muted">Habitat</dt>
                  <dd class="font-medium text-highlighted">{{ details.habitat }}</dd>
                </div>
                <div
                  v-if="details.baseExperience !== undefined"
                  class="rounded-md bg-elevated px-3 py-2"
                >
                  <dt class="text-muted">Base experience</dt>
                  <dd class="font-medium text-highlighted">{{ details.baseExperience }}</dd>
                </div>
              </template>
            </dl>

            <p v-if="details?.description" class="text-sm text-default">
              {{ details.description }}
            </p>
          </div>
          <div v-else-if="isLoading" class="flex flex-col gap-3">
            <USkeleton class="h-5 w-24" />
            <USkeleton class="h-7 w-32" />
            <USkeleton class="h-24 w-full" />
          </div>
        </div>

        <div v-if="isLoading" class="flex flex-col gap-3" aria-label="Loading details">
          <USkeleton class="h-5 w-32" />
          <USkeleton class="h-32 w-full" />
          <USkeleton class="h-5 w-32" />
          <USkeleton class="h-20 w-full" />
        </div>

        <template v-if="details">
          <div class="grid gap-6 md:grid-cols-2">
            <PokemonStats v-if="details.stats.length" :stats="details.stats" />
            <PokemonAbilities v-if="details.abilities.length" :abilities="details.abilities" />
          </div>
          <PokemonTypeMatchups v-if="details.matchups.length" :matchups="details.matchups" />
          <PokemonEvolution
            v-if="details.evolution.length"
            :evolution="details.evolution"
            :species-id="details.speciesId"
            :current-id="details.pokemon.id"
            @select="select"
          />
          <PokemonForms v-if="details.forms.length" :forms="details.forms" @select="select" />
          <PokemonEncounters
            v-if="showCatching"
            :key="currentUrl ?? undefined"
            :locations="details.locations"
            :capture-rate="details.captureRate"
          />
          <UAlert
            v-if="failedText"
            color="neutral"
            variant="subtle"
            icon="i-lucide-circle-alert"
            title="Some details could not load"
            :description="failedText"
            :actions="[{ label: 'Try again', color: 'neutral', variant: 'solid', onClick: retry }]"
          />
        </template>
      </div>
    </template>
  </UModal>
</template>
