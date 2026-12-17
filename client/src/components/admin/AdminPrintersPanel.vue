<template>
  <div>
    <PrintersToolbar @add="formDlg?.openManual()" />

    <PrinterStatusBanner class="q-mb-sm" :status="status" :ok="statusOk" />

    <SavedPrinterList class="q-mb-sm" @edit="formDlg?.openEdit($event)" />

    <div class="row q-col-gutter-sm full-height">
      <div class="col-6">
        <BleScanList
          :devices="bleDevices"
          :scanning="scanning"
          @pick="formDlg?.openScanned($event, 'ble')"
        />
      </div>
      <div class="col-6">
        <SppScanList
          :devices="sppDevices"
          :scanning="scanning"
          @pick="formDlg?.openScanned($event, 'spp')"
        />
      </div>
    </div>

    <LabelSettingsPanel class="q-mt-md" />

    <PrinterFormDialog ref="formDlg" />
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import BleScanList from "./printers/BleScanList.vue";
import LabelSettingsPanel from "./printers/LabelSettingsPanel.vue";
import PrinterFormDialog from "./printers/PrinterFormDialog.vue";
import PrinterStatusBanner from "./printers/PrinterStatusBanner.vue";
import PrintersToolbar from "./printers/PrintersToolbar.vue";
import SavedPrinterList from "./printers/SavedPrinterList.vue";
import SppScanList from "./printers/SppScanList.vue";
import { providePrinters } from "./printers/usePrinters";

const printersStore = providePrinters();

const { status, statusOk, bleDevices, sppDevices, scanning } = printersStore;

const formDlg = ref<InstanceType<typeof PrinterFormDialog> | null>(null);
</script>
