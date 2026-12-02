<template>
  <!-- 底部悬浮购物车入口：合计实时计算，点击进购物车页看明细/图片 -->
  <div v-if="cartCount > 0" class="cart-dock">
    <div class="cart-bar row items-center" @click="goCart">
      <div class="relative-position">
        <q-icon name="shopping_cart" size="26px" />
        <q-badge floating color="red" :label="cartCount" />
      </div>
      <div class="col q-ml-sm">
        <div class="text-caption" style="line-height: 1">合计</div>
        <div class="text-weight-bold" style="line-height: 1.2">{{
          fmtPrice(cartTotal)
          }}</div>
      </div>
      <q-space />
      <q-icon name="chevron_right" size="22px" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from "vue-router";
import { cartCount, cartTotal, fmtPrice } from "@/utils/cart";

const router = useRouter();

function goCart() {
  void router.push("/cart");
}
</script>

<style scoped lang="scss">
/* 底部悬浮购物车入口（明细在 /cart 页面看） */
.cart-dock {
  position: fixed;
  right: 16px;
  bottom: 72px;
  /* 让开底部导航栏 */
  z-index: 1000;
}

.cart-bar {
  position: relative;
  min-width: 180px;
  padding: 10px 16px;
  border-radius: 28px;
  background: $primary;
  color: #fff;
  cursor: pointer;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
  user-select: none;
}
</style>
