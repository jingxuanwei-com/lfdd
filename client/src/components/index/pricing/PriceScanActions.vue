<template>
  <!-- 拍照 / 选图入口：照片压缩后交给后端识图对比，上传过程显示进度与速度 -->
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

    <!-- 上传进度：上传完成后提示 AI 识别中 -->
    <div v-if="scanning && uploadProgress" class="q-mt-sm">
      <q-linear-progress
        :value="uploadProgress.percent / 100"
        color="primary"
        track-color="grey-3"
        size="6px"
        rounded
      />
      <div class="text-caption text-grey-7 q-mt-xs">
        <template v-if="uploadProgress.percent < 100">
          照片上传中 {{ uploadProgress.percent }}% ·
          {{ formatSpeed(uploadProgress.speed) }}
        </template>
        <template v-else>照片已上传，AI 正在识别…</template>
      </div>
    </div>

    <div class="text-caption text-grey-7 q-mt-sm">
      拍价目表或价格标签，照片会自动压缩后交给 AI 识别，与当前售价逐条对比
    </div>
  </div>
</template>

<script setup lang="ts">
import { formatSpeed } from "@/utils/xhrUpload";
import { usePriceScan } from "./usePriceScan";

const { scanning, uploadProgress, pickImage } = usePriceScan();
</script>
