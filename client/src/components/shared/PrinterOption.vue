<template>
  <q-item-section avatar>
    <q-icon :name="icon" :color="color" />
  </q-item-section>
  <q-item-section>
    <q-item-label>{{ printer.name || printer.id }}</q-item-label>
    <q-item-label caption>{{ caption }}</q-item-label>
  </q-item-section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { SavedPrinter } from "@/utils/printerStore";

const props = defineProps<{
  printer: SavedPrinter;
  /** 副标题里是否带设备 ID */
  showId?: boolean;
  /** 副标题里是否带「小票机 / 标签打印机」 */
  showKind?: boolean;
}>();

const icon = computed(() =>
  props.printer.kind === "label"
    ? "label"
    : props.printer.conn === "spp"
      ? "settings_input_antenna"
      : "bluetooth"
);

const color = computed(() =>
  props.printer.kind === "label"
    ? "deep-purple"
    : props.printer.conn === "spp"
      ? "teal"
      : "primary"
);

// 副标题：类型 · 连接方式 · [设备 ID] · 编码
const caption = computed(() => {
  const p = props.printer;
  const kind = p.kind === "label" ? "标签打印机" : "小票机";
  const transport =
    p.transport === "wifi" ? "WiFi" : p.conn === "spp" ? "传统蓝牙" : "低功耗";
  const parts = [
    props.showKind === false ? "" : kind,
    transport,
    props.showId ? p.id : "",
    p.encoding === "utf8" ? "UTF-8" : "GBK"
  ];
  return parts.filter(Boolean).join(" · ");
});
</script>
