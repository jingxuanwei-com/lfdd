<template>
  <q-toolbar class="q-px-none">
    <div class="text-grey-7 text-caption">拖动分类行调整前台侧边栏顺序</div>
    <q-space />
    <q-btn
      color="primary"
      icon="add"
      label="新建分类"
      @click="emit('create')"
    />
  </q-toolbar>
</template>

<script setup lang="ts">
const emit = defineEmits<{ create: [] }>();
</script>
