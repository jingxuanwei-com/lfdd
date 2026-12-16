// 智能改价页面状态：拍照压缩 → 后端识图（售价/批发价/规格可选）→ 逐条编辑保存
import { computed, inject, provide, ref, type InjectionKey } from "vue";
import { useQuasar } from "quasar";
import { api, describeError } from "@/components/admin/adminShared";
import { getToken } from "@/utils/guest";
import { fileToJpegDataUrl } from "@/utils/imageCompress";
import { postJsonWithProgress, type UploadProgress } from "@/utils/xhrUpload";

// 可识别的字段：售价 / 批发价 / 规格
export type ScanField = "price" | "cost" | "spec";

export type ScanFields = Record<ScanField, boolean>;

export interface PriceItem {
  id: string;
  photo_name: string; // 照片里识别到的名称
  goods_name: string; // 匹配到的商品名
  current_price: number; // 当前售价（分）
  price?: number | null; // 识别到的售价（分），没识别为 null
  current_cost: number; // 当前批发价（分）
  cost?: number | null;
  current_spec: string;
  spec?: string | null;
  saving: boolean; // 正在保存
}

export interface UnmatchedItem {
  key: string; // 前端列表 key
  name: string; // 照片里识别到的名称
  price?: number | null;
  cost?: number | null;
  spec?: string | null;
}

// 该商品在已开启字段里有哪些和当前值不一致
export function itemDiffs(item: PriceItem, fields: ScanFields): ScanField[] {
  const out: ScanField[] = [];
  if (fields.price && item.price != null && item.price !== item.current_price) {
    out.push("price");
  }
  if (fields.cost && item.cost != null && item.cost !== item.current_cost) {
    out.push("cost");
  }
  if (fields.spec && item.spec != null && item.spec !== item.current_spec) {
    out.push("spec");
  }
  return out;
}

interface ScanDialogs {
  openCreate: (name: string, priceCents?: number) => void;
  // 打开与「商品管理 → 编辑商品」完全一致的完整编辑弹窗
  openAdvanced: (goodsId: string) => void;
}

const scanMaxDim = 1600;
const scanTargetBytes = 800 * 1024;

function createPriceScan() {
  const $q = useQuasar();

  const scanning = ref(false);
  // 照片上传进度（上传完后仍在等 AI 识别，percent=100）
  const uploadProgress = ref<UploadProgress | null>(null);
  const errorMsg = ref("");
  const scanned = ref(false);
  const items = ref<PriceItem[]>([]);
  const unmatched = ref<UnmatchedItem[]>([]);
  const attachTarget = ref<UnmatchedItem | null>(null);
  const dialogs = ref<ScanDialogs | null>(null);
  // 正在编辑的商品（null = 编辑弹窗关闭）
  const editing = ref<PriceItem | null>(null);
  // 正在「新建商品」的未匹配项 key（商品保存后从列表移除）
  const creatingKey = ref("");

  // 识别字段开关：默认只识别售价，可另开批发价、规格
  const fields = ref<ScanFields>({ price: true, cost: false, spec: false });

  const pendingCount = computed(
    () => items.value.filter(i => itemDiffs(i, fields.value).length > 0).length
  );
  const sameCount = computed(
    () => items.value.filter(i => itemDiffs(i, fields.value).length === 0).length
  );

  function registerDialogs(d: ScanDialogs) {
    dialogs.value = d;
  }

  function enabledFields(): ScanField[] {
    return (Object.keys(fields.value) as ScanField[]).filter(
      k => fields.value[k]
    );
  }

  // 唤起拍照/相册，选到文件后走识别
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
    const want = enabledFields();
    if (want.length === 0) {
      $q.notify({ message: "请至少开启一个识别字段", color: "orange" });
      return;
    }
    scanning.value = true;
    errorMsg.value = "";
    uploadProgress.value = { percent: 0, speed: 0, loaded: 0, total: 0 };
    try {
      const image = await fileToJpegDataUrl(file, {
        maxDim: scanMaxDim,
        targetBytes: scanTargetBytes
      });
      const d = await postJsonWithProgress(
        "/api/goods/price-scan",
        { image, fields: want },
        {
          // 必须带登录身份：否则会被访问限制拦截成伪装 404
          token: getToken(),
          onProgress: p => {
            uploadProgress.value = p;
          }
        }
      );
      items.value = (Array.isArray(d.items) ? d.items : []).map(
        (x: Omit<PriceItem, "saving">) => ({ ...x, saving: false })
      );
      unmatched.value = (Array.isArray(d.unmatched) ? d.unmatched : []).map(
        (x: Omit<UnmatchedItem, "key">, i: number) => ({
          ...x,
          key: `u${Date.now()}-${i}`
        })
      );
      scanned.value = true;
      if (items.value.length === 0 && unmatched.value.length === 0) {
        $q.notify({ message: "照片里没有识别到商品", color: "orange" });
      }
    } catch (e) {
      errorMsg.value = describeError(e);
      $q.notify({ message: errorMsg.value, color: "negative" });
    } finally {
      scanning.value = false;
      uploadProgress.value = null;
    }
  }

  // ================= 逐条编辑 =================
  function openEdit(item: PriceItem) {
    editing.value = item;
  }

  function closeEdit() {
    editing.value = null;
  }

  // 保存编辑：只提交本次开启且有值的字段，成功后把当前值更新为提交值（可继续编辑）
  async function saveEdit(values: {
    price?: number;
    cost?: number;
    spec?: string;
  }) {
    const item = editing.value;
    if (!item || item.saving) return;
    const body: Record<string, unknown> = { id: item.id };
    if (values.price != null) body.price = values.price;
    if (values.cost != null) body.cost = values.cost;
    if (values.spec != null) body.spec = values.spec;
    if (Object.keys(body).length === 1) {
      $q.notify({ message: "没有需要保存的修改", color: "grey-7" });
      return;
    }

    item.saving = true;
    try {
      await api("/api/goods/patch", { method: "POST", body });
      // 保存成功后：识别值即为当前值，行内显示「已一致」，仍可再次编辑
      if (values.price != null) {
        item.current_price = values.price;
        item.price = values.price;
      }
      if (values.cost != null) {
        item.current_cost = values.cost;
        item.cost = values.cost;
      }
      if (values.spec != null) {
        item.current_spec = values.spec;
        item.spec = values.spec;
      }
      editing.value = null;
      $q.notify({ message: `「${item.goods_name}」已保存`, color: "positive" });
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
    } finally {
      item.saving = false;
    }
  }

  // 高级编辑：关闭快速编辑弹窗，打开与「商品管理 → 编辑商品」一致的完整界面
  function openAdvanced(item: PriceItem) {
    closeEdit();
    dialogs.value?.openAdvanced(item.id);
  }

  // 完整界面保存后：按最新商品数据刷新这一行（识别值同步为当前值，显示「已一致」）
  async function syncItem(goodsId: string) {
    try {
      const d = await api("/api/goods/all");
      const list = Array.isArray(d.list) ? d.list : [];
      const g = list.find((x: { id: string }) => String(x.id) === goodsId);
      const item = items.value.find(i => i.id === goodsId);
      if (!g || !item) return;
      item.goods_name = g.name;
      item.current_price = Number(g.price) || 0;
      item.current_cost = Number(g.cost) || 0;
      item.current_spec = String(g.spec ?? "");
      item.price = item.current_price;
      item.cost = item.current_cost;
      item.spec = item.current_spec;
    } catch {
      // 静默失败：行内数据会在下次识别时刷新
    }
  }

  // ================= 未匹配项：新建商品 / 附加到已有商品 =================
  function askAttach(item: UnmatchedItem) {
    attachTarget.value = item;
  }

  function closeAttach() {
    attachTarget.value = null;
  }

  async function attachToGoods(goods: { id: string; name: string }) {
    const target = attachTarget.value;
    if (!target) return;
    const body: Record<string, unknown> = { id: goods.id };
    if (target.price != null) body.price = target.price;
    if (target.cost != null) body.cost = target.cost;
    if (target.spec != null) body.spec = target.spec;
    if (Object.keys(body).length === 1) {
      $q.notify({ message: "这一项没有可写入的字段", color: "orange" });
      return;
    }
    try {
      await api("/api/goods/patch", { method: "POST", body });
      unmatched.value = unmatched.value.filter(u => u !== target);
      attachTarget.value = null;
      $q.notify({
        message: `已把「${target.name}」的数据附加到「${goods.name}」`,
        color: "positive"
      });
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
    }
  }

  // 未匹配：新建商品（名称与识别到的售价预填）
  function createFromUnmatched(item: UnmatchedItem) {
    creatingKey.value = item.key;
    dialogs.value?.openCreate(item.name, item.price ?? undefined);
  }

  // 商品新建成功后：移除对应的未匹配项
  function onGoodsCreated() {
    if (!creatingKey.value) return;
    unmatched.value = unmatched.value.filter(u => u.key !== creatingKey.value);
    creatingKey.value = "";
  }

  return {
    scanning,
    uploadProgress,
    errorMsg,
    scanned,
    items,
    unmatched,
    attachTarget,
    editing,
    fields,
    pendingCount,
    sameCount,
    pickImage,
    openEdit,
    closeEdit,
    saveEdit,
    openAdvanced,
    syncItem,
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
