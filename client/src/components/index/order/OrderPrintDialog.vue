<template>
  <q-dialog v-model="show">
    <q-card class="print-card">
      <q-card-section class="row items-center justify-between">
        <span class="text-body2 text-weight-medium">打印小票</span>
        <q-icon name="print" color="primary" />
      </q-card-section>

      <q-card-section class="q-pt-none">
        <div class="text-caption text-grey-7">订单 {{ order?.order_no }}</div>

        <!-- 已添加设备：点选即打印（编码按各设备设置） -->
        <q-list v-if="printers.length > 0" bordered separator class="q-mt-sm">
          <q-item v-for="p in printers" :key="p.key" clickable v-ripple :disable="printing" @click="printWith(p)">
            <q-item-section avatar>
              <q-icon :name="p.kind === 'label'
                  ? 'label'
                  : p.conn === 'spp'
                    ? 'settings_input_antenna'
                    : 'bluetooth'
                " :color="p.kind === 'label'
                    ? 'deep-purple'
                    : p.conn === 'spp'
                      ? 'teal'
                      : 'primary'
                  " />
            </q-item-section>
            <q-item-section>
              <q-item-label>{{ p.name }}</q-item-label>
              <q-item-label caption>
                {{ p.kind === "label" ? "标签打印机" : "小票机" }} ·
                {{
                  p.transport === "wifi"
                    ? "WiFi"
                    : p.conn === "spp"
                      ? "传统蓝牙"
                      : "低功耗"
                }}
                · {{ p.encoding === "utf8" ? "UTF-8" : "GBK" }}
              </q-item-label>
            </q-item-section>
            <q-item-section side>
              <q-icon name="print" color="grey-7" />
            </q-item-section>
          </q-item>
        </q-list>

        <!-- 没有设备：引导去管理页添加 -->
        <div v-else class="column items-center q-mt-md">
          <q-icon name="printer" size="48px" color="grey-4" />
          <div class="text-body2 text-grey-7 q-mt-sm">还没有添加打印机</div>
          <q-btn class="q-mt-sm" color="primary" label="去添加设备" unelevated @click="goManagePrinter" />
        </div>

        <div v-if="printStatus" class="q-mt-sm text-caption" :class="printStatusOk ? 'text-positive' : 'text-negative'">
          {{ printStatus }}
        </div>
      </q-card-section>

      <q-card-actions align="right">
        <q-btn flat label="关闭" v-close-popup />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import {
  bleInit,
  blePrintTo,
  buildOrderPayload,
  describeError,
  isNative,
  sppPrint,
  webBluetoothPrintTo,
  type ReceiptOrder
} from "@/utils/printer";
import { printers, type SavedPrinter } from "@/utils/printerStore";
import { useOrders, type Order } from "./useOrders";

const router = useRouter();
const { printingId } = useOrders();

const show = ref(false);
const order = ref<Order | null>(null);
const printing = ref(false);
const printStatus = ref("");
const printStatusOk = ref(false);

function open(o: Order) {
  order.value = o;
  printStatus.value = "";
  printStatusOk.value = false;
  show.value = true;
}

// 没有已添加设备时跳设备管理页
function goManagePrinter() {
  show.value = false;
  void router.push("/admin");
}

function toReceipt(o: Order): ReceiptOrder {
  return {
    orderNo: o.order_no,
    createdAt: o.created_at,
    count: o.count,
    total: o.total,
    paid: o.paid,
    items: o.items.map(it => ({
      name: it.name,
      spec: it.spec,
      qty: it.qty,
      price: it.price
    }))
  };
}

// 选中已添加设备打印：按设备连接方式（BLE/SPP）与编码格式出票
// WiFi / 标签为占位项，暂不支持
async function printWith(p: SavedPrinter) {
  const o = order.value;
  if (!o || printing.value) return;
  if (p.transport === "wifi") {
    printStatusOk.value = false;
    printStatus.value = "WiFi 打印即将支持，暂无法使用该设备";
    return;
  }
  if (p.kind === "label") {
    printStatusOk.value = false;
    printStatus.value =
      "标签打印即将支持，暂无法使用该设备；小票打印请在管理页把设备类型改为小票机";
    return;
  }
  printing.value = true;
  printingId.value = o.id;
  try {
    const payload = buildOrderPayload(toReceipt(o), p.encoding);
    let name: string;
    if (p.conn === "spp") {
      if (!isNative())
        throw new Error("网页端不支持传统蓝牙打印，请在 App 中打印");
      name = await sppPrint({ address: p.id, name: p.name }, payload);
    } else if (isNative()) {
      try {
        await bleInit(); // 初始化（内部触发 Android「附近设备」权限）
      } catch {
        // 已初始化过则忽略（权限被拒时由下面 blePrintTo 统一报错）
      }
      name = await blePrintTo(p.id, payload, p.name);
    } else {
      await webBluetoothPrintTo(p.id, payload);
      name = p.name;
    }
    printStatusOk.value = true;
    printStatus.value = `已发送到「${name}」，请查看打印机出纸`;
  } catch (e) {
    printStatusOk.value = false;
    printStatus.value = describeError(e);
  } finally {
    printing.value = false;
    printingId.value = null;
  }
}

defineExpose({ open });
</script>

<style scoped lang="scss">
.print-card {
  min-width: 340px;
  max-width: 90vw;
}
</style>
