<script setup lang="ts">
defineProps<{
  name: string
  /** Error text; omitted while a retry is running. */
  error?: string
  loading?: boolean
}>()

defineEmits<{ retry: [] }>()
</script>

<template>
  <UCard
    as="article"
    class="h-full"
    :ui="{ body: 'flex h-full flex-col items-center gap-3 p-4 sm:p-4' }"
    :aria-busy="loading"
  >
    <div
      class="flex aspect-square w-full flex-col items-center justify-center gap-3 rounded-lg bg-elevated p-4 text-center"
      role="alert"
    >
      <UIcon name="i-lucide-circle-alert" class="size-10 text-error" />
      <p class="font-medium text-highlighted">Could not load this Pokémon</p>
      <p v-if="error" class="text-sm text-muted">{{ error }}</p>
      <UButton
        icon="i-lucide-refresh-cw"
        color="error"
        :loading="loading"
        :disabled="loading"
        @click="$emit('retry')"
      >
        Retry
      </UButton>
    </div>

    <h2 class="w-full truncate text-lg font-semibold capitalize text-highlighted">
      {{ name }}
    </h2>
  </UCard>
</template>
