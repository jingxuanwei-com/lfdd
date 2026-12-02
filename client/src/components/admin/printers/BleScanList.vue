<template>
  <q-list bordered separator class="scan-list">
    <q-item-label header class="bg-blue-1 text-blue-8">
      低功耗蓝牙（BLE）
    </q-item-label>
    <q-item v-if="devices.length === 0">
      <q-item-section class="text-grey-6">
        {{ scanning ? "搜索中，等待附近设备广播…" : "未搜索到设备" }}
      </q-item-section>
    </q-item>
    <q-item
      v-for="d in devices"
      :key="d.deviceId"
      clickable
      v-ripple
      @click="emit('pick', d)"
    >
      <q-item-section avatar>
        <q-icon name="bluetooth" color="primary" />
      </q-item-section>
      <q-item-section>
        <q-item-label>{{ d.name || "未命名设备" }}</q-item-label>
        <q-item-label caption>{{ d.deviceId }}</q-item-label>
      </q-item-section>
      <q-item-section v-if="d.rssi != null" side caption>
        {{ d.rssi }} dBm
      </q-item-section>
    </q-item>
  </q-list>
</template>

<script setup lang="ts">
import type { BleScanDevice } from "@/utils/printer";

defineProps<{ devices: BleScanDevice[]; scanning: boolean }>();
const emit = defineEmits<{ pick: [device: BleScanDevice] }>();
</script>

<style scoped lang="scss">
.scan-list {
  max-height: calc(100vh - 320px);
  overflow-y: auto;
}
</style>
