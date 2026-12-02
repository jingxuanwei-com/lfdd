<template>
  <div class="order-list">
    <div v-if="loading" class="state-box text-grey-6">加载中…</div>
    <div v-if="errorMsg" class="state-box text-negative">{{ errorMsg }}</div>

    <OrderCard
      v-for="o in orders"
      :key="o.id"
      :order="o"
      @finish="emit('finish', $event)"
      @print="emit('print', $event)"
      @price="emit('price', $event)"
    />

    <div class="text-center q-pb-md">
      <q-btn
        v-if="hasMore"
        flat
        dense
        color="primary"
        :loading="loadingMore"
        label="加载更多"
        @click="loadOrders(false)"
      />
      <span v-else-if="orders.length > 0" class="text-caption text-grey-6"
        >— 没有更多了 —</span
      >
    </div>
  </div>
</template>

<script setup lang="ts">
import OrderCard from "./OrderCard.vue";
import { useOrders, type Order } from "./useOrders";

const emit = defineEmits<{
  finish: [order: Order];
  print: [order: Order];
  price: [order: Order];
}>();

const { orders, loading, errorMsg, hasMore, loadingMore, loadOrders } =
  useOrders();
</script>

<style scoped lang="scss">
/* 列表自身只负责空态样式；占满剩余高度与滚动由页面决定 */
.state-box {
  padding: 24px 0;
  text-align: center;
}
</style>
