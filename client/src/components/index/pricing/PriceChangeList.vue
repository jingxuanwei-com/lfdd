<template>
  <!-- 匹配到的商品列表（逐条确认改价） -->
  <q-card v-if="items.length" flat bordered>
    <q-card-section class="q-py-sm">
      <div class="text-subtitle2">待确认改价</div>
    </q-card-section>
    <q-card-section class="q-pt-none">
      <price-change-row
        v-for="item in items"
        :key="item.id"
        :item="item"
        @confirm="confirmItem"
        @ignore="ignoreItem"
      />
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import PriceChangeRow from "./PriceChangeRow.vue";
import { usePriceScan } from "./usePriceScan";

const { items, confirmItem, ignoreItem } = usePriceScan();
</script>
