<template>
  <div class="goods-card" :class="{ 'is-offline': g.status === 0 }">
    <div class="goods-img">
      <img
        v-if="g.image"
        :src="imgSrc(g.image)"
        :alt="g.name"
        class="goods-img-clickable"
        loading="lazy"
        decoding="async"
        @click="emit('openViewer', g)"
      />
      <q-icon
        v-else
        :name="hasMedia(g) ? 'language' : 'shopping_bag'"
        size="32px"
        color="grey-5"
        :class="{ 'goods-img-clickable': hasMedia(g) }"
        @click="hasMedia(g) && emit('openViewer', g)"
      />
      <div v-if="g.stock === 0" class="sold-out">售罄</div>
      <!-- 管理员打开「显示下架商品」后：下架商品灰显并标出状态 -->
      <div v-if="g.status === 0" class="offline-tag">已下架</div>
      <!-- 管理模式：卡片左下角的编辑入口（仅管理员，管理窗打开商品编辑后出现） -->
      <q-btn
        v-if="editable"
        class="goods-edit-btn"
        color="primary"
        text-color="white"
        icon="edit"
        label="编辑"
        unelevated
        dense
        no-caps
        size="sm"
        aria-label="编辑商品"
        @click.stop="emit('edit', g)"
      />
    </div>
    <div class="col">
      <div class="row items-start no-wrap goods-name-row">
        <div class="goods-name text-weight-medium col">{{ g.name }}</div>
        <!-- 管理员：第一行小眼睛开启批发价，点批发价关闭并复现小眼睛 -->
        <div
          v-if="isAdmin"
          class="goods-cost-toggle"
          :class="{ 'cursor-pointer': idx === 0 }"
          @click="idx === 0 && emit('toggleCost')"
        >
          <q-icon
            v-if="idx === 0 && !showCost"
            name="visibility"
            size="16px"
            class="cost-eye"
          />
          <span v-else-if="showCost" class="goods-cost text-caption">{{
            fmtPrice(g.cost ?? 0)
          }}</span>
        </div>
      </div>
      <div v-if="g.spec" class="text-caption text-grey-7 ellipsis">{{
        g.spec
      }}</div>
      <div class="goods-foot row items-center justify-between q-mt-xs">
        <div class="goods-price-row row items-baseline q-gutter-sm">
          <div class="text-negative text-weight-bold">{{
            fmtPrice(g.price)
          }}</div>
          <span class="text-caption text-grey-6">
            {{
              g.stock === 0 ? "已售罄" : g.stock === -1 ? "" : `库存 ${g.stock}`
            }}
          </span>
        </div>
        <!-- 加减按钮（大号）：数量即时算进购物车 -->
        <QtyStepper
          v-if="g.stock !== 0"
          class="qty-ctrl"
          large
          hide-when-empty
          :qty="lineQty(g.id)"
          @step="changeQty(g, $event)"
          @input="onQtyInput(g, $event)"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { changeQty, fmtPrice, imgSrc, lineQty, setQty } from "@/utils/cart";
import QtyStepper from "@/components/shared/QtyStepper.vue";
import { hasMedia } from "./goodsUtils";
import type { GoodsItem } from "./goodsTypes";

defineProps<{
  g: GoodsItem;
  idx: number;
  isAdmin: boolean;
  showCost: boolean;
  editable?: boolean;
}>();

const emit = defineEmits<{
  openViewer: [g: GoodsItem];
  toggleCost: [];
  edit: [g: GoodsItem];
}>();

// 数量输入框直接改数字：0/非法 → 移除该商品，超库存由 setQty 封顶
function onQtyInput(g: GoodsItem, v: string | number) {
  const n = Math.floor(Number(v));
  setQty(g, Number.isFinite(n) ? n : 0);
}
</script>

<style scoped lang="scss">
.goods-card {
  display: flex;
  gap: 10px;
  padding: 12px 0;
  border-bottom: 1px solid #f0f0f0;

  &:last-of-type {
    border-bottom: none;
  }
}

.goods-img {
  position: relative;
  width: 72px;
  height: 72px;
  flex-shrink: 0;
  border-radius: 8px;
  background: #fafafa;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

/* 点击商品图放大查看 */
.goods-img-clickable {
  cursor: zoom-in;
}

/* 管理模式：卡片左下角编辑按钮（方形小按钮，浮在商品图上） */
.goods-edit-btn {
  position: absolute;
  left: 2px;
  bottom: 2px;
  z-index: 2;
  min-height: 20px;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 10px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);

  :deep(.q-icon) {
    font-size: 13px;
  }
}

.sold-out {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  font-size: 13px;
}

/* 已下架标记：贴在商品图右上角，不遮挡编辑按钮 */
.offline-tag {
  position: absolute;
  top: 4px;
  right: 4px;
  padding: 0 4px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 11px;
  line-height: 16px;
}

/* 下架商品整体淡化，便于和上架商品区分 */
.goods-card.is-offline {
  opacity: 0.62;
}

/* 长按进入拖拽：明显的虚线框，提示当前卡片可拖动 */
.goods-card.sortable-chosen {
  outline: 2px dashed var(--q-primary);
  outline-offset: -2px;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.18);
  cursor: grabbing;
}

/* 拖动中的落点占位 */
.goods-card.sortable-ghost {
  opacity: 0.35;
  outline: 2px dashed var(--q-primary);
  outline-offset: -2px;
}

.goods-name {
  font-size: 14px;
}

/* 管理员：进价展示与第一行小眼睛开关 */
.goods-name-row {
  gap: 8px;
}

.goods-cost-toggle {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  line-height: 1.2;
  /* 再上移一点，贴近卡片顶部 */
  margin-top: -7px;
}

.cost-eye {
  color: #999;
}

.goods-cost {
  flex: 0 0 auto;
  color: #999;
  white-space: nowrap;
  line-height: 1.2;
}

/* 价格行 + 加减区：窄屏换行时加减区依然固定靠右 */
.goods-foot {
  row-gap: 6px;
}

.goods-price-row {
  min-width: 0;
}

/* 加减区位置：窄屏换行时依然固定靠右（按钮样式见 QtyStepper） */
.qty-ctrl {
  margin-left: auto;
  flex: 0 0 auto;
}
</style>
