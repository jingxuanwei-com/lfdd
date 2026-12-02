<template>
  <q-list bordered separator class="scan-list">
    <q-item-label header class="bg-teal-1 text-teal-8">
      传统蓝牙（SPP）
    </q-item-label>
    <q-item v-if="devices.length === 0">
      <q-item-section class="text-grey-6">
        {{
          !isNative()
            ? "传统蓝牙仅 App 内可用"
            : scanning
              ? "搜索中，等待设备进入配对模式…"
              : "未搜索到设备"
        }}
      </q-item-section>
    </q-item>
    <q-item
      v-for="d in devices"
      :key="d.address"
      clickable
      v-ripple
      @click="emit('pick', d)"
    >
      <q-item-section avatar>
        <q-icon name="settings_input_antenna" color="teal" />
      </q-item-section>
      <q-item-section>
        <q-item-label>{{ d.name || "未命名设备" }}</q-item-label>
        <q-item-label caption>{{ d.address }}</q-item-label>
      </q-item-section>
    </q-item>
  </q-list>
</template>

<script setup lang="ts">
import { isNative, type SppDevice } from "@/utils/printer";

defineProps<{ devices: SppDevice[]; scanning: boolean }>();
const emit = defineEmits<{ pick: [device: SppDevice] }>();
</script>

<style scoped lang="scss">
.scan-list {
  max-height: calc(100vh - 320px);
  overflow-y: auto;
}
</style>
