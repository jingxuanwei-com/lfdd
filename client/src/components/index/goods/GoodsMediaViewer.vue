<template>
  <!-- 商品图片/视频查看：自制全屏预览，支持左右滑动切换。
       用 q-dialog 承载：App 内返回键由 Quasar 统一拦截关闭预览，不会直接退出 App -->
  <q-dialog v-model="viewerOpen" maximized>
    <div class="viewer-wrap">
      <q-btn
        round
        dense
        flat
        icon="close"
        color="white"
        class="viewer-close"
        aria-label="关闭"
        @click="requestCloseViewer"
      />
      <div
        ref="viewerScroller"
        class="viewer-scroller"
        @scroll.passive="onViewerScroll"
        @pointerdown="onViewerPointerDown"
        @pointermove="onViewerPointerMove"
        @pointerup="onViewerPointerUp"
        @pointerleave="onViewerPointerUp"
      >
        <div v-for="m in viewerMedia" :key="mediaKey(m)" class="viewer-slide">
          <img
            v-if="m.type === 'image'"
            :src="mediaSrc(m)"
            alt=""
            class="viewer-media"
            draggable="false"
          />
          <video
            v-else-if="m.type === 'video'"
            :src="mediaSrc(m)"
            controls
            playsinline
            preload="metadata"
            class="viewer-media"
          />
          <iframe
            v-else
            :src="mediaSrc(m)"
            class="viewer-web"
            allowfullscreen
          />
        </div>
      </div>
      <template v-if="viewerMedia.length > 1">
        <q-btn
          round
          dense
          flat
          icon="chevron_left"
          color="white"
          class="viewer-arrow viewer-arrow-left"
          aria-label="上一张"
          @click="goToMedia(viewerIndex - 1)"
        />
        <q-btn
          round
          dense
          flat
          icon="chevron_right"
          color="white"
          class="viewer-arrow viewer-arrow-right"
          aria-label="下一张"
          @click="goToMedia(viewerIndex + 1)"
        />
        <div class="viewer-dots">
          <span
            v-for="(m, i) in viewerMedia"
            :key="mediaKey(m)"
            class="viewer-dot"
            :class="{ active: i === viewerIndex }"
            @click="goToMedia(i)"
          />
        </div>
      </template>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { isNative } from "@/utils/printer";
import { goodsMediaOf, mediaKey, mediaSrc } from "./goodsUtils";
import type { GoodsItem, GoodsMedia } from "./goodsTypes";

const viewerOpen = ref(false);
const viewerIndex = ref(0);
const viewerMedia = ref<GoodsMedia[]>([]);
const viewerScroller = ref<HTMLElement | null>(null);

// 原生 App 内的返回键由 Quasar 统一拦截（q-dialog 会注册历史记录），
// 浏览器/网页版没有该拦截，用 history 状态实现同样的「返回先关预览」
const nativeApp = isNative();

// 打开指定商品的全部媒体，定位到第一张图片
function open(g: GoodsItem) {
  const list = goodsMediaOf(g);
  if (list.length === 0) return;
  viewerMedia.value = list;
  const firstImageIdx = list.findIndex(m => m.type === "image");
  viewerIndex.value = firstImageIdx >= 0 ? firstImageIdx : 0;
  viewerOpen.value = true;
  if (!nativeApp) history.pushState({ lfddViewer: true }, "");
  // 打开后立即滚到目标项（等 DOM 渲染完）
  nextTick(() => {
    const el = viewerScroller.value;
    if (el) el.scrollLeft = viewerIndex.value * el.clientWidth;
  });
}

function closeViewer() {
  viewerOpen.value = false;
  pauseViewerVideos();
}

// 弹窗被关闭（含 App 返回键、Esc）时暂停视频，避免后台继续出声
watch(viewerOpen, v => {
  if (!v) pauseViewerVideos();
});

// 关闭按钮 / Esc：网页版有自身历史记录时先回退，由 popstate 统一关闭
function requestCloseViewer() {
  if (!nativeApp && history.state?.lfddViewer) history.back();
  else closeViewer();
}

// 返回键/侧滑返回：只关闭预览，不发其他导航
function onViewerPopState() {
  if (!viewerOpen.value) return;
  closeViewer();
}

// 离开当前项时暂停视频，避免后台继续出声
function pauseViewerVideos() {
  viewerScroller.value?.querySelectorAll("video").forEach(v => v.pause());
}

// 滚动结束按位置换算当前索引（用于圆点高亮）
function onViewerScroll() {
  const el = viewerScroller.value;
  if (!el || el.clientWidth === 0) return;
  const idx = Math.round(el.scrollLeft / el.clientWidth);
  if (idx !== viewerIndex.value) viewerIndex.value = idx;
}

// 箭头/圆点切换：平滑滚动到指定项
function goToMedia(i: number) {
  const n = viewerMedia.value.length;
  if (n === 0) return;
  const idx = Math.min(Math.max(i, 0), n - 1);
  viewerIndex.value = idx;
  const el = viewerScroller.value;
  if (el) el.scrollTo({ left: idx * el.clientWidth, behavior: "smooth" });
}

// 切到别的图片/视频时，暂停原来正在播放的视频
watch(viewerIndex, () => pauseViewerVideos());

// 桌面鼠标拖拽滑动（触屏走浏览器原生横向滚动，无需额外处理）
let mouseDrag = false;
let mouseStartX = 0;
let mouseStartLeft = 0;

function onViewerPointerDown(e: PointerEvent) {
  if (e.pointerType !== "mouse") return;
  if ((e.target as HTMLElement).closest("video")) return; // 不抢视频控件
  const el = viewerScroller.value;
  if (!el || viewerMedia.value.length < 2) return;
  mouseDrag = true;
  mouseStartX = e.clientX;
  mouseStartLeft = el.scrollLeft;
  el.style.scrollSnapType = "none"; // 拖动时关闭吸附，避免吸附抖动
}

function onViewerPointerMove(e: PointerEvent) {
  if (!mouseDrag) return;
  const el = viewerScroller.value;
  if (!el) return;
  el.scrollLeft = mouseStartLeft - (e.clientX - mouseStartX);
}

function onViewerPointerUp() {
  if (!mouseDrag) return;
  mouseDrag = false;
  const el = viewerScroller.value;
  if (!el) return;
  el.style.scrollSnapType = "";
  goToMedia(Math.round(el.scrollLeft / el.clientWidth));
}

// 键盘：Esc 关闭，左右方向键切换
function onViewerKey(e: KeyboardEvent) {
  if (!viewerOpen.value) return;
  if (e.key === "Escape") {
    requestCloseViewer();
  } else if (e.key === "ArrowLeft") {
    goToMedia(viewerIndex.value - 1);
  } else if (e.key === "ArrowRight") {
    goToMedia(viewerIndex.value + 1);
  }
}

onMounted(() => {
  window.addEventListener("keydown", onViewerKey);
  window.addEventListener("popstate", onViewerPopState);
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onViewerKey);
  window.removeEventListener("popstate", onViewerPopState);
});

defineExpose({ open });
</script>

<style scoped lang="scss">
/* 全屏图片/视频查看器 */
.viewer-wrap {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: #000;
  overflow: hidden;
}

.viewer-close {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 3;
}

/* 原生横向滚动 + 吸附：触屏可直接左右滑，鼠标拖动见脚本 */
.viewer-scroller {
  display: flex;
  width: 100%;
  height: 100%;
  overflow-x: auto;
  overflow-y: hidden;
  overscroll-behavior-x: contain;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
  cursor: grab;

  &::-webkit-scrollbar {
    display: none;
  }
}

.viewer-slide {
  flex: 0 0 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  scroll-snap-align: center;
  scroll-snap-stop: always;
}

.viewer-media {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  user-select: none;
  -webkit-user-drag: none;
}

/* 网页嵌套：铺满整个预览区域 */
.viewer-web {
  width: 100%;
  height: 100%;
  border: 0;
  background: #fff;
}

.viewer-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 2;
  background: rgba(0, 0, 0, 0.35);
}

.viewer-arrow-left {
  left: 8px;
}

.viewer-arrow-right {
  right: 8px;
}

.viewer-dots {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 16px;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.viewer-dot {
  width: 6px;
  height: 6px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.4);
  cursor: pointer;
  transition:
    width 0.2s,
    background 0.2s;

  &.active {
    width: 16px;
    background: #fff;
  }
}
</style>
