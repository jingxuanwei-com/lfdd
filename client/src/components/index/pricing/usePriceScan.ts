// 智能改价页面状态：拍照压缩 → 后端识图对比 → 逐条确认改价 / 未匹配项新增或附加
import { computed, inject, provide, ref, type InjectionKey } from "vue";
import { useQuasar } from "quasar";
import { api, describeError } from "@/components/admin/adminShared";

export interface PriceItem {
  id: string;
  photo_name: string; // 照片里识别到的名称
  goods_name: string; // 匹配到的商品名
  current_price: number; // 当前售价（分）
  price: number; // 识别到的新价（分）
  saving: boolean; // 正在提交改价
  done: boolean; // 已改价
}

export interface UnmatchedItem {
  key: string; // 前端列表 key
  name: string; // 照片里识别到的名称
  price: number; // 识别到的价格（分）
}

interface ScanDialogs {
  openCreate: (name: string, priceCents: number) => void;
}

const scanMaxDim = 1600;
const scanTargetBytes = 800 * 1024;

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

function createPriceScan() {
  const $q = useQuasar();

  const scanning = ref(false);
  const errorMsg = ref("");
  const scanned = ref(false);
  const items = ref<PriceItem[]>([]);
  const unmatched = ref<UnmatchedItem[]>([]);
  const attachTarget = ref<UnmatchedItem | null>(null);
  const dialogs = ref<ScanDialogs | null>(null);
  // 正在「新建商品」的未匹配项 key（商品保存后从列表移除）
  const creatingKey = ref("");

  const pendingCount = computed(
    () => items.value.filter(i => !i.done).length
  );
  const changedCount = computed(
    () => items.value.filter(i => !i.done && i.price !== i.current_price).length
  );
  const doneCount = computed(() => items.value.filter(i => i.done).length);

  function registerDialogs(d: ScanDialogs) {
    dialogs.value = d;
  }

  // 客户端压缩：等比缩到最长边 ≤1600，JPEG 逐步降质到 ≤800KB，再转 data URL
  async function fileToDataUrl(file: File): Promise<string> {
    try {
      const bitmap = await createImageBitmap(file);
      try {
        const scale = Math.min(
          1,
          scanMaxDim / Math.max(bitmap.width, bitmap.height)
        );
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
          if (blob && blob.size <= scanTargetBytes) break;
          blob = await canvasToBlob(canvas, "image/jpeg", q);
        }
        if (!blob) throw new Error("图片压缩失败");
        return await blobToDataUrl(blob);
      } finally {
        bitmap.close();
      }
    } catch {
      // 浏览器解不了的格式（如 HEIC）：原样上传，由后端/模型判断
      return await blobToDataUrl(file);
    }
  }

  // 拍照 / 相册选图
  function pickImage(camera: boolean) {
    if (scanning.value) return;
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    if (camera) input.setAttribute("capture", "environment");
    input.style.display = "none";
    input.addEventListener("change", () => {
      const f = input.files?.[0];
      input.remove();
      if (f) void scanFile(f);
    });
    document.body.appendChild(input);
    input.click();
  }

  async function scanFile(file: File) {
    scanning.value = true;
    errorMsg.value = "";
    try {
      const image = await fileToDataUrl(file);
      const d = await api("/api/goods/price-scan", {
        method: "POST",
        body: { image }
      });
      items.value = (Array.isArray(d.items) ? d.items : []).map(
        (x: Omit<PriceItem, "saving" | "done">) => ({
          ...x,
          saving: false,
          done: false
        })
      );
      unmatched.value = (Array.isArray(d.unmatched) ? d.unmatched : []).map(
        (x: { name: string; price: number }, i: number) => ({
          key: `u${Date.now()}-${i}`,
          name: x.name,
          price: x.price
        })
      );
      scanned.value = true;
      if (items.value.length === 0 && unmatched.value.length === 0) {
        $q.notify({ message: "照片里没有识别到商品价格", color: "orange" });
      }
    } catch (e) {
      errorMsg.value = describeError(e);
      $q.notify({ message: errorMsg.value, color: "negative" });
    } finally {
      scanning.value = false;
    }
  }

  // 确认单个商品改价
  async function confirmItem(item: PriceItem) {
    if (item.saving || item.done) return;
    item.saving = true;
    try {
      await api("/api/goods/price", {
        method: "POST",
        body: { id: item.id, price: item.price }
      });
      item.done = true;
      item.current_price = item.price;
      $q.notify({ message: `「${item.goods_name}」已改价`, color: "positive" });
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
    } finally {
      item.saving = false;
    }
  }

  // 取消/忽略：不改价，仅从列表移除
  function ignoreItem(item: PriceItem) {
    items.value = items.value.filter(i => i !== item);
  }

  // 未匹配：附加到已有商品（把该商品价格改成识别到的价格）
  function askAttach(item: UnmatchedItem) {
    attachTarget.value = item;
  }

  function closeAttach() {
    attachTarget.value = null;
  }

  async function attachToGoods(goods: { id: string; name: string }) {
    const target = attachTarget.value;
    if (!target) return;
    try {
      await api("/api/goods/price", {
        method: "POST",
        body: { id: goods.id, price: target.price }
      });
      unmatched.value = unmatched.value.filter(u => u !== target);
      attachTarget.value = null;
      $q.notify({
        message: `已把「${target.name}」的价格附加到「${goods.name}」`,
        color: "positive"
      });
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
    }
  }

  // 未匹配：新建商品（名称与识别价预填）
  function createFromUnmatched(item: UnmatchedItem) {
    creatingKey.value = item.key;
    dialogs.value?.openCreate(item.name, item.price);
  }

  // 商品新建成功后：移除对应的未匹配项
  function onGoodsCreated() {
    if (!creatingKey.value) return;
    unmatched.value = unmatched.value.filter(u => u.key !== creatingKey.value);
    creatingKey.value = "";
  }

  return {
    scanning,
    errorMsg,
    scanned,
    items,
    unmatched,
    attachTarget,
    pendingCount,
    changedCount,
    doneCount,
    pickImage,
    confirmItem,
    ignoreItem,
    askAttach,
    closeAttach,
    attachToGoods,
    createFromUnmatched,
    onGoodsCreated,
    registerDialogs
  };
}

export type PriceScanStore = ReturnType<typeof createPriceScan>;

const priceScanKey: InjectionKey<PriceScanStore> = Symbol("price-scan");

export function providePriceScan(): PriceScanStore {
  const store = createPriceScan();
  provide(priceScanKey, store);
  return store;
}

export function usePriceScan(): PriceScanStore {
  const store = inject(priceScanKey);
  if (!store) throw new Error("usePriceScan 需在智能改价页内使用");
  return store;
}
