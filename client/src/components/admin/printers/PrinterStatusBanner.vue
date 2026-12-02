<template>
  <q-banner
    v-if="status"
    dense
    rounded
    :class="ok ? 'bg-green-1 text-green-9' : 'bg-red-1 text-red-9'"
  >
    {{ status }}
  </q-banner>
</template>

<script setup lang="ts">
defineProps<{ status: string; ok: boolean }>();
</script>
