// 拍照录单：手写货单照片 → 后端视觉模型识别商品与数量 → 直接加入购物车
import { ref } from "vue";
import { changeQty } from "./cart";
import { fileToJpegDataUrl } from "./imageCompress";
import type { AiMatchedGoods } from "./aiOrder";

export const orderScanLoading = ref(false);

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
  try {
    const image = await fileToJpegDataUrl(file);
    const res = await fetch("/api/goods/order-scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || `识别失败（${res.status}）`);

    const list: (AiMatchedGoods & { qty: number })[] = Array.isArray(data.list)
      ? data.list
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
  }
}
