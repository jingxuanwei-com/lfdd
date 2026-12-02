<template>
  <q-page class="cart-page column" :style-fn="pageStyle">
    <CartHeader />
    <CartAiBar />
    <CartEmpty v-if="cart.length === 0" />
    <CartList v-else />
    <CartSummary v-if="cart.length > 0" />
  </q-page>
</template>

<script setup lang="ts">
import { cart } from "@/utils/cart";
import CartAiBar from "@/components/index/cart/CartAiBar.vue";
import CartEmpty from "@/components/index/cart/CartEmpty.vue";
import CartHeader from "@/components/index/cart/CartHeader.vue";
import CartList from "@/components/index/cart/CartList.vue";
import CartSummary from "@/components/index/cart/CartSummary.vue";

// QPage styleFn：header/footer 占位后剩余高度，让页面撑满、列表区各自滚动
function pageStyle(offset: number, height: number) {
  if (height > 0) {
    return { height: `${height - offset}px` };
  }
  return { height: offset !== 0 ? `calc(100vh - ${offset}px)` : "100vh" };
}
</script>

<style scoped lang="scss">
.cart-page {
  overflow: hidden;
  background: #fff;
}

/* 子组件不带位置：列表/空态如何占位与滚动由本页决定 */
.cart-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 16px;
}

.empty-box {
  flex: 1;
}
</style>
