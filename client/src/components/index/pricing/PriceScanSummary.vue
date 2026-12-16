<template>
  <!-- 识别结果统计与错误提示 -->
  <div class="scan-summary">
    <div v-if="scanning" class="row items-center text-grey-7 q-gutter-sm">
      <q-spinner size="18px" color="primary" />
      <span class="text-caption">AI 正在识别照片中的商品与价格…</span>
    </div>

    <div v-else-if="errorMsg" class="text-caption text-negative">
      {{ errorMsg }}
    </div>

    <div v-else-if="scanned" class="row items-center q-gutter-md text-caption">
      <span>识别到 <b>{{ items.length }}</b> 个商品</span>
      <span class="text-negative">待改价 <b>{{ changedCount }}</b></span>
      <span class="text-grey-7">已改 <b>{{ doneCount }}</b></span>
      <span v-if="unmatched.length" class="text-orange"
        >未匹配 <b>{{ unmatched.length }}</b></span
      >
    </div>

    <div v-else class="text-caption text-grey-6">
      还没有识别结果，先拍照或选一张价目表照片
    </div>
  </div>
</template>

<script setup lang="ts">
import { usePriceScan } from "./usePriceScan";

const {
  scanning,
  errorMsg,
  scanned,
  items,
  unmatched,
  changedCount,
  doneCount
} = usePriceScan();
</script>
