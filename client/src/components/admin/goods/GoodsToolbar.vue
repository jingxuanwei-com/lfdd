<template>
  <q-toolbar class="q-px-none">
    <div class="text-grey-7 text-caption">拖动商品行调整顺序</div>
    <q-space />
    <q-btn
      color="primary"
      icon="add"
      label="新建商品"
      :disable="menus.length === 0"
      @click="emit('create')"
    />
  </q-toolbar>
</template>

<script setup lang="ts">
import { useAdminShared } from "../adminShared";

const emit = defineEmits<{ create: [] }>();

const { menus } = useAdminShared();
</script>
