<template>
  <q-item
    class="menu-row"
    draggable="true"
    @dragstart="emit('dragstart', index)"
    @dragover.prevent
    @drop="emit('drop', index)"
    @dragend="emit('dragend')"
  >
    <q-item-section avatar>
      <q-icon name="drag_indicator" color="grey-5" />
    </q-item-section>
    <q-item-section>
      <q-item-label>{{ menu.name }}</q-item-label>
      <q-item-label caption>ID {{ menu.id }}</q-item-label>
    </q-item-section>
    <q-item-section side>
      <div class="row no-wrap">
        <q-btn dense flat round icon="edit" @click="emit('edit', menu)" />
        <q-btn
          dense
          flat
          round
          icon="delete"
          color="negative"
          @click="emit('delete', menu)"
        />
      </div>
    </q-item-section>
  </q-item>
</template>

<script setup lang="ts">
import type { SidebarMenu } from "../adminShared";

defineProps<{ menu: SidebarMenu; index: number }>();
const emit = defineEmits<{
  edit: [menu: SidebarMenu];
  delete: [menu: SidebarMenu];
  dragstart: [index: number];
  drop: [index: number];
  dragend: [];
}>();
</script>

<style scoped lang="scss">
.menu-row {
  cursor: grab;

  &:active {
    cursor: grabbing;
  }
}
</style>
