<template>
  <!-- 分类筛选：横向点选，替代下拉框 -->
  <div class="row no-wrap q-gutter-xs q-px-none" style="overflow-x: auto">
    <q-btn
      v-for="opt in menuFilterOptions"
      :key="opt.value"
      dense
      unelevated
      size="sm"
      :label="opt.label"
      :color="String(filterMenu) === String(opt.value) ? 'primary' : 'grey-3'"
      :text-color="
        String(filterMenu) === String(opt.value) ? 'white' : 'grey-8'
      "
      @click="setFilter(opt.value)"
    />
  </div>
</template>

<script setup lang="ts">
import { useAdminShared } from "../adminShared";
import { useGoodsAdmin } from "./useGoodsAdmin";

const { filterMenu, menuFilterOptions } = useAdminShared();
const { setFilter } = useGoodsAdmin();
</script>
