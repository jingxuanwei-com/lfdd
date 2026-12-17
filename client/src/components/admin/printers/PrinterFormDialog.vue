<template>
  <q-dialog v-model="show" persistent>
    <q-card style="width: 400px; max-width: 95vw">
      <q-card-section class="text-subtitle1">
        {{ form.editing ? "编辑打印机" : "添加打印机" }}
      </q-card-section>
      <q-card-section class="column q-gutter-sm">
        <!-- 设备类型：小票机 / 标签打印机 -->
        <q-select
          v-model="form.kind"
          :options="kindOptions"
          label="设备类型"
          outlined
          dense
          emit-value
          map-options
        />
        <!-- 连接方式：WiFi 打印占位 -->
        <q-select
          v-model="form.transport"
          :options="transportOptions"
          label="连接方式"
          outlined
          dense
          emit-value
          map-options
        />
        <!-- 蓝牙子类型（仅连接方式=蓝牙） -->
        <q-select
          v-if="form.transport === 'bt'"
          v-model="form.conn"
          :options="connOptions"
          label="蓝牙方式"
          outlined
          dense
          emit-value
          map-options
        />
        <q-input
          v-model="form.id"
          :label="
            form.transport === 'wifi' ? '打印机地址（IP:端口）' : '蓝牙地址'
          "
          outlined
          dense
          :placeholder="
            form.transport === 'wifi' ? '192.168.1.88:9100' : undefined
          "
          :hint="
            form.transport === 'wifi'
              ? 'WiFi 打印即将支持，可先保存'
              : undefined
          "
        />
        <q-input
          v-model="form.name"
          label="设备名称"
          outlined
          dense
          autofocus
        />
        <q-select
          v-model="form.encoding"
          :options="encOptions"
          label="编码格式"
          outlined
          dense
          emit-value
          map-options
        />
        <div class="text-caption text-grey-6">
          国产热敏机一般选 GBK；打印中文乱码时切换另一种再试
        </div>
        <!-- 已添加的标签机：高级设置（参数读写/自检页/纸张学习/恢复出厂） -->
        <q-expansion-item
          v-if="form.editing && form.kind === 'label'"
          dense
          dense-toggle
          icon="tune"
          label="高级设置"
          header-class="text-body2"
          class="q-mt-sm"
        >
          <LabelSettingsPanel :printer="editingPrinter" />
        </q-expansion-item>
      </q-card-section>
      <q-card-actions align="right">
        <q-btn flat label="取消" v-close-popup />
        <q-btn color="primary" label="保存" unelevated @click="save" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { useQuasar } from "quasar";
import type {
  BleScanDevice,
  PrinterConn,
  PrinterEncoding,
  SppDevice
} from "@/utils/printer";
import {
  savePrinter,
  updatePrinter,
  type PrinterKind,
  type PrinterTransport,
  type SavedPrinter
} from "@/utils/printerStore";
import LabelSettingsPanel from "./LabelSettingsPanel.vue";

const encOptions = [
  { label: "GBK（推荐）", value: "gbk" },
  { label: "UTF-8", value: "utf8" }
];
const kindOptions = [
  { label: "小票机", value: "receipt" },
  { label: "标签打印机", value: "label" }
];
const transportOptions = [
  { label: "蓝牙", value: "bt" },
  { label: "WiFi（即将支持）", value: "wifi" }
];
const connOptions = [
  { label: "低功耗蓝牙", value: "ble" },
  { label: "传统蓝牙", value: "spp" }
];

const $q = useQuasar();
const show = ref(false);
const form = reactive({
  id: "",
  name: "",
  conn: "ble" as PrinterConn,
  transport: "bt" as PrinterTransport,
  kind: "receipt" as PrinterKind,
  encoding: "gbk" as PrinterEncoding,
  editing: false,
  key: "" // 编辑目标（不去重，按 key 操作）
});

const editingPrinter = computed<SavedPrinter>(() => ({
  key: form.key,
  id: form.id.trim(),
  name: form.name.trim() || "标签打印机",
  conn: form.conn,
  transport: form.transport,
  kind: form.kind,
  encoding: form.encoding
}));

function reset() {
  form.editing = false;
  form.key = "";
  form.id = "";
  form.name = "";
  form.conn = "ble";
  form.transport = "bt";
  form.kind = "receipt";
  form.encoding = "gbk";
}

// 手动添加（扫描不到时手填地址）
function openManual() {
  reset();
  show.value = true;
}

// 扫描列表点设备 → 弹添加对话框（预填地址/名称/连接方式，每次保存都是新条目，不去重）
function openScanned(d: BleScanDevice | SppDevice, conn: PrinterConn) {
  reset();
  form.conn = conn;
  form.id =
    conn === "ble" ? (d as BleScanDevice).deviceId : (d as SppDevice).address;
  form.name = d.name || "小票机";
  show.value = true;
}

// 编辑已保存设备（改名 / 换类型 / 换连接方式 / 换编码）
function openEdit(p: SavedPrinter) {
  form.editing = true;
  form.key = p.key;
  form.id = p.id;
  form.name = p.name;
  form.conn = p.conn;
  form.transport = p.transport;
  form.kind = p.kind;
  form.encoding = p.encoding;
  show.value = true;
}

function save() {
  const id = form.id.trim();
  if (!id) {
    $q.notify({ message: "请填写打印机地址", color: "negative" });
    return;
  }
  const name = form.name.trim() || "小票机";
  const body = {
    id,
    name,
    conn: form.conn,
    transport: form.transport,
    kind: form.kind,
    encoding: form.encoding
  };
  if (form.editing) updatePrinter(form.key, body);
  else savePrinter(body);
  show.value = false;
  $q.notify({ message: "已保存打印机", color: "positive" });
}

defineExpose({ openManual, openScanned, openEdit });
</script>
