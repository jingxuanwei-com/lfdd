<template>
  <!-- 拍照 / 选图入口：照片压缩后交给后端识图对比 -->
  <div class="scan-actions">
    <div class="row no-wrap q-gutter-sm">
      <q-btn
        class="col"
        color="primary"
        unelevated
        no-caps
        icon="photo_camera"
        label="拍照"
        :loading="scanning"
        @click="pickImage(true)"
      />
      <q-btn
        class="col"
        outline
        color="primary"
        no-caps
        icon="photo_library"
        label="相册选图"
        :loading="scanning"
        @click="pickImage(false)"
      />
    </div>
    <div class="text-caption text-grey-7 q-mt-sm">
      拍价目表或价格标签，照片会自动压缩后交给 AI 识别，与当前售价逐条对比
    </div>
  </div>
</template>

<script setup lang="ts">
import { usePriceScan } from "./usePriceScan";

const { scanning, pickImage } = usePriceScan();
</script>
