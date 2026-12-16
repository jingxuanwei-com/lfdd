// 商品页数据逻辑：分类、商品列表、本地模糊搜索、滚动位置恢复
import { computed, ref, watch } from "vue";
import { useQuasar } from "quasar";
import { searchGoods } from "@/utils/search";
import { fetchJson, describeError } from "./goodsUtils";
import type { GoodsItem, SidebarMenu } from "./goodsTypes";

// 模块级：跨路由切换保留的商品页位置（组件卸载后仍然存在）
// 切到购物车/订单/后台再切回来时，恢复分类和两栏滚动位置
export const pagePos = {
  activeMenuId: "0",
  side: 0,
  main: 0
};

// ================= 显示下架商品（管理员，本地持久化） =================
const OFFLINE_KEY = "goods_show_offline";

function readOffline(): boolean {
  try {
    return localStorage.getItem(OFFLINE_KEY) === "1";
  } catch {
    return false;
  }
}

// 模块级开关：切页面/刷新后保持，不会自动关闭
export const showOffline = ref(readOffline());

export function setShowOffline(v: boolean) {
  showOffline.value = v;
  try {
    localStorage.setItem(OFFLINE_KEY, v ? "1" : "0");
  } catch {
    // 隐私模式下写不了本地存储，仅当前会话生效
  }
}

export function useGoodsList() {
  const $q = useQuasar();

  const menus = ref<SidebarMenu[]>([]);
  const activeMenuId = ref(pagePos.activeMenuId); // 恢复上次选中的分类
  const goods = ref<GoodsItem[]>([]);
  const loadingGoods = ref(false);
  const errorMsg = ref("");

  // 商品区滚动容器（切分类/搜索时回到顶部）
  const mainRef = ref<HTMLElement | null>(null);

  let reqSeq = 0; // 递增序号，丢弃切换分类时已过期的响应

  // ================= 本地模糊搜索（一次性拉全量上架商品，输入即时过滤） =================
  // q-input 的 clearable 清空时会把值置为 null，这里兼容 null
  const searchText = ref<string | null>("");
  const searchLoading = ref(false);
  const allGoods = ref<GoodsItem[]>([]);
  const allLoaded = ref(false);

  const searchMode = computed(() => (searchText.value ?? "").trim() !== "");
  const displayGoods = computed(() =>
    searchMode.value
      ? searchGoods(allGoods.value, searchText.value ?? "")
      : goods.value
  );

  // 全量上架商品只拉一次；搜索时自动切到「全部」分类，实现跨分类检索
  async function loadAllGoods() {
    if (allLoaded.value || searchLoading.value) return;
    searchLoading.value = true;
    try {
      const data = await fetchJson(
        `/api/goods/all${showOffline.value ? "?all=1" : ""}`
      );
      allGoods.value = Array.isArray(data.list) ? data.list : [];
      allLoaded.value = true;
    } catch (e) {
      $q.notify({
        message: `搜索数据加载失败：${describeError(e)}`,
        color: "negative"
      });
    } finally {
      searchLoading.value = false;
    }
  }

  // 切「显示下架商品」后：搜索缓存失效，当前列表按新口径重拉
  watch(showOffline, () => {
    allLoaded.value = false;
    if (searchMode.value) void loadAllGoods();
    else void loadGoods();
  });

  // 输入关键词进入搜索态；清空后恢复当前分类的分页列表
  watch(searchText, async v => {
    if ((v ?? "").trim()) {
      if (activeMenuId.value !== "0") {
        activeMenuId.value = "0";
        pagePos.activeMenuId = "0";
      }
      if (mainRef.value) mainRef.value.scrollTop = 0;
      await loadAllGoods();
    } else {
      await loadGoods();
    }
  });

  // 左侧分类列表
  async function loadMenus() {
    try {
      const data = await fetchJson("/api/goods/sidebar");
      menus.value = Array.isArray(data.menus) ? data.menus : [];
    } catch (e) {
      menus.value = [];
      // 分类失败不阻断商品加载（menu_id=0 仍可看全部）
      console.error("加载侧边分类失败:", e);
    }
  }

  // 商品列表：按当前分类一次性取全部上架商品（数量有限，切分类即刷新，滚动无停顿）
  async function loadGoods() {
    const seq = ++reqSeq;
    errorMsg.value = "";
    loadingGoods.value = true;

    try {
      const data = await fetchJson(
        `/api/goods/all?menu_id=${activeMenuId.value}${showOffline.value ? "&all=1" : ""}`
      );
      if (seq !== reqSeq) return; // 已有更新的请求，丢弃本次结果

      goods.value = Array.isArray(data.list) ? data.list : [];
    } catch (e) {
      if (seq !== reqSeq) return;
      goods.value = [];
      errorMsg.value = `加载失败：${describeError(e)}，请确认后端服务已启动`;
    } finally {
      if (seq === reqSeq) {
        loadingGoods.value = false;
      }
    }
  }

  function selectMenu(id: string) {
    activeMenuId.value = id;
    pagePos.activeMenuId = id;
    if (searchText.value) {
      searchText.value = ""; // 退出搜索态，watch 会按新分类重新加载
    } else {
      void loadGoods();
    }
    // 切分类后商品区回到顶部
    if (mainRef.value) mainRef.value.scrollTop = 0;
  }

  // ================= 管理模式：顺序调整与管理后刷新 =================
  async function postJson(path: string, body: unknown) {
    await fetchJson(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
  }

  // 按 id 新顺序重排本地列表（拖拽后先本地生效，失败再回滚为服务端顺序）
  function reorderById<T extends { id: string }>(list: T[], ids: string[]): T[] {
    const map = new Map(list.map(x => [x.id, x]));
    const next: T[] = [];
    for (const id of ids) {
      const item = map.get(id);
      if (item) next.push(item);
    }
    // 兜底：未出现在 ids 里的项保持原顺序追加
    for (const x of list) if (!ids.includes(x.id)) next.push(x);
    return next;
  }

  // 商品拖拽排序：按当前列表顺序整组重写 sort
  async function sortGoods(ids: string[]) {
    if (!searchMode.value) goods.value = reorderById(goods.value, ids);
    try {
      await postJson("/api/goods/sort", { ids });
    } catch (e) {
      $q.notify({
        message: `商品排序保存失败：${describeError(e)}`,
        color: "negative"
      });
    }
    await loadGoods();
  }

  // 分类拖拽排序：按侧边栏顺序整组重写 sort
  async function sortMenus(ids: string[]) {
    menus.value = reorderById(menus.value, ids);
    try {
      await postJson("/api/menu/sort", { ids });
    } catch (e) {
      $q.notify({
        message: `分类排序保存失败：${describeError(e)}`,
        color: "negative"
      });
    }
    await loadMenus();
  }

  // 商品 / 分类在管理弹窗里增删改后刷新点单页（搜索缓存一并失效）
  async function refreshAll() {
    allLoaded.value = false;
    await Promise.all([loadMenus(), loadGoods()]);
  }

  return {
    menus,
    activeMenuId,
    goods,
    loadingGoods,
    errorMsg,
    mainRef,
    searchText,
    searchLoading,
    searchMode,
    displayGoods,
    showOffline,
    setShowOffline,
    loadMenus,
    loadGoods,
    selectMenu,
    sortGoods,
    sortMenus,
    refreshAll
  };
}
