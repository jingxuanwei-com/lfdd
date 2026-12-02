<template>
  <div class="column items-center justify-center empty-box">
    <q-icon name="receipt_long" size="64px" color="grey-4" />
    <div class="text-body1 text-grey-7 q-mt-md">
      {{
        searchActive
          ? "没有符合条件的订单"
          : statusTab === "0"
            ? "没有未结束的订单"
            : "没有已结束的订单"
      }}
    </div>
    <q-btn v-if="statusTab === '0'" class="q-mt-md" color="primary" label="去点单" to="/" />
  </div>
</template>

<script setup lang="ts">
import { useOrders } from "./useOrders";

const { searchActive, statusTab } = useOrders();
</script>

<style scoped lang="scss">
.empty-box {
  flex: 1;
}
</style>
