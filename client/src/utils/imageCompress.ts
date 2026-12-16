// 图片压缩工具：等比缩放 + JPEG 逐步降质，输出可直接发给后端的 data URL
// （拍照识图类功能共用：智能改价、拍照录单）

export interface CompressOptions {
  maxDim?: number; // 最长边像素上限
  targetBytes?: number; // 目标体积上限
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number
): Promise<Blob | null> {
  return new Promise(resolve => canvas.toBlob(resolve, type, quality));
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error("图片读取失败"));
    reader.readAsDataURL(blob);
  });
}

// 压缩图片并转 data URL；浏览器解不了的格式（如 HEIC）原样转 data URL，交由后端判断
export async function fileToJpegDataUrl(
  file: File,
  opts: CompressOptions = {}
): Promise<string> {
  const maxDim = opts.maxDim ?? 1600;
  const targetBytes = opts.targetBytes ?? 800 * 1024;

  try {
    const bitmap = await createImageBitmap(file);
    try {
      const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("无法创建画布");
      ctx.drawImage(bitmap, 0, 0, w, h);

      let blob = await canvasToBlob(canvas, "image/jpeg", 0.82);
      for (const q of [0.7, 0.6, 0.5]) {
        if (blob && blob.size <= targetBytes) break;
        blob = await canvasToBlob(canvas, "image/jpeg", q);
      }
      if (!blob) throw new Error("图片压缩失败");
      return await blobToDataUrl(blob);
    } finally {
      bitmap.close();
    }
  } catch {
    return await blobToDataUrl(file);
  }
}
