// 商品管理列表状态：加载、分类筛选、拖拽排序、上下架与删除。
import { inject, onMounted, provide, ref, type InjectionKey } from "vue";
import { useQuasar } from "quasar";
import { api, describeError, useAdminShared } from "../adminShared";
import type { AdminGoods } from "./goodsAdminTypes";

function createGoodsAdmin() {
  const $q = useQuasar();
  const { filterMenu } = useAdminShared();

  const list = ref<AdminGoods[]>([]);
  const loading = ref(false);

  async function load() {
    loading.value = true;
    try {
      const params = new URLSearchParams({
        all: "1",
        page: "1",
        page_size: "100"
      });
      if (filterMenu.value !== "0") params.set("menu_id", filterMenu.value);
      const data = await api(`/api/goods/page?${params.toString()}`);
      list.value = Array.isArray(data.list) ? data.list : [];
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
    } finally {
      loading.value = false;
    }
  }

  // 切换分类筛选
  async function setFilter(v: string | number) {
    const val = String(v);
    if (String(filterMenu.value) === val) return;
    filterMenu.value = val;
    await load();
  }

  // 商品拖拽排序：后端 sort 是全局序列（列表按 sort ASC 排序），拖拽只提交当前可见列表
  // 的 id 顺序，后端按下标 0..n 重写；分类筛选时只影响本分类，「全部分类」时整体重排
  const dragIdx = ref<number | null>(null);

  function onDragStart(idx: number) {
    dragIdx.value = idx;
  }

  function endDrag() {
    dragIdx.value = null;
  }

  async function onDrop(idx: number) {
    const from = dragIdx.value;
    dragIdx.value = null;
    if (from === null || from === idx) return;
    const ids = list.value.map(g => g.id);
    const moved = ids.splice(from, 1)[0]!;
    ids.splice(idx, 0, moved);
    // 乐观更新：先本地换序，保存成功后刷新
    const next = [...list.value];
    const g = next.splice(from, 1)[0]!;
    next.splice(idx, 0, g);
    list.value = next;
    try {
      await api("/api/goods/sort", { method: "POST", body: { ids } });
      await load();
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
      await load();
    }
  }

  async function toggleStatus(g: AdminGoods, on: boolean) {
    try {
      await api("/api/goods/update", {
        method: "POST",
        body: {
          id: g.id,
          menu_id: g.menu_id,
          name: g.name,
          alias: g.alias,
          price: g.price,
          spec: g.spec,
          stock: g.stock,
          image: g.image,
          status: on ? 1 : 0,
          sort: g.sort
        }
      });
      g.status = on ? 1 : 0;
      $q.notify({ message: on ? "已上架" : "已下架", color: "positive" });
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
      await load();
    }
  }

  function remove(g: AdminGoods) {
    $q.dialog({
      title: "删除商品",
      message: `确定删除「${g.name}」？`,
      cancel: true
    }).onOk(async () => {
      try {
        await api("/api/goods/delete", { method: "POST", body: { id: g.id } });
        $q.notify({ message: "已删除", color: "positive" });
        await load();
      } catch (e) {
        $q.notify({ message: describeError(e), color: "negative" });
      }
    });
  }

  onMounted(() => void load());

  return {
    list,
    loading,
    load,
    setFilter,
    onDragStart,
    endDrag,
    onDrop,
    toggleStatus,
    remove
  };
}

export type GoodsAdminStore = ReturnType<typeof createGoodsAdmin>;

const goodsAdminKey: InjectionKey<GoodsAdminStore> = Symbol("admin-goods");

export function provideGoodsAdmin(): GoodsAdminStore {
  const store = createGoodsAdmin();
  provide(goodsAdminKey, store);
  return store;
}

export function useGoodsAdmin(): GoodsAdminStore {
  const store = inject(goodsAdminKey);
  if (!store) throw new Error("useGoodsAdmin 需在 AdminGoodsPanel 内使用");
  return store;
}
