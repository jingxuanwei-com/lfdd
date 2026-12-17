<template>
  <div v-if="menus.length === 0" class="text-grey-6 q-pa-md">
    还没有分类，先到「分类管理」创建一个分类。
  </div>

  <div v-else-if="loading" class="text-grey-6 q-pa-md">加载中…</div>

  <div v-else-if="list.length === 0" class="text-grey-6 q-pa-md">
    该分类下暂无商品，点右上角「新建商品」添加。
  </div>

  <q-list v-else separator>
    <GoodsAdminRow
      v-for="(g, idx) in list"
      :key="g.id"
      :goods="g"
      :index="idx"
      @edit="emit('edit', $event)"
      @print-label="emit('printLabel', $event)"
      @dragstart="onDragStart"
      @drop="onDrop"
      @dragend="endDrag"
    />
  </q-list>
</template>

<script setup lang="ts">
import { useAdminShared } from "../adminShared";
import GoodsAdminRow from "./GoodsAdminRow.vue";
import type { AdminGoods } from "./goodsAdminTypes";
import { useGoodsAdmin } from "./useGoodsAdmin";

const emit = defineEmits<{
  edit: [goods: AdminGoods];
  printLabel: [goods: AdminGoods];
}>();

const { menus } = useAdminShared();
const { list, loading, onDragStart, endDrag, onDrop } = useGoodsAdmin();
</script>
