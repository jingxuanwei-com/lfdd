// 点单页「管理模式」状态：入口面板开关、商品编辑按钮、顺序调整，
// 以及与编辑/分类弹窗的联动入口（弹窗由管理面板注册）
import { inject, provide, ref, type InjectionKey, type Ref } from "vue";
import type { GoodsItem } from "./goodsTypes";

interface ManageDialogs {
  openGoods: (g?: GoodsItem) => void;
  openCategories: () => void;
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
  const panelOpen = ref(false);
  const editMode = ref(false);
  const sortMode = ref(false);
  const dialogs = ref<ManageDialogs | null>(null);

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
