<template>
  <q-toolbar class="q-px-none">
    <q-btn color="primary" icon="add" label="添加设备" @click="emit('add')" />
    <q-btn
      class="q-ml-sm"
      outline
      color="primary"
      icon="bluetooth_searching"
      :label="scanning ? '搜索中…' : '搜索蓝牙'"
      :loading="scanning"
      @click="startScan"
    />
    <q-btn
      v-if="scanning"
      class="q-ml-sm"
      flat
      label="停止"
      @click="stopScan"
    />
    <q-space />
    <span class="text-caption text-grey-6"
      >点已保存设备可编辑 / 测试 / 删除</span
    >
  </q-toolbar>
</template>

<script setup lang="ts">
import { usePrinters } from "./usePrinters";

const emit = defineEmits<{ add: [] }>();

const { scanning, startScan, stopScan } = usePrinters();
</script>
