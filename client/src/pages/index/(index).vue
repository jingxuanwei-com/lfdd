<template>
  <q-page class="goods-page" :style-fn="pageStyle">
    <div class="row no-wrap goods-body">
      <!-- 左侧分类栏（蜜雪冰城/肯德基式窄边栏） -->
      <goods-sidebar ref="sidebarRef" :menus="menus" :active-menu-id="activeMenuId" :cart-count="cartCount"
        :menu-qty="menuQty" @select="selectMenu" />

      <!-- 右侧商品列表 -->
      <div ref="mainRef" class="goods-main">
        <!-- 吸顶：本地模糊搜索 + AI 点单 -->
        <goods-topbar v-model:search-text="searchText" :search-loading="searchLoading" />

        <div v-if="searchMode" class="search-hint text-caption text-grey-7">
          搜索「{{ searchText?.trim() }}」
          {{ searchLoading ? "加载中…" : `找到 ${displayGoods.length} 个商品` }}
        </div>

        <div v-if="errorMsg" class="error-bar text-negative text-caption">
          {{ errorMsg }}
        </div>

        <div v-if="loadingGoods || searchLoading" class="state-box text-grey-6">加载中…</div>
        <div v-else-if="displayGoods.length === 0 && !errorMsg" class="state-box text-grey-6">
          {{ searchMode ? "没有匹配的商品，换个关键词试试" : "暂无商品" }}
        </div>

        <template v-else>
          <goods-card v-for="(g, idx) in displayGoods" :key="g.id" :g="g" :idx="idx" :is-admin="isAdmin"
            :show-cost="showCost" @open-viewer="openViewer" @toggle-cost="showCost = !showCost" />
        </template>
      </div>
    </div>

    <!-- 底部悬浮购物车入口 -->
    <goods-cart-dock />

    <!-- 商品图片/视频全屏预览 -->
    <goods-media-viewer ref="viewerRef" />
  </q-page>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { hasToken } from "@/utils/guest";
import { cartCount, menuQty } from "@/utils/cart";
import GoodsSidebar from "@/components/index/GoodsSidebar.vue";
import GoodsTopbar from "@/components/index/GoodsTopbar.vue";
import GoodsCard from "@/components/index/GoodsCard.vue";
import GoodsCartDock from "@/components/index/GoodsCartDock.vue";
import GoodsMediaViewer from "@/components/index/GoodsMediaViewer.vue";
import { pagePos, useGoodsList } from "@/components/index/useGoodsList";
import { fetchJson } from "@/components/index/goodsUtils";
import type { GoodsItem } from "@/components/index/goodsTypes";

const {
  menus,
  activeMenuId,
  loadingGoods,
  errorMsg,
  mainRef,
  searchText,
  searchLoading,
  searchMode,
  displayGoods,
  loadMenus,
  loadGoods,
  selectMenu
} = useGoodsList();

const sidebarRef = ref<InstanceType<typeof GoodsSidebar> | null>(null);
const viewerRef = ref<InstanceType<typeof GoodsMediaViewer> | null>(null);

// ================= 进价（仅管理员可见，第一行小眼睛切换） =================
const isAdmin = ref(false);
const showCost = ref(false);

async function loadMe() {
  if (!hasToken()) return;
  try {
    const data = await fetchJson("/api/user/me");
    isAdmin.value = Number(data?.role) === 2;
  } catch {
    isAdmin.value = false;
  }
}

// QPage styleFn：header/footer 占位后剩余高度，让页面撑满且两栏各自滚动
function pageStyle(offset: number, height: number) {
  if (height > 0) {
    return { height: `${height - offset}px` };
  }
  return { height: offset !== 0 ? `calc(100vh - ${offset}px)` : "100vh" };
}

function openViewer(g: GoodsItem) {
  viewerRef.value?.open(g);
}

onMounted(async () => {
  await Promise.all([loadMenus(), loadGoods(), loadMe()]);
  // 数据渲染后恢复上次的滚动位置
  await nextTick();
  const side = sidebarRef.value?.el;
  if (side) side.scrollTop = pagePos.side;
  if (mainRef.value) mainRef.value.scrollTop = pagePos.main;
});

onBeforeUnmount(() => {
  pagePos.activeMenuId = activeMenuId.value;
  pagePos.side = sidebarRef.value?.el?.scrollTop ?? 0;
  pagePos.main = mainRef.value?.scrollTop ?? 0;
});
</script>

<style scoped lang="scss">
.goods-page {
  overflow: hidden;
}

.goods-body {
  height: 100%;
}

/* 右侧商品区 */
.goods-main {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  /* 顶部不留内边距：吸顶栏直接贴住滚动区顶部，避免滚动时上方露出内容 */
  padding: 0 12px 8px;
}

.search-hint {
  padding: 6px 0 2px;
}

.error-bar {
  padding: 8px 0 4px;
}

.state-box {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 200px;
}
</style>
