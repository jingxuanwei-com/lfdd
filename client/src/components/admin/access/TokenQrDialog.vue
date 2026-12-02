<template>
  <q-dialog v-model="show">
    <q-card style="width: 360px; max-width: 95vw">
      <q-card-section class="text-h6">扫码访问</q-card-section>
      <q-card-section class="column items-center q-gutter-sm q-pt-none">
        <q-img
          :src="image"
          ratio="1"
          style="width: 280px; max-width: 100%"
          fit="contain"
        />
        <div class="text-caption text-grey-7" style="word-break: break-all">
          {{ url }}
        </div>
        <q-btn color="primary" label="保存图片" unelevated @click="saveImage" />
      </q-card-section>
      <q-card-actions align="right">
        <q-btn flat label="关闭" v-close-popup />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useQuasar } from "quasar";
import { renderSVG } from "uqr";
import { isNative } from "@/utils/printer";
import { describeError } from "../adminShared";
import { useAccessTokens } from "./useAccessTokens";

const $q = useQuasar();
const store = useAccessTokens();

const show = ref(false);
const url = ref("");
const image = ref("");

// 生成访问链接二维码（纯前端渲染为 SVG，不依赖第三方服务与异步库）
function open(token: string) {
  url.value = store.accessUrl(token);
  const svg = renderSVG(url.value, { ecc: "M", border: 2, pixelSize: 8 });
  image.value = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  show.value = true;
}

// 保存二维码为 PNG 图片（转成位图后触发浏览器下载）
async function saveImage() {
  try {
    const dataUrl = await qrPngDataUrl();
    if (isNative()) {
      await saveImageInApp(dataUrl);
      return;
    }
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = "访问二维码.png";
    a.click();
    $q.notify({ message: "已保存图片", color: "positive" });
  } catch (e) {
    $q.notify({ message: describeError(e), color: "negative" });
  }
}

// 把二维码渲染成 640×640 的 PNG dataURL
async function qrPngDataUrl(): Promise<string> {
  const img = new Image();
  img.src = image.value;
  await img.decode();

  const size = 640;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("当前浏览器不支持画布");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, 0, 0, size, size);
  return canvas.toDataURL("image/png");
}

// App 内保存：WebView 不支持 a[download]，先写入缓存再调系统面板保存/发送
async function saveImageInApp(dataUrl: string) {
  const cap = (
    window as unknown as {
      Capacitor?: { Plugins?: Record<string, any> };
    }
  ).Capacitor;
  const Filesystem = cap?.Plugins?.Filesystem;
  const Share = cap?.Plugins?.Share;
  if (!Filesystem || !Share) {
    throw new Error("当前 App 版本不支持保存图片，请更新 App");
  }

  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const file = await Filesystem.writeFile({
    path: `访问二维码-${Date.now()}.png`,
    data: base64,
    directory: "CACHE"
  });
  await Share.share({
    title: "访问二维码",
    url: file.uri,
    dialogTitle: "保存二维码"
  });
  $q.notify({ message: "请在系统面板中选择保存位置", color: "positive" });
}

defineExpose({ open });
</script>
