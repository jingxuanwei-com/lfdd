// 点单页「管理模式」状态：入口面板开关、商品编辑按钮、顺序调整，
// 以及与编辑/分类弹窗的联动入口（弹窗由管理面板注册）
import { inject, provide, ref, watch, type InjectionKey, type Ref } from "vue";
import type { GoodsItem } from "./goodsTypes";

interface ManageDialogs {
  openGoods: (g?: GoodsItem) => void;
  openCategories: () => void;
}

// 开关状态本地持久化：切页面 / 刷新后保持（显示下架商品的开关在 useGoodsList 里单独持久化）
const MANAGE_STATE_KEY = "goods_manage_state";

function readManageState(): { edit: boolean; sort: boolean } {
  try {
    const raw = localStorage.getItem(MANAGE_STATE_KEY);
    if (!raw) return { edit: false, sort: false };
    const s = JSON.parse(raw) as { edit?: boolean; sort?: boolean };
    return { edit: !!s.edit, sort: !!s.sort };
  } catch {
    return { edit: false, sort: false };
  }
}

function saveManageState(edit: boolean, sort: boolean) {
  try {
    localStorage.setItem(MANAGE_STATE_KEY, JSON.stringify({ edit, sort }));
  } catch {
    // 隐私模式下写不了本地存储，仅当前会话生效
  }
}

export interface GoodsManageStore {
  panelOpen: Ref<boolean>;
  editMode: Ref<boolean>;
  sortMode: Ref<boolean>;
  togglePanel: () => void;
  refresh: () => Promise<void>;
  openGoods: (g?: GoodsItem) => void;
  openCategories: () => void;
  registerDialogs: (d: ManageDialogs) => void;
}

function createGoodsManage(refresh: () => Promise<void>): GoodsManageStore {
  const saved = readManageState();
  const panelOpen = ref(false);
  const editMode = ref(saved.edit);
  const sortMode = ref(saved.sort);
  const dialogs = ref<ManageDialogs | null>(null);

  // 开关变化即写本地，切页/刷新保持
  watch([editMode, sortMode], ([e, s]) => saveManageState(e, s));

  // 关闭面板只隐藏悬浮窗，商品编辑/顺序调整开关保持原状态（按钮与拖拽不消失）
  function togglePanel() {
    panelOpen.value = !panelOpen.value;
  }

  function registerDialogs(d: ManageDialogs) {
    dialogs.value = d;
  }

  function openGoods(g?: GoodsItem) {
    dialogs.value?.openGoods(g);
  }

  function openCategories() {
    dialogs.value?.openCategories();
  }

  return {
    panelOpen,
    editMode,
    sortMode,
    togglePanel,
    refresh,
    openGoods,
    openCategories,
    registerDialogs
  };
}

const goodsManageKey: InjectionKey<GoodsManageStore> = Symbol("goods-manage");

export function provideGoodsManage(
  refresh: () => Promise<void>
): GoodsManageStore {
  const store = createGoodsManage(refresh);
  provide(goodsManageKey, store);
  return store;
}

export function useGoodsManage(): GoodsManageStore {
  const store = inject(goodsManageKey);
  if (!store) throw new Error("useGoodsManage 需在点单页内使用");
  return store;
}
