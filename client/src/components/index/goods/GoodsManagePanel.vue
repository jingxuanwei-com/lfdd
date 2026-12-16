<template>
  <!-- 悬浮管理窗：位置由页面决定（右下角），这里只管面板内容与弹窗 -->
  <transition name="manage-pop">
    <q-card v-if="panelOpen" class="goods-manage-panel">
      <q-card-section class="manage-head row items-center justify-between">
        <div class="text-subtitle2">商品管理</div>
        <q-btn flat round dense size="sm" icon="close" @click="togglePanel" />
      </q-card-section>
      <q-separator />

      <goods-manage-switch-row
        v-model="editMode"
        icon="edit"
        label="商品编辑"
        hint="商品图片左下角显示编辑按钮"
      />
      <goods-manage-switch-row
        v-model="sortMode"
        icon="swap_vert"
        label="顺序调整"
        hint="长按后拖动，拖到顶部/底部自动滚动"
      />
      <goods-manage-switch-row
        v-model="showOfflineModel"
        icon="visibility_off"
        label="显示下架商品"
        hint="列表包含已下架商品（灰色标记），开关会本地保存"
      />

      <q-separator />
      <!-- 三个操作按钮等宽堆叠，左右边界与内容完全对齐 -->
      <div class="manage-actions column q-gutter-sm">
        <q-btn
          class="full-width"
          outline
          color="primary"
          no-caps
          dense
          padding="4px 8px"
          icon="add"
          label="新建商品"
          @click="goodsDlg?.open()"
        />
        <q-btn
          class="full-width"
          outline
          color="primary"
          no-caps
          dense
          padding="4px 8px"
          icon="category"
          label="分类管理"
          @click="categoryDlg?.open()"
        />
        <q-btn
          class="full-width"
          outline
          color="orange"
          no-caps
          dense
          padding="4px 8px"
          icon="photo_camera"
          label="智能改价"
          @click="goPricing"
        />
      </div>
    </q-card>
  </transition>

  <goods-edit-dialog
    ref="goodsDlg"
    :default-menu-id="activeMenuId"
    @saved="onChanged"
  />
  <goods-category-dialog ref="categoryDlg" @saved="onChanged" />
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import GoodsEditDialog from "@/components/admin/goods/GoodsEditDialog.vue";
import { useAdminShared } from "@/components/admin/adminShared";
import GoodsCategoryDialog from "./GoodsCategoryDialog.vue";
import GoodsManageSwitchRow from "./GoodsManageSwitchRow.vue";
import { showOffline, setShowOffline } from "./useGoodsList";
import { useGoodsManage } from "./useGoodsManage";

defineProps<{ activeMenuId: string }>();

const {
  panelOpen,
  editMode,
  sortMode,
  togglePanel,
  refresh,
  registerDialogs
} = useGoodsManage();
const { loadMenus } = useAdminShared();

// 显示下架商品：本地持久化开关（切页/刷新保持），列表口径由 useGoodsList 监听
const showOfflineModel = computed({
  get: () => showOffline.value,
  set: v => setShowOffline(v)
});

const goodsDlg = ref<InstanceType<typeof GoodsEditDialog> | null>(null);
const categoryDlg = ref<InstanceType<typeof GoodsCategoryDialog> | null>(null);

onMounted(() => {
  registerDialogs({
    openGoods: g => goodsDlg.value?.open(g),
    openCategories: () => categoryDlg.value?.open()
  });
});

// 打开面板时刷新一次分类，保证新建/编辑商品弹窗的分类下拉是最新的
watch(panelOpen, open => {
  if (open) void loadMenus();
});

// 商品或分类保存后：刷新点单页列表 + 管理弹窗内的分类下拉
async function onChanged() {
  await Promise.all([refresh(), loadMenus()]);
}

// 智能改价：跳到独立页面（拍照识图 → 逐条确认改价）
const router = useRouter();

function goPricing() {
  togglePanel();
  void router.push("/pricing");
}
</script>

<style scoped lang="scss">
.goods-manage-panel {
  width: 264px;
  max-width: calc(100vw - 32px);
  overflow: hidden;
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.2);
}

.manage-head {
  padding: 8px 8px 8px 14px;
}

.manage-actions {
  padding: 10px 12px;
}

/* 两个操作按钮：图标与文字必须同一行（否则内容宽度不足会折行，看起来图标歪、不居中） */
.manage-actions :deep(.q-btn__content) {
  flex-wrap: nowrap;
}

.manage-actions :deep(.q-btn) {
  font-size: 12px;
  white-space: nowrap;
}

.manage-actions :deep(.q-icon.on-left) {
  margin-right: 4px;
  font-size: 16px;
}

/* 面板出现/收起：从右下角轻微放大淡入 */
.manage-pop-enter-active,
.manage-pop-leave-active {
  transition:
    opacity 0.16s ease,
    transform 0.16s ease;
  transform-origin: bottom right;
}

.manage-pop-enter-from,
.manage-pop-leave-to {
  opacity: 0;
  transform: scale(0.92);
}
</style>
