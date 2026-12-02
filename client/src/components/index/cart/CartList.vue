<template>
  <!-- 明细列表（带图片） -->
  <div class="cart-list">
    <CartLine v-for="line in cart" :key="line.id" :line="line" />
  </div>
</template>

<script setup lang="ts">
import { cart } from "@/utils/cart";
import CartLine from "./CartLine.vue";
</script>

<style scoped lang="scss">
.cart-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 16px;
}
</style>
