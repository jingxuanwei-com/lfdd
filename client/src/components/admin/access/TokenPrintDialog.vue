<template>
  <q-dialog v-model="show">
    <q-card style="width: 300px; max-width: 95vw">
      <q-card-section class="text-h6">选择小票机</q-card-section>
      <q-list separator>
        <q-item v-for="p in receiptPrinters" :key="p.key" clickable :disable="printing" @click="printTo(p)">
          <q-item-section avatar>
            <q-icon name="print" />
          </q-item-section>
          <q-item-section>
            <q-item-label>{{ p.name || p.id }}</q-item-label>
            <q-item-label caption>
              {{ p.conn === "spp" ? "经典蓝牙" : "低功耗蓝牙" }} ·
              {{ p.encoding.toUpperCase() }}
            </q-item-label>
          </q-item-section>
        </q-item>
      </q-list>
      <q-card-actions align="right">
        <q-btn flat label="取消" v-close-popup />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useQuasar } from "quasar";
import {
  blePrintTo,
  buildQrPayload,
  isNative,
  sppPrint,
  webBluetoothPrintTo
} from "@/utils/printer";
import { printers, type SavedPrinter } from "@/utils/printerStore";
import { describeError } from "../adminShared";
import { useAccessTokens, type AccessTokenItem } from "./useAccessTokens";

const $q = useQuasar();
const store = useAccessTokens();

const show = ref(false);
const printing = ref(false);
const token = ref<AccessTokenItem | null>(null);

const receiptPrinters = computed(() =>
  printers.value.filter(p => p.transport === "bt" && p.kind === "receipt")
);

// 用小票机打印二维码：选择设备（已保存的小票机，仅蓝牙）
function open(t: AccessTokenItem) {
  const list = receiptPrinters.value;
  if (list.length === 0) {
    $q.notify({ message: "请先在「打印机」中添加小票机", color: "warning" });
    return;
  }
  token.value = t;
  if (list.length === 1) {
    void printTo(list[0]!);
    return;
  }
  show.value = true;
}

// 发送二维码到指定小票机
async function printTo(p: SavedPrinter) {
  const t = token.value;
  if (!t) return;
  printing.value = true;
  try {
    // 二维码下方标注有效期；永久令牌标「长期有效」
    const caption = t.expires_at
      ? `有效期至 ${store.expireText(t)}`
      : "长期有效";
    const payload = buildQrPayload(
      store.accessUrl(t.token),
      caption,
      p.encoding
    );
    const name =
      p.conn === "spp"
        ? await sppPrint({ address: p.id, name: p.name }, payload)
        : isNative()
          ? await blePrintTo(p.id, payload, p.name)
          : await webBluetoothPrintTo(p.id, payload);
    show.value = false;
    $q.notify({ message: `二维码已发送到「${name}」`, color: "positive" });
  } catch (e) {
    $q.notify({ message: describeError(e), color: "negative" });
  } finally {
    printing.value = false;
  }
}

defineExpose({ open });
</script>
