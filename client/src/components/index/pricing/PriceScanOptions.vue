<template>
  <!-- 识别字段开关：售价 / 批发价 / 规格，下次拍照按开启的字段识别 -->
  <div class="scan-options row items-center q-gutter-md">
    <span class="text-caption text-grey-7">识别字段</span>
    <q-toggle v-model="fields.price" dense color="primary" label="售价" />
    <q-toggle v-model="fields.cost" dense color="primary" label="批发价" />
    <q-toggle v-model="fields.spec" dense color="primary" label="规格" />
    <span class="text-caption text-grey-6 option-hint">修改后重新拍照生效</span>
  </div>
</template>

<script setup lang="ts">
import { usePriceScan } from "./usePriceScan";

const { fields } = usePriceScan();
</script>

<style scoped lang="scss">
.scan-options {
  padding: 2px 12px;
  border: 1px solid #ececec;
  border-radius: 10px;
  background: #fff;
}

.option-hint {
  margin-left: auto;
}
</style>
