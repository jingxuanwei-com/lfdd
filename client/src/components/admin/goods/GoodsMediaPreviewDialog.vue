<template>
  <!-- 媒体预览：编辑商品时点缩略图/网页项即可全屏查看（图片、视频、网页） -->
  <q-dialog v-model="show">
    <q-card class="media-preview-card">
      <q-card-section class="row items-center justify-between q-py-sm">
        <span class="text-caption text-grey-7">媒体预览</span>
        <q-btn flat round dense size="sm" icon="close" aria-label="关闭" @click="show = false" />
      </q-card-section>
      <q-card-section class="q-pt-none media-preview-body">
        <img
          v-if="current?.type === 'image'"
          :src="mediaSrc(current)"
          alt=""
          class="preview-media"
        />
        <video
          v-else-if="current?.type === 'video'"
          :src="mediaSrc(current)"
          controls
          playsinline
          class="preview-media"
        />
        <iframe v-else-if="current" :src="mediaSrc(current)" class="preview-web" />
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { mediaSrc, type GoodsMedia } from "./goodsAdminTypes";

const show = ref(false);
const current = ref<GoodsMedia | null>(null);

function open(m: GoodsMedia) {
  current.value = m;
  show.value = true;
}

defineExpose({ open });
</script>

<style scoped lang="scss">
.media-preview-card {
  width: 560px;
  max-width: 94vw;
}

.media-preview-body {
  max-height: 70vh;
  overflow: auto;
  background: #f5f5f5;
}

.preview-media {
  display: block;
  max-width: 100%;
  max-height: 70vh;
  margin: 0 auto;
  object-fit: contain;
}

.preview-web {
  width: 100%;
  height: 60vh;
  border: 0;
  background: #fff;
}
</style>
