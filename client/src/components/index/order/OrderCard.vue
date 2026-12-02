<template>
  <div class="order-card">
    <!-- 上：单号/时间；右上角显示备注 -->
    <div class="row items-start justify-between no-wrap">
      <!-- 卡面只显示单号后 6 位，时间在下方；完整单号仍用于小票/复制/弹窗 -->
      <div>
        <div class="order-no">{{ order.order_no.slice(-6) }}</div>
        <div class="text-caption text-grey-6">{{ order.created_at }}</div>
      </div>
      <div v-if="order.remark" class="order-remark">{{ order.remark }}</div>
    </div>

    <!-- 操作按钮单独一行，避免挤压订单号；游客不显示结束/打印/修改/作废 -->
    <div class="row items-center q-gutter-xs q-mt-sm order-actions">
      <q-btn
        v-if="!isGuest && order.status === 0"
        color="orange"
        icon="payments"
        label="结束"
        unelevated
        size="sm"
        :loading="finishingId === order.id"
        @click="emit('finish', order)"
      />
      <q-btn
        color="primary"
        icon="shopping_cart"
        label="复制"
        unelevated
        size="sm"
        @click="copyToCart(order)"
      />
      <q-btn
        v-if="order.status === 0"
        color="indigo"
        icon="sticky_note_2"
        label="备注"
        unelevated
        size="sm"
        :loading="remarkingId === order.id"
        @click="promptRemark(order)"
      />
      <q-btn
        v-if="!isGuest"
        color="primary"
        icon="print"
        label="打印"
        unelevated
        size="sm"
        :loading="printingId === order.id"
        @click="emit('print', order)"
      />
      <q-btn
        v-if="!isGuest && order.status === 0"
        color="teal"
        icon="price_change"
        label="修改"
        unelevated
        size="sm"
        @click="emit('price', order)"
      />
      <q-btn
        v-if="!isGuest && order.status === 0"
        color="negative"
        icon="block"
        label="作废"
        unelevated
        size="sm"
        :loading="voidingId === order.id"
        @click="confirmVoid(order)"
      />
      <q-btn
        v-if="order.status === 1"
        color="negative"
        icon="delete"
        label="删除"
        unelevated
        size="sm"
        :loading="deletingId === order.id"
        @click="confirmDelete(order)"
      />
    </div>

    <div class="order-items q-mt-sm">
      <OrderItemRow v-for="(it, idx) in order.items" :key="idx" :item="it" />
    </div>

    <div class="row items-center justify-end q-gutter-sm q-mt-sm">
      <span class="text-caption text-grey-7">共 {{ order.count }} 件</span>
      <span class="text-caption text-weight-bold text-negative"
        >合计 {{ fmtPrice(order.total) }}</span
      >
      <span
        v-if="order.paid > 0 && order.paid !== order.total"
        class="text-caption text-weight-bold text-deep-orange"
      >
        实付 {{ fmtPrice(order.paid) }}
      </span>
      <q-chip
        v-if="order.status === 0"
        color="orange"
        text-color="white"
        dense
        size="sm"
        class="q-ma-none"
      >
        待结束
      </q-chip>
    </div>
  </div>
</template>

<script setup lang="ts">
import { fmtPrice } from "@/utils/cart";
import OrderItemRow from "./OrderItemRow.vue";
import { useOrders, type Order } from "./useOrders";

defineProps<{ order: Order }>();
const emit = defineEmits<{
  finish: [order: Order];
  print: [order: Order];
  price: [order: Order];
}>();

const {
  isGuest,
  finishingId,
  remarkingId,
  printingId,
  voidingId,
  deletingId,
  copyToCart,
  promptRemark,
  confirmDelete,
  confirmVoid
} = useOrders();
</script>

<style scoped lang="scss">
.order-card {
  padding: 12px;
  margin-bottom: 12px;
  border: 1px solid #ececec;
  border-radius: 10px;
  background: #fff;
}

/* 卡面单号：加粗数字，时间在下方 */
.order-no {
  font-size: 21px;
  font-weight: 700;
  letter-spacing: 0.5px;
  font-variant-numeric: tabular-nums;
}

/* 右上角备注：最多占一半宽度，过长换行，不挤订单号 */
.order-remark {
  max-width: 50%;
  margin-left: 8px;
  padding: 2px 8px;
  border-radius: 6px;
  background: #f4f4f5;
  color: #555;
  font-size: 12px;
  line-height: 1.5;
  text-align: right;
  word-break: break-all;
}

.order-items {
  border-top: 1px solid #f5f5f5;
}

/* 操作按钮行：窄屏自动折行，不与订单号抢空间 */
.order-actions {
  flex-wrap: wrap;
}
</style>
