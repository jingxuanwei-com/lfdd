<template>
  <q-item>
    <PrinterOption :printer="printer" show-id />
    <q-item-section side>
      <div class="row no-wrap q-gutter-xs">
        <q-btn
          dense
          flat
          round
          icon="edit"
          aria-label="编辑打印机"
          @click="emit('edit', printer)"
        />
        <q-btn
          dense
          flat
          round
          icon="print"
          color="primary"
          aria-label="测试打印"
          @click="testPrinter(printer)"
        />
        <q-btn
          dense
          flat
          round
          icon="delete"
          color="negative"
          aria-label="删除打印机"
          @click="confirmRemove"
        />
      </div>
    </q-item-section>
  </q-item>
</template>

<script setup lang="ts">
import { useQuasar } from "quasar";
import { removePrinter, type SavedPrinter } from "@/utils/printerStore";
import PrinterOption from "@/components/shared/PrinterOption.vue";
import { usePrinters } from "./usePrinters";

const props = defineProps<{ printer: SavedPrinter }>();
const emit = defineEmits<{ edit: [printer: SavedPrinter] }>();

const $q = useQuasar();
const { testPrinter } = usePrinters();

function confirmRemove() {
  $q.dialog({
    title: "删除打印机",
    message: `确定删除「${props.printer.name}」？`,
    cancel: true
  }).onOk(() => removePrinter(props.printer.key));
}
</script>
