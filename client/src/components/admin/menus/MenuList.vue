<template>
  <div>
    <div v-if="menus.length === 0" class="text-grey-6 q-pa-md">
      暂无分类。
    </div>
    <q-list v-else separator>
      <MenuRow
        v-for="(m, idx) in menus"
        :key="m.id"
        :menu="m"
        :index="idx"
        @edit="emit('edit', $event)"
        @delete="removeMenu"
        @dragstart="onDragStart"
        @drop="onDrop"
        @dragend="dragIdx = null"
      />
    </q-list>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useQuasar } from "quasar";
import {
  api,
  describeError,
  useAdminShared,
  type SidebarMenu
} from "../adminShared";
import MenuRow from "./MenuRow.vue";

const emit = defineEmits<{ edit: [menu: SidebarMenu] }>();

const $q = useQuasar();
const { menus, filterMenu, loadMenus } = useAdminShared();

const dragIdx = ref<number | null>(null);

function onDragStart(idx: number) {
  dragIdx.value = idx;
}

async function onDrop(idx: number) {
  const from = dragIdx.value;
  dragIdx.value = null;
  if (from === null || from === idx) return;
  const ids = menus.value.map(m => m.id);
  const moved = ids.splice(from, 1)[0]!;
  ids.splice(idx, 0, moved);
  try {
    await api("/api/menu/sort", { method: "POST", body: { ids } });
    await loadMenus();
  } catch (e) {
    $q.notify({ message: describeError(e), color: "negative" });
  }
}

function removeMenu(m: SidebarMenu) {
  $q.dialog({
    title: "删除分类",
    message: `确定删除「${m.name}」？分类下有商品时会被后端拒绝。`,
    cancel: true
  }).onOk(async () => {
    try {
      await api("/api/menu/delete", { method: "POST", body: { id: m.id } });
      $q.notify({ message: "已删除", color: "positive" });
      await loadMenus();
      // 删除的是当前商品筛选分类时重置筛选（商品面板切换回来后会按新筛选重新加载）
      if (filterMenu.value === m.id) filterMenu.value = "0";
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
    }
  });
}
</script>
