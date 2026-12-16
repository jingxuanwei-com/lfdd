<template>
  <div ref="el" class="goods-sidebar" :class="{ 'is-sorting': sortMode }">
    <div
      class="sidebar-item"
      :class="{ active: activeMenuId === '0' }"
      @click="emit('select', '0')"
    >
      全部
      <q-badge v-if="cartCount > 0" floating color="red" :label="cartCount" />
    </div>
    <!-- 顺序调整：仅分类项可拖动（「全部」固定在顶部） -->
    <div ref="listRef" class="sidebar-list">
      <div
        v-for="m in menus"
        :key="m.id"
        class="sidebar-item"
        :class="{ active: activeMenuId === m.id }"
        @click="emit('select', m.id)"
      >
        {{ m.name }}
        <q-badge
          v-if="menuQty(m.id) > 0"
          floating
          color="red"
          :label="menuQty(m.id)"
        />
      </div>
    </div>
    <div
      v-if="menus.length === 0"
      class="text-caption text-grey-6 q-pa-sm text-center"
    >
      暂无分类
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useSortable } from "@/components/shared/useSortable";
import type { SidebarMenu } from "./goodsTypes";

const props = defineProps<{
  menus: SidebarMenu[];
  activeMenuId: string;
  cartCount: number;
  menuQty: (id: string) => number;
  sortMode?: boolean;
}>();

const emit = defineEmits<{
  select: [id: string];
  sort: [ids: string[]];
}>();

// 滚动容器：父级用于保存 / 恢复滚动位置
const el = ref<HTMLElement | null>(null);
const listRef = ref<HTMLElement | null>(null);
defineExpose({ el });

// 顺序调整：拖动分类结束后回传分类 id 新顺序，由页面提交后端并刷新
useSortable(
  listRef,
  () => !!props.sortMode,
  (from, to) => {
    const ids = props.menus.map(m => m.id);
    const [moved] = ids.splice(from, 1);
    if (!moved) return;
    ids.splice(to, 0, moved);
    emit("sort", ids);
  }
);
</script>

<style scoped lang="scss">
/* 左侧分类栏：宽度与横向占位由页面决定，这里只管自身滚动与外观 */
.goods-sidebar {
  overflow-y: auto;
  background: #f5f5f5;
  /* 顶部/右侧留空：避免第一项「全部」的悬浮角标被 overflow 裁切 */
  padding-top: 8px;
  padding-right: 6px;
}

.sidebar-item {
  position: relative;
  padding: 15px 6px;
  text-align: center;
  font-size: 13px;
  line-height: 1.3;
  color: #666;
  cursor: pointer;
  word-break: break-all;

  &.active {
    background: #fff;
    color: $primary;
    font-weight: 600;

    &::before {
      content: "";
      position: absolute;
      left: 0;
      top: 20%;
      bottom: 20%;
      width: 3px;
      border-radius: 0 3px 3px 0;
      background: $primary;
    }
  }
}

/* 顺序调整：分类可拖动、禁止选中文字 */
.goods-sidebar.is-sorting {
  user-select: none;

  .sidebar-list .sidebar-item {
    cursor: grab;
  }

  /* 长按进入拖拽：明显的虚线框提示可拖动 */
  :deep(.sortable-chosen) {
    outline: 2px dashed var(--q-primary);
    outline-offset: -2px;
    background: #eef4ff;
    cursor: grabbing;
  }

  :deep(.sortable-ghost) {
    opacity: 0.4;
    outline: 2px dashed var(--q-primary);
    outline-offset: -2px;
  }
}
</style>
