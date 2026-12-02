<template>
  <!-- 媒体：上传 / 拍照 / 添加链接 三个同色（主色描边）等宽按钮，同一行不折行 -->
  <div class="media-actions">
    <q-btn
      dense
      outline
      color="primary"
      icon="upload"
      label="上传"
      no-caps
      class="media-link-btn"
      :loading="uploading"
      @click="openPicker"
    />
    <q-btn
      dense
      outline
      color="primary"
      icon="photo_camera"
      label="拍照"
      no-caps
      class="media-link-btn"
      :loading="uploading"
      @click="capture"
    />
    <q-btn
      dense
      outline
      color="primary"
      icon="link"
      label="添加链接"
      no-caps
      class="media-link-btn"
      @click="linkDlg = true"
    />
  </div>
  <div v-if="media.length" ref="gridRef" class="media-grid">
    <div v-for="(m, i) in media" :key="mediaKey(m)" class="media-item">
      <img v-if="m.type === 'image'" :src="mediaSrc(m)" alt="" />
      <video
        v-else-if="m.type === 'video'"
        :src="mediaSrc(m)"
        muted
        playsinline
        preload="metadata"
      />
      <div v-else class="media-web">
        <q-icon name="language" size="26px" />
      </div>
      <q-btn
        round
        dense
        size="xs"
        color="negative"
        icon="close"
        class="media-remove"
        @click="media.splice(i, 1)"
      />
      <div
        v-if="m.type === 'image' && mediaKey(m) === firstImage"
        class="media-tag"
        >首页</div
      >
    </div>
  </div>
  <div v-if="media.length > 1" class="text-caption text-grey-7">
    按住图片拖动可调整顺序，第一张图片作为首页展示。
  </div>

  <!-- 第三方链接：手动粘贴或扫一扫二维码 -->
  <link-scan-dialog v-model="linkDlg" @ok="addUrl" />
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import Sortable from "sortablejs";
import LinkScanDialog from "./LinkScanDialog.vue";
import {
  firstMediaImage,
  mediaKey,
  mediaSrc,
  type GoodsMedia
} from "./goodsAdminTypes";
import { useGoodsMedia } from "./useGoodsMedia";

const media = defineModel<GoodsMedia[]>({ required: true });

const { uploading, openPicker, capture, addUrl } = useGoodsMedia(media);

const linkDlg = ref(false);
const firstImage = computed(() => firstMediaImage(media.value));

// 商品媒体拖拽排序：拖动后同步媒体顺序（第一张图片即首页图）；
// SortableJS 同时支持鼠标与触屏
const gridRef = ref<HTMLElement | null>(null);
let sortable: Sortable | null = null;

function destroySortable() {
  sortable?.destroy();
  sortable = null;
}

async function setupSortable() {
  await nextTick();
  if (!gridRef.value) return;

  destroySortable();
  sortable = Sortable.create(gridRef.value, {
    animation: 150,
    ghostClass: "media-ghost",
    // 删除按钮不参与拖动
    filter: ".media-remove",
    preventOnFilter: false,
    onEnd: e => {
      const from = e.oldIndex;
      const to = e.newIndex;
      if (from == null || to == null || from === to) return;
      const [moved] = media.value.splice(from, 1);
      if (moved) media.value.splice(to, 0, moved);
    }
  });
}

watch(
  () => media.value.length,
  len => {
    if (!len) {
      destroySortable();
      return;
    }
    void setupSortable();
  },
  { immediate: true }
);

defineExpose({ destroySortable });
</script>

<style scoped lang="scss">
/* 商品媒体：多图/视频缩略图网格 */
.media-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(72px, 1fr));
  gap: 8px;
}

/* 拖动中的占位：半透明提示落点 */
.media-ghost {
  opacity: 0.4;
  outline: 2px dashed var(--q-primary);
  outline-offset: -2px;
}

/* 网页嵌套项：缩略图占位 */
.media-web {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #eef1f5;
  color: #5f6b7a;
}

/* 媒体操作区：上传 / 拍照 / 添加链接 三个同色（主色描边）等宽按钮，同一行不折行 */
.media-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: nowrap;
}

/* 三个媒体按钮：等宽、同高（40px）、同圆角 */
.media-link-btn {
  flex: 1 1 0;
  min-width: 0;
  height: 40px;
  border-radius: 4px;
}

/* 窄屏：缩小间距，三个按钮保持一行 */
@media (max-width: 479px) {
  .media-actions {
    gap: 6px;
  }
}

.media-item {
  position: relative;
  aspect-ratio: 1;
  border-radius: 6px;
  overflow: hidden;
  background: #f5f5f5;

  img,
  video {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
}

.media-remove {
  position: absolute;
  top: 2px;
  right: 2px;
  z-index: 1;
}

.media-tag {
  position: absolute;
  left: 2px;
  bottom: 2px;
  padding: 0 4px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 10px;
  line-height: 16px;
}
</style>
