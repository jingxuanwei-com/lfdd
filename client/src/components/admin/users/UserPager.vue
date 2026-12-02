<template>
  <div v-if="total > pageSize" class="row justify-center q-gutter-sm">
    <q-btn
      dense
      flat
      icon="chevron_left"
      :disable="page <= 1"
      @click="load(page - 1)"
    />
    <span class="text-caption self-center">
      {{ page }} / {{ Math.ceil(total / pageSize) }}
    </span>
    <q-btn
      dense
      flat
      icon="chevron_right"
      :disable="page >= Math.ceil(total / pageSize)"
      @click="load(page + 1)"
    />
  </div>
</template>

<script setup lang="ts">
import { useUsers } from "./useUsers";

const { page, pageSize, total, load } = useUsers();
</script>
