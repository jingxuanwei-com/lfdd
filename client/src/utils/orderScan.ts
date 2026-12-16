// 拍照录单：手写货单照片 → 后端视觉模型识别商品与数量 → 直接加入购物车
import { ref } from "vue";
import { changeQty } from "./cart";
import { getToken } from "./guest";
import { fileToJpegDataUrl } from "./imageCompress";
import { postJsonWithProgress, type UploadProgress } from "./xhrUpload";
import type { AiMatchedGoods } from "./aiOrder";

export const orderScanLoading = ref(false);
// 货单照片上传进度（上传完后仍在等 AI 识别，percent=100）
export const orderScanProgress = ref<UploadProgress | null>(null);

// 唤起相机拍照（桌面端无相机时退化为选择文件），返回选中的文件
export function pickOrderPhoto(): Promise<File | null> {
  return new Promise(resolve => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.setAttribute("capture", "environment");
    input.style.display = "none";
    const done = (file: File | null) => {
      input.remove();
      resolve(file);
    };
    input.addEventListener("change", () => {
      done(input.files?.[0] ?? null);
    });
    input.addEventListener("cancel", () => done(null));
    document.body.appendChild(input);
    input.click();
  });
}

// 识别并加入购物车；返回加入的商品种类数（没识别到时为 0）
export async function scanOrderImage(file: File): Promise<number> {
  if (orderScanLoading.value) return 0;
  orderScanLoading.value = true;
  orderScanProgress.value = { percent: 0, speed: 0, loaded: 0, total: 0 };
  try {
    const image = await fileToJpegDataUrl(file);
    const data = await postJsonWithProgress(
      "/api/goods/order-scan",
      { image },
      {
        // 必须带身份（登录/游客令牌）：否则会被访问限制拦截成伪装 404
        token: getToken(),
        onProgress: p => {
          orderScanProgress.value = p;
        }
      }
    );

    const list: (AiMatchedGoods & { qty: number })[] = Array.isArray(data.list)
      ? (data.list as (AiMatchedGoods & { qty: number })[])
      : [];
    // 按返回的数量逐个加入（changeQty 内部会按库存封顶）
    for (const item of list) {
      const { qty, ...goods } = item;
      for (let n = 0; n < qty; n++) {
        changeQty(goods, 1);
      }
    }
    return list.length;
  } finally {
    orderScanLoading.value = false;
    orderScanProgress.value = null;
  }
}
