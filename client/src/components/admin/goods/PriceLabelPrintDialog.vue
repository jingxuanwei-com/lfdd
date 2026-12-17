<template>
  <q-dialog v-model="show">
    <q-card class="print-card">
      <q-card-section class="row items-center justify-between">
        <span class="text-body2 text-weight-medium">打印价格标签</span>
        <q-icon name="label" color="deep-purple" />
      </q-card-section>

      <q-card-section class="q-pt-none">
        <div class="text-caption text-grey-7">
          {{ goods?.name }} · {{ priceText }}
        </div>
        <div class="text-caption text-grey-6">
          标签内容：第一行商品名，下一行居中价格
        </div>

        <!-- 已添加的标签打印机：点选即打印 -->
        <q-list v-if="labelPrinters.length > 0" bordered separator class="q-mt-sm">
          <q-item
            v-for="p in labelPrinters"
            :key="p.key"
            clickable
            v-ripple
            :disable="printing"
            @click="printWith(p)"
          >
            <PrinterOption :printer="p" />
            <q-item-section side>
              <q-icon name="print" color="grey-7" />
            </q-item-section>
          </q-item>
        </q-list>

        <!-- 没有标签打印机：引导去设备管理添加 -->
        <div v-else class="column items-center q-mt-md">
          <q-icon name="printer" size="48px" color="grey-4" />
          <div class="text-body2 text-grey-7 q-mt-sm">还没有添加标签打印机</div>
          <q-btn
            class="q-mt-sm"
            color="primary"
            label="去添加设备"
            unelevated
            @click="goManagePrinter"
          />
        </div>

        <div
          v-if="printStatus"
          class="q-mt-sm text-caption"
          :class="printStatusOk ? 'text-positive' : 'text-negative'"
        >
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
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import {
  bleLabelPrintTo,
  buildPriceLabelPayload,
  describeError,
  isNative,
  LABEL_ESC_PREFIX,
  webLabelPrintTo
} from "@/utils/printer";
import { printers, type SavedPrinter } from "@/utils/printerStore";
import PrinterOption from "@/components/shared/PrinterOption.vue";
import type { AdminGoods } from "./goodsAdminTypes";

const router = useRouter();

const show = ref(false);
const goods = ref<AdminGoods | null>(null);
const printing = ref(false);
const printStatus = ref("");
const printStatusOk = ref(false);

// 第一行商品名，下一行居中打印价格（元；整数不打小数点，不带符号）
const priceText = computed(() => {
  if (!goods.value) return "";
  const yuan = goods.value.price / 100;
  return Number.isInteger(yuan) ? String(yuan) : String(Number(yuan.toFixed(2)));
});
const labelPrinters = computed(() =>
  printers.value.filter(p => p.kind === "label")
);

function open(g: AdminGoods) {
  goods.value = g;
  printStatus.value = "";
  printStatusOk.value = false;
  show.value = true;
}

function goManagePrinter() {
  show.value = false;
  void router.push("/admin/printers");
}

async function printWith(p: SavedPrinter) {
  const g = goods.value;
  if (!g || printing.value) return;
  if (p.transport === "wifi") {
    printStatusOk.value = false;
    printStatus.value = "WiFi 打印即将支持，暂无法使用该设备";
    return;
  }
  printing.value = true;
  try {
    const payload = buildPriceLabelPayload(g.name, priceText.value);
    const name = isNative()
      ? await bleLabelPrintTo(p.id, payload, p.name, {
          prefix: LABEL_ESC_PREFIX
        })
      : await webLabelPrintTo(p.id, payload, { prefix: LABEL_ESC_PREFIX });
    printStatusOk.value = true;
    printStatus.value = `已发送到「${name}」，请查看标签机出纸`;
  } catch (e) {
    printStatusOk.value = false;
    printStatus.value = describeError(e);
  } finally {
    printing.value = false;
  }
}

defineExpose({ open });
</script>

<style scoped lang="scss">
.print-card {
  min-width: 320px;
  max-width: 90vw;
}
</style>
