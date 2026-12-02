<template>
  <!-- 已保存设备：其他页面打印时直接从这里选 -->
  <q-list bordered separator>
    <q-item-label header class="bg-grey-2 text-grey-8">
      已添加打印机（{{ printers.length }}）
    </q-item-label>
    <q-item v-if="printers.length === 0">
      <q-item-section class="text-grey-6">
        还没有添加打印机，点上方「添加设备」或搜索后点击下方设备添加
      </q-item-section>
    </q-item>
    <SavedPrinterRow
      v-for="p in printers"
      :key="p.key"
      :printer="p"
      @edit="emit('edit', $event)"
    />
  </q-list>
</template>

<script setup lang="ts">
import { printers } from "@/utils/printerStore";
import SavedPrinterRow from "./SavedPrinterRow.vue";
import type { SavedPrinter } from "@/utils/printerStore";

const emit = defineEmits<{ edit: [printer: SavedPrinter] }>();
</script>
