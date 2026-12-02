<template>
  <!-- 标题栏 -->
  <div class="row items-center justify-between q-px-md q-py-sm">
    <span class="text-subtitle1 text-weight-medium">购物车</span>
    <q-btn
      v-if="cart.length > 0"
      flat
      dense
      size="sm"
      color="negative"
      icon="delete_sweep"
      label="清空"
      @click="clearCart"
    />
  </div>
</template>

<script setup lang="ts">
import { cart, clearCart } from "@/utils/cart";
</script>
