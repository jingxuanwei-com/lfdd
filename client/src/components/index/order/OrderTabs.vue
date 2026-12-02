<template>
  <!-- 标题栏：未结束 / 已结束 两个页签 -->
  <div class="row items-center justify-between q-px-md q-py-sm">
    <q-tabs
      v-model="statusTab"
      dense
      active-color="primary"
      class="col"
      @update:model-value="onTabChange"
    >
      <q-tab name="0" label="未结束" />
      <q-tab v-if="!isGuest" name="1" label="已结束" />
    </q-tabs>
    <q-btn
      flat
      dense
      size="sm"
      color="primary"
      icon="refresh"
      label="刷新"
      @click="loadOrders(true)"
    />
  </div>
</template>

<script setup lang="ts">
import { useOrders } from "./useOrders";

const { statusTab, isGuest, onTabChange, loadOrders } = useOrders();
</script>
