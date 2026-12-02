// 订单页共享状态：分页列表、搜索、结束 / 备注 / 删除 / 作废 / 复制到购物车。
import {
  computed,
  inject,
  onMounted,
  provide,
  ref,
  type InjectionKey
} from "vue";
import { useQuasar } from "quasar";
import { useRouter } from "vue-router";
import { copyOrderToCart, fmtPrice } from "@/utils/cart";
import { isGuestMode } from "@/utils/guest";

export interface OrderItem {
  goods_id: string;
  name: string;
  price: number; // 单价，分（未修改的待结束为商品当前价；修改/结束后为锁定价）
  edited: number; // 是否改过价（修改标记）
  orig_price: number; // 原价，分（未结束=商品现价；已结束=结束时商品价）
  spec: string;
  qty: number;
  image: string;
}

export interface Order {
  id: string;
  order_no: string;
  total: number; // 合计，分（待结束时为 0）
  paid: number; // 实付，分；0 表示与合计相同
  count: number;
  status: number; // 0 待结束、1 已结束
  remark: string; // 订单备注（结束后锁定）
  created_at: string;
  items: OrderItem[];
}

const PAGE_SIZE = 30;

function createOrders() {
  const $q = useQuasar();
  const router = useRouter();

  // 游客（未登录）：不显示/不使用结束、打印、修改、作废，也看不到已结束的订单
  const isGuest = isGuestMode();

  // 管理员（role=2）才能用服务端搜索（按单号 / 日期）
  const isAdmin = ref(false);
  const searchKeyword = ref("");
  const searchDate = ref("");
  const searchActive = computed(
    () =>
      isAdmin.value &&
      ((searchKeyword.value || "").trim() !== "" || searchDate.value !== "")
  );

  const statusTab = ref("0"); // "0" 未结束、"1" 已结束
  const orders = ref<Order[]>([]);
  const total = ref(0);
  const page = ref(1);
  const loading = ref(false);
  const loadingMore = ref(false);
  const errorMsg = ref("");
  const hasMore = computed(() => orders.value.length < total.value);

  const finishingId = ref<string | null>(null); // 结束中的订单
  const remarkingId = ref<string | null>(null); // 保存备注中的订单
  const deletingId = ref<string | null>(null); // 删除中的订单
  const voidingId = ref<string | null>(null); // 作废中的订单
  const printingId = ref<string | null>(null); // 打印中的订单

  const showCost = ref(false);
  const goodsCost = ref<Record<string, number>>({});
  let costLoaded = false;

  function describeErrorLocal(e: unknown) {
    return e instanceof Error ? e.message : String(e);
  }

  // 判断是否管理员：搜索入口仅对其展示，后端搜索接口另有 RoleGuard 校验
  async function loadMe() {
    if (isGuest) return;
    try {
      const res = await fetch("/api/user/me");
      if (!res.ok) return;
      const data = await res.json().catch(() => ({}));
      isAdmin.value = Number(data?.role) === 2;
      if (isAdmin.value) void loadGoodsCost();
    } catch {
      isAdmin.value = false;
    }
  }

  // 拉一次全部商品，取 goods_id → 进价（分）；接口只对管理员返回 cost
  async function loadGoodsCost() {
    if (costLoaded || !isAdmin.value) return;
    try {
      const res = await fetch("/api/goods/all");
      if (!res.ok) return;
      const data = await res.json().catch(() => ({}));
      const map: Record<string, number> = {};
      for (const g of Array.isArray(data.list) ? data.list : []) {
        map[String(g.id)] = Number(g.cost) || 0;
      }
      goodsCost.value = map;
      costLoaded = true;
    } catch {
      // 静默失败：取不到就不显示进价
    }
  }

  function toggleCost() {
    showCost.value = !showCost.value;
    if (showCost.value) void loadGoodsCost();
  }

  // 切页签：重新拉对应状态的第一页
  function onTabChange() {
    void loadOrders(true);
  }

  // 清空单个搜索条件（Quasar clearable 会把 v-model 置为 null，需显式复位后重查）
  function onKeywordClear() {
    searchKeyword.value = "";
    void loadOrders(true);
  }
  function onDateClear() {
    searchDate.value = "";
    void loadOrders(true);
  }

  // 订单分页（reset=true 重新第一页，false 加载更多）
  async function loadOrders(reset: boolean) {
    if (reset) {
      page.value = 1;
      errorMsg.value = "";
      loading.value = true;
    } else {
      loadingMore.value = true;
    }
    try {
      // 游客只看未结束的订单（后端也会强制）
      const status = isGuest ? "0" : statusTab.value;
      const params = new URLSearchParams({
        page: String(page.value),
        page_size: String(PAGE_SIZE),
        status
      });
      // 管理员：附带搜索条件走服务端搜索接口；其他用户仍走分页接口
      let url = "/api/order/page";
      if (isAdmin.value) {
        url = "/api/order/search";
        const kw = (searchKeyword.value || "").trim();
        if (kw) params.set("keyword", kw);
        if (searchDate.value) params.set("date", searchDate.value);
      }
      const res = await fetch(`${url}?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || `请求失败（${res.status}）`);

      const list: Order[] = Array.isArray(data.list) ? data.list : [];
      orders.value = reset ? list : [...orders.value, ...list];
      total.value = typeof data.total === "number" ? data.total : 0;
      if (list.length > 0) page.value += 1;
    } catch (e) {
      if (reset) {
        orders.value = [];
        total.value = 0;
      }
      errorMsg.value = `加载失败：${describeErrorLocal(e)}，请确认后端服务已启动`;
    } finally {
      loading.value = false;
      loadingMore.value = false;
    }
  }

  // 结束：按当前价锁定本单价格，成功后刷新列表（锁价结果从后端重取）
  // paid 不传 = 不修改实付；传入按实付金额记录
  async function finishOrder(o: Order, paid?: number): Promise<boolean> {
    if (finishingId.value) return false;
    finishingId.value = o.id;
    try {
      const body = paid === undefined ? { id: o.id } : { id: o.id, paid };
      const res = await fetch("/api/order/finish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || `结束失败（${res.status}）`);
      const paidFen =
        typeof data.paid === "number" && data.paid > 0 ? data.paid : data.total;
      $q.notify({
        message:
          paidFen === data.total
            ? `结束成功，合计 =${fmtPrice(data.total)}`
            : `结束成功，合计 =${fmtPrice(data.total)}，实付 =${fmtPrice(paidFen)}`,
        color: "positive"
      });
      await loadOrders(true);
      return true;
    } catch (e) {
      $q.notify({ message: describeErrorLocal(e), color: "negative" });
      return false;
    } finally {
      finishingId.value = null;
    }
  }

  // 备注：弹窗输入，留空即清空；仅未结束可改（结束后后端也会拒绝）
  function promptRemark(o: Order) {
    $q.dialog({
      title: "订单备注",
      message: `订单 ${o.order_no}（留空即清空备注，最多 100 字）`,
      prompt: {
        model: o.remark || "",
        type: "text"
      },
      cancel: true,
      persistent: true
    }).onOk((val: unknown) => {
      const text = typeof val === "string" ? val : "";
      void saveRemark(o, text.trim());
    });
  }

  async function saveRemark(o: Order, remark: string) {
    if (remarkingId.value) return;
    remarkingId.value = o.id;
    try {
      const res = await fetch("/api/order/remark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: o.id, remark })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(data.message || `备注保存失败（${res.status}）`);
      // 后端已去掉首尾空白，以返回值为准
      o.remark = typeof data.remark === "string" ? data.remark : remark;
      $q.notify({ message: "备注已保存", color: "positive" });
    } catch (e) {
      $q.notify({ message: describeErrorLocal(e), color: "negative" });
    } finally {
      remarkingId.value = null;
    }
  }

  // 删除已结束订单：二次确认防手误
  function confirmDelete(o: Order) {
    $q.dialog({
      title: "删除订单",
      message: `确定删除订单 ${o.order_no} 吗？删除后不可恢复`,
      cancel: true,
      persistent: true
    }).onOk(() => {
      void deleteOrder(o);
    });
  }

  async function deleteOrder(o: Order) {
    if (deletingId.value) return;
    deletingId.value = o.id;
    try {
      const res = await fetch("/api/order/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: o.id })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || `删除失败（${res.status}）`);
      $q.notify({ message: "已删除", color: "positive" });
      await loadOrders(true);
    } catch (e) {
      $q.notify({ message: describeErrorLocal(e), color: "negative" });
    } finally {
      deletingId.value = null;
    }
  }

  // 作废：作废未结束订单（回补库存并删除），二次确认防手误
  function confirmVoid(o: Order) {
    $q.dialog({
      title: "作废",
      message: `确定作废订单 ${o.order_no} 吗？库存会退回，订单删除且不可恢复`,
      cancel: true,
      persistent: true
    }).onOk(() => {
      void voidOrder(o);
    });
  }

  async function voidOrder(o: Order) {
    if (voidingId.value) return;
    voidingId.value = o.id;
    try {
      const res = await fetch("/api/order/void", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: o.id })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || `作废失败（${res.status}）`);
      $q.notify({ message: "已作废，库存已退回", color: "positive" });
      await loadOrders(true);
    } catch (e) {
      $q.notify({ message: describeErrorLocal(e), color: "negative" });
    } finally {
      voidingId.value = null;
    }
  }

  // 商品 ID → 分类 ID 映射（现有商品接口反推，供复制后侧边栏角标统计）。
  // 分页拉全量（每页 100，上限 20 页），已下架/已删商品查不到则不计角标。
  async function fetchMenuMap(): Promise<Record<string, string>> {
    const map: Record<string, string> = {};
    try {
      let got = 0;
      let totalCount = Infinity;
      for (let p = 1; p <= 20 && got < totalCount; p++) {
        const res = await fetch(
          `/api/goods/page?menu_id=0&page=${p}&page_size=100`
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) break;
        const list: { id: string; menu_id: string }[] = Array.isArray(data.list)
          ? data.list
          : [];
        for (const g of list) map[g.id] = g.menu_id;
        got += list.length;
        totalCount = typeof data.total === "number" ? data.total : got;
        if (list.length === 0) break;
      }
    } catch {
      // 拿不到映射就只影响角标，不阻断复制
    }
    return map;
  }

  // 复制订单明细进购物车，去购物车改完重新提交订单
  async function copyToCart(o: Order) {
    const menuMap = await fetchMenuMap();
    copyOrderToCart(
      o.items.map(it => ({
        goods_id: it.goods_id,
        menu_id: menuMap[it.goods_id] ?? "",
        name: it.name,
        price: it.price,
        spec: it.spec,
        image: it.image,
        qty: it.qty
      }))
    );
    $q.notify({ message: `已复制 ${o.count} 件到购物车`, color: "positive" });
    void router.push("/cart");
  }

  onMounted(async () => {
    await loadMe();
    void loadOrders(true);
  });

  return {
    isGuest,
    isAdmin,
    searchKeyword,
    searchDate,
    searchActive,
    statusTab,
    orders,
    total,
    loading,
    loadingMore,
    errorMsg,
    hasMore,
    finishingId,
    remarkingId,
    deletingId,
    voidingId,
    printingId,
    showCost,
    goodsCost,
    toggleCost,
    onTabChange,
    onKeywordClear,
    onDateClear,
    loadOrders,
    finishOrder,
    promptRemark,
    confirmDelete,
    confirmVoid,
    copyToCart
  };
}

export type OrdersStore = ReturnType<typeof createOrders>;

const ordersKey: InjectionKey<OrdersStore> = Symbol("order-page");

export function provideOrders(): OrdersStore {
  const store = createOrders();
  provide(ordersKey, store);
  return store;
}

export function useOrders(): OrdersStore {
  const store = inject(ordersKey);
  if (!store) throw new Error("useOrders 需在 order 页面内使用");
  return store;
}
