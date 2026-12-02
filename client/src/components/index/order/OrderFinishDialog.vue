<template>
  <!-- 结束订单：可填实付金额；不填或与合计相同则按合计结束 -->
  <q-dialog v-model="show">
    <q-card style="width: 380px; max-width: 92vw">
      <q-card-section class="row items-center justify-between">
        <span class="text-body2 text-weight-medium">结束订单</span>
        <q-icon name="payments" color="orange" />
      </q-card-section>

      <q-card-section class="q-pt-none">
        <div class="text-caption text-grey-7">订单 {{ order?.order_no }}</div>

        <div class="row items-center justify-between q-mt-sm">
          <span class="text-body2">商品合计（{{ order?.count ?? 0 }} 件）</span>
          <span class="text-body2 text-weight-bold text-negative">
            {{ fmtPrice(order?.total ?? 0) }}
          </span>
        </div>

        <q-input
          v-model="paid"
          type="number"
          inputmode="decimal"
          dense
          outlined
          class="q-mt-md"
          label="实付金额（元）"
          prefix="￥"
          :placeholder="fmtPrice(order?.total ?? 0)"
        />
        <div class="text-caption text-grey-6 q-mt-xs"
          >留空或与合计相同，按商品合计结束</div
        >
      </q-card-section>

      <q-card-actions align="right">
        <q-btn flat label="取消" v-close-popup />
        <q-btn
          color="orange"
          label="确定结束"
          unelevated
          :loading="!!finishingId"
          @click="confirm"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useQuasar } from "quasar";
import { fmtPrice } from "@/utils/cart";
import { useOrders, type Order } from "./useOrders";

const $q = useQuasar();
const { finishingId, finishOrder } = useOrders();

const show = ref(false);
const order = ref<Order | null>(null);
const paid = ref(""); // 元，空 = 不修改

// 结束弹窗：默认留空实付，按商品合计结束
function open(o: Order) {
  order.value = o;
  paid.value = "";
  show.value = true;
}

async function confirm() {
  const o = order.value;
  if (!o) return;
  let paidFen: number | undefined;
  const raw = paid.value.trim();
  if (raw !== "") {
    const yuan = Number(raw);
    if (!Number.isFinite(yuan) || yuan < 0) {
      $q.notify({ message: "请输入有效的实付金额", color: "orange" });
      return;
    }
    const fen = Math.round(yuan * 100);
    if (fen !== o.total) paidFen = fen;
  }
  const ok = await finishOrder(o, paidFen);
  if (ok) show.value = false;
}

defineExpose({ open });
</script>
