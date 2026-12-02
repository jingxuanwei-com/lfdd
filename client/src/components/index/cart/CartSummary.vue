<template>
  <!-- 底部合计条 -->
  <div class="cart-summary row items-center q-px-md">
    <div class="col">
      <div class="text-caption text-grey-7" style="line-height: 1">
        共 {{ cartCount }} 件
      </div>
      <div
        class="text-h6 text-negative text-weight-bold"
        style="line-height: 1.3"
      >
        {{ fmtPrice(cartTotal) }}
      </div>
    </div>
    <q-btn
      color="primary"
      label="确认"
      unelevated
      :loading="ordering"
      @click="checkout"
    />
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useQuasar } from "quasar";
import { useRouter } from "vue-router";
import { cart, cartCount, cartTotal, clearCart, fmtPrice } from "@/utils/cart";

const $q = useQuasar();
const router = useRouter();
const ordering = ref(false);

// 结算：购物车明细提交后端建订单（价格由后端按库结算），成功后清空并跳订单页
async function checkout() {
  if (ordering.value) return;
  if (cart.value.length === 0) {
    $q.notify({ message: "购物车是空的", color: "orange" });
    return;
  }
  ordering.value = true;
  try {
    const res = await fetch("/api/order/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: cart.value.map(l => ({ id: l.id, qty: l.qty }))
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || `下单失败（${res.status}）`);

    clearCart();
    $q.notify({ message: `下单成功 ${data.order_no}`, color: "positive" });
    void router.push("/order");
  } catch (e) {
    $q.notify({
      message: e instanceof Error ? e.message : String(e),
      color: "negative"
    });
  } finally {
    ordering.value = false;
  }
}
</script>

<style scoped lang="scss">
.cart-summary {
  gap: 12px;
  padding-top: 10px;
  padding-bottom: 12px;
  border-top: 1px solid #f0f0f0;
  background: #fff;
  box-shadow: 0 -4px 12px rgba(0, 0, 0, 0.06);
}
</style>
