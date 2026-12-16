<template>
  <!-- 智能改价：拍照识图 → 逐条确认改价；页面只负责排版 -->
  <q-page class="pricing-page">
    <div class="pricing-head row items-center no-wrap">
      <q-btn flat round dense icon="arrow_back" aria-label="返回" @click="goBack" />
      <div class="col">
        <div class="text-subtitle1">智能改价</div>
        <div class="text-caption text-grey-6">拍照识别价目表，与当前售价逐条对比后确认</div>
      </div>
    </div>

    <div class="pricing-body column q-gutter-md">
      <price-scan-actions class="scan-card" />
      <price-scan-options />
      <price-scan-summary />
      <price-change-list />
      <price-unmatched-list />
      <price-dialogs />
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { useRouter } from "vue-router";
import PriceChangeList from "@/components/index/pricing/PriceChangeList.vue";
import PriceDialogs from "@/components/index/pricing/PriceDialogs.vue";
import PriceScanActions from "@/components/index/pricing/PriceScanActions.vue";
import PriceScanOptions from "@/components/index/pricing/PriceScanOptions.vue";
import PriceScanSummary from "@/components/index/pricing/PriceScanSummary.vue";
import PriceUnmatchedList from "@/components/index/pricing/PriceUnmatchedList.vue";
import { providePriceScan } from "@/components/index/pricing/usePriceScan";

providePriceScan();

const router = useRouter();

function goBack() {
  if (window.history.length > 1) router.back();
  else void router.push("/");
}
</script>

<style scoped lang="scss">
.pricing-page {
  padding: 8px 12px 16px;
}

.pricing-head {
  gap: 4px;
  margin-bottom: 8px;
}

/* 拍照区卡片外观由页面决定 */
.scan-card {
  padding: 12px;
  border: 1px solid #ececec;
  border-radius: 10px;
  background: #fff;
}
</style>
