<script setup lang="ts">
const search = defineModel<string>({ required: true })
</script>

<template>
  <div role="search" class="mb-6 flex justify-center">
    <UInput
      v-model="search"
      type="search"
      icon="i-lucide-search"
      size="lg"
      placeholder="Search Pokémon by name"
      aria-label="Search Pokémon by name"
      autocomplete="off"
      class="w-full sm:max-w-md"
      :ui="{ trailing: 'pe-1' }"
    >
      <template v-if="search" #trailing>
        <UButton
          color="neutral"
          variant="link"
          size="sm"
          icon="i-lucide-x"
          aria-label="Clear search"
          @click="search = ''"
        />
      </template>
    </UInput>
  </div>
</template>
