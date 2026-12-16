// 商品媒体上传：选择文件 / 拍照 / 第三方链接，统一追加到媒体数组。
import { ref, type Ref } from "vue";
import { useQuasar } from "quasar";
import { getToken, markLoggedOut, setAuthToken } from "@/utils/guest";
import { uploadFormWithProgress, type UploadProgress } from "@/utils/xhrUpload";
import { describeError } from "../adminShared";
import type { GoodsMedia } from "./goodsAdminTypes";

// 客户端图片压缩：等比缩到最长边 ≤1600，优先 WebP、不支持时回退 JPEG，
// 压缩到几百 KB 再上传，避免手机流量下原图（几 MB~20MB）上传过慢。
// 视频不压缩，原样上传（后端也原样保存）。
const mediaMaxDim = 1600;
const mediaTargetBytes = 600 * 1024;

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number
): Promise<Blob | null> {
  return new Promise(resolve => canvas.toBlob(resolve, type, quality));
}

function isVideoFile(f: File): boolean {
  return f.type.startsWith("video/") || /\.(mp4|m4v|mov|webm)$/i.test(f.name);
}

// 压缩图片；解析/编码失败（如 HEIC 等浏览器不解码的格式）抛错，由调用方回退原文件
async function compressImageFile(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(
      1,
      mediaMaxDim / Math.max(bitmap.width, bitmap.height)
    );
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("无法创建画布");
    ctx.drawImage(bitmap, 0, 0, w, h);

    // WebP 优先（体积小且保留透明）；不支持时 toBlob 会回退成 PNG，改走 JPEG
    const webp = await canvasToBlob(canvas, "image/webp", 0.82);
    if (webp && webp.type === "image/webp") {
      if (webp.size <= mediaTargetBytes) return webp;
      for (const q of [0.7, 0.6, 0.5]) {
        const b = await canvasToBlob(canvas, "image/webp", q);
        if (b && b.size <= mediaTargetBytes) return b;
      }
      return webp;
    }
    for (const q of [0.82, 0.7, 0.6, 0.5]) {
      const b = await canvasToBlob(canvas, "image/jpeg", q);
      if (b && b.size <= mediaTargetBytes) return b;
    }
    return (await canvasToBlob(canvas, "image/jpeg", 0.5)) ?? file;
  } finally {
    bitmap.close();
  }
}

export function useGoodsMedia(media: Ref<GoodsMedia[]>) {
  const $q = useQuasar();
  const uploading = ref(false);
  // 当前文件的上传进度（百分比 + 速度），没有上传时为 null
  const progress = ref<UploadProgress | null>(null);
  // 批量上传进度：第几张 / 共几张
  const fileIndex = ref(0);
  const fileTotal = ref(0);

  // 批量上传：图片先客户端压缩，视频原样；逐张传到后端，按返回哈希追加进媒体列表
  async function upload(files: unknown) {
    const targets = (
      Array.isArray(files) ? files : files ? [files] : []
    ).filter((f): f is File => f instanceof File);
    if (targets.length === 0) return;
    uploading.value = true;
    fileTotal.value = targets.length;
    try {
      for (const [i, f] of targets.entries()) {
        fileIndex.value = i + 1;
        progress.value = { percent: 0, speed: 0, loaded: 0, total: 0 };
        // 图片先压缩到几百 KB；压缩失败（HEIC 等）退回原文件，交给后端报错
        let blob: Blob = f;
        if (!isVideoFile(f)) {
          try {
            blob = await compressImageFile(f);
          } catch {
            blob = f;
          }
        }
        const fd = new FormData();
        fd.append("file", blob, f.name);
        const data = await uploadFormWithProgress("/api/goods/upload", fd, {
          token: getToken(),
          onProgress: p => {
            progress.value = p;
          }
        }).catch(e => {
          if ((e as Error & { status?: number }).status === 401) {
            setAuthToken("");
            markLoggedOut();
            throw new Error("登录已过期，请重新登录");
          }
          throw e;
        });
        media.value.push({
          hash: typeof data.hash === "string" ? data.hash : "",
          type: isVideoFile(f) ? "video" : "image"
        });
      }
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
    } finally {
      uploading.value = false;
      progress.value = null;
      fileIndex.value = 0;
      fileTotal.value = 0;
    }
  }

  // 上传按钮：唤起文件选择（图片/视频多选），选完按流程压缩上传
  function openPicker() {
    if (uploading.value) return;
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*,video/*";
    input.multiple = true;
    input.style.display = "none";
    input.addEventListener("change", () => {
      const files = input.files ? Array.from(input.files) : [];
      input.remove();
      if (files.length) void upload(files);
    });
    document.body.appendChild(input);
    input.click();
  }

  // 拍照：唤起系统相机，拍完直接按上传流程压缩入库（无相机的桌面端退化为选择文件）
  function capture() {
    if (uploading.value) return;
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.setAttribute("capture", "environment");
    input.style.display = "none";
    input.addEventListener("change", () => {
      const f = input.files?.[0];
      input.remove();
      if (f) void upload([f]);
    });
    document.body.appendChild(input);
    input.click();
  }

  // 第三方链接：只存链接，不下载；按扩展名判断图片/视频，其余按网页嵌入
  function addUrl(u: string) {
    if (!/^https?:\/\//i.test(u)) {
      $q.notify({
        message: "请输入 http/https 开头的完整链接",
        color: "negative"
      });
      return;
    }
    const path = u.split(/[?#]/)[0]!.toLowerCase();
    const type: GoodsMedia["type"] = /\.(mp4|m4v|mov|webm)$/.test(path)
      ? "video"
      : /\.(jpe?g|png|gif|webp|avif|bmp)$/.test(path)
        ? "image"
        : "web";
    media.value.push({ url: u, type });
  }

  return { uploading, progress, fileIndex, fileTotal, openPicker, capture, addUrl };
}
