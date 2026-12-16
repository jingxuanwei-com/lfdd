<template>
  <!-- 匹配到的商品列表（逐条编辑保存） -->
  <q-card v-if="items.length" flat bordered>
    <q-card-section class="q-py-sm">
      <div class="text-subtitle2">识别结果</div>
      <div class="text-caption text-grey-7">
        点「编辑」可修改并保存，保存后仍是可编辑状态
      </div>
    </q-card-section>
    <q-card-section class="q-pt-none">
      <price-change-row
        v-for="item in items"
        :key="item.id"
        :item="item"
        @edit="openEdit"
      />
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import PriceChangeRow from "./PriceChangeRow.vue";
import { usePriceScan } from "./usePriceScan";

const { items, openEdit } = usePriceScan();
</script>
