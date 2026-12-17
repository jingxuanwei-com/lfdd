<template>
  <div>
    <GoodsFilterBar />
    <GoodsToolbar @create="editDlg?.open()" />
    <GoodsAdminList
      @edit="editDlg?.open($event)"
      @print-label="labelDlg?.open($event)"
    />
    <GoodsEditDialog ref="editDlg" @saved="load" />
    <PriceLabelPrintDialog ref="labelDlg" />
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import GoodsAdminList from "./goods/GoodsAdminList.vue";
import GoodsEditDialog from "./goods/GoodsEditDialog.vue";
import GoodsFilterBar from "./goods/GoodsFilterBar.vue";
import GoodsToolbar from "./goods/GoodsToolbar.vue";
import PriceLabelPrintDialog from "./goods/PriceLabelPrintDialog.vue";
import { provideGoodsAdmin } from "./goods/useGoodsAdmin";

const { load } = provideGoodsAdmin();

const editDlg = ref<InstanceType<typeof GoodsEditDialog> | null>(null);
const labelDlg = ref<InstanceType<typeof PriceLabelPrintDialog> | null>(null);
</script>
