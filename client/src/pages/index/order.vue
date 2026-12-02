<template>
  <q-page class="order-page column" :style-fn="pageStyle">
    <OrderTabs />
    <OrderSearchBar v-if="isAdmin" />

    <OrderEmpty v-if="orders.length === 0 && !loading" />
    <OrderList
      v-else
      @finish="finishDlg?.open($event)"
      @print="printDlg?.open($event)"
      @price="priceDlg?.open($event)"
    />

    <OrderPrintDialog ref="printDlg" />
    <OrderFinishDialog ref="finishDlg" />
    <OrderPriceDialog ref="priceDlg" />
  </q-page>
</template>

<script setup lang="ts">
import { ref } from "vue";
import OrderEmpty from "@/components/index/order/OrderEmpty.vue";
import OrderFinishDialog from "@/components/index/order/OrderFinishDialog.vue";
import OrderList from "@/components/index/order/OrderList.vue";
import OrderPriceDialog from "@/components/index/order/OrderPriceDialog.vue";
import OrderPrintDialog from "@/components/index/order/OrderPrintDialog.vue";
import OrderSearchBar from "@/components/index/order/OrderSearchBar.vue";
import OrderTabs from "@/components/index/order/OrderTabs.vue";
import { provideOrders } from "@/components/index/order/useOrders";

const ordersStore = provideOrders();

const { isAdmin, orders, loading } = ordersStore;

const printDlg = ref<InstanceType<typeof OrderPrintDialog> | null>(null);
const finishDlg = ref<InstanceType<typeof OrderFinishDialog> | null>(null);
const priceDlg = ref<InstanceType<typeof OrderPriceDialog> | null>(null);

// QPage styleFn：header/footer 占位后剩余高度，让页面撑满、列表区各自滚动
function pageStyle(offset: number, height: number) {
  if (height > 0) {
    return { height: `${height - offset}px` };
  }
  return { height: offset !== 0 ? `calc(100vh - ${offset}px)` : "100vh" };
}
</script>

<style scoped lang="scss">
.order-page {
  overflow: hidden;
  background: #fff;
}

/* 子组件不带位置：列表/空态如何占位与滚动由本页决定 */
.order-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 16px;
}

.empty-box {
  flex: 1;
}
</style>
