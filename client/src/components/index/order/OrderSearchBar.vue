<template>
  <!-- 管理员：服务端搜索（按单号 / 日期） -->
  <div class="row items-center q-gutter-xs q-px-md q-pb-sm">
    <q-input
      v-model="searchKeyword"
      dense
      outlined
      clearable
      placeholder="按单号搜索"
      class="col"
      @keyup.enter="loadOrders(true)"
      @clear="onKeywordClear"
    >
      <template #prepend>
        <q-icon name="search" />
      </template>
    </q-input>
    <q-input
      v-model="searchDate"
      dense
      outlined
      clearable
      type="date"
      class="col"
      @update:model-value="loadOrders(true)"
      @clear="onDateClear"
    />
    <q-btn
      dense
      unelevated
      color="primary"
      label="搜索"
      @click="loadOrders(true)"
    />
  </div>
</template>

<script setup lang="ts">
import { useOrders } from "./useOrders";

const { searchKeyword, searchDate, loadOrders, onKeywordClear, onDateClear } =
  useOrders();
</script>
