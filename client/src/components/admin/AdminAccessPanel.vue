<template>
  <div class="column q-gutter-md" style="max-width: 720px">
    <AccessControlCard />
    <AccessTokenList @create="createDlg?.open()" @qr="onQr" @print="printDlg?.open($event)" />
    <TokenCreateDialog ref="createDlg" />
    <TokenQrDialog ref="qrDlg" />
    <TokenPrintDialog ref="printDlg" />
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import AccessControlCard from "./access/AccessControlCard.vue";
import AccessTokenList from "./access/AccessTokenList.vue";
import TokenCreateDialog from "./access/TokenCreateDialog.vue";
import TokenQrDialog from "./access/TokenQrDialog.vue";
import TokenPrintDialog from "./access/TokenPrintDialog.vue";
import {
  provideAccessTokens,
  type AccessTokenItem
} from "./access/useAccessTokens";

provideAccessTokens();

const createDlg = ref<InstanceType<typeof TokenCreateDialog> | null>(null);
const qrDlg = ref<InstanceType<typeof TokenQrDialog> | null>(null);
const printDlg = ref<InstanceType<typeof TokenPrintDialog> | null>(null);

function onQr(t: AccessTokenItem) {
  qrDlg.value?.open(t.token);
}
</script>
