<template>
  <!-- 未匹配列表：新建商品 / 附加到已有商品 -->
  <q-card v-if="unmatched.length" flat bordered>
    <q-card-section class="q-py-sm">
      <div class="text-subtitle2">未匹配到商品</div>
      <div class="text-caption text-grey-7">
        照片里有、但库里没有对上的商品：可以新建，或附加到已有商品（会把该商品改成识别价）
      </div>
    </q-card-section>
    <q-card-section class="q-pt-none">
      <price-unmatched-row
        v-for="item in unmatched"
        :key="item.key"
        :item="item"
        @create="createFromUnmatched"
        @attach="askAttach"
      />
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import PriceUnmatchedRow from "./PriceUnmatchedRow.vue";
import { usePriceScan } from "./usePriceScan";

const { unmatched, createFromUnmatched, askAttach } = usePriceScan();
</script>
