<template>
  <!-- 商品列表：负责卡片渲染与顺序调整时的拖拽，自身不含定位 -->
  <div ref="listRef" class="goods-list" :class="{ 'is-sorting': sortMode }">
    <goods-card
      v-for="(g, idx) in goods"
      :key="g.id"
      :g="g"
      :idx="idx"
      :is-admin="isAdmin"
      :show-cost="showCost"
      :editable="editMode"
      @open-viewer="emit('openViewer', $event)"
      @toggle-cost="emit('toggleCost')"
      @edit="emit('edit', $event)"
    />
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useSortable } from "@/components/shared/useSortable";
import GoodsCard from "./GoodsCard.vue";
import type { GoodsItem } from "./goodsTypes";

const props = defineProps<{
  goods: GoodsItem[];
  isAdmin: boolean;
  showCost: boolean;
  editMode: boolean;
  sortMode: boolean;
}>();

const emit = defineEmits<{
  openViewer: [g: GoodsItem];
  toggleCost: [];
  edit: [g: GoodsItem];
  sorted: [ids: string[]];
}>();

const listRef = ref<HTMLElement | null>(null);

// 顺序调整：拖动结束按新顺序回传商品 id，由页面提交后端并刷新
useSortable(
  listRef,
  () => props.sortMode,
  (from, to) => {
    const ids = props.goods.map(g => g.id);
    const [moved] = ids.splice(from, 1);
    if (!moved) return;
    ids.splice(to, 0, moved);
    emit("sorted", ids);
  }
);
</script>

<style scoped lang="scss">
/* 拖拽中：禁止选中文字，整体半透明拖动占位提示 */
.is-sorting {
  user-select: none;
  cursor: grab;
}

.goods-list {
  :deep(.sortable-ghost) {
    opacity: 0.4;
    outline: 2px dashed var(--q-primary);
    outline-offset: -2px;
  }
}
</style>
