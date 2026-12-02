<template>
  <div class="goods-card">
    <div class="goods-img">
      <img v-if="g.image" :src="imgSrc(g.image)" :alt="g.name" class="goods-img-clickable" loading="lazy"
        decoding="async" @click="emit('openViewer', g)" />
      <q-icon v-else :name="hasMedia(g) ? 'language' : 'shopping_bag'" size="32px" color="grey-5"
        :class="{ 'goods-img-clickable': hasMedia(g) }" @click="hasMedia(g) && emit('openViewer', g)" />
      <div v-if="g.stock === 0" class="sold-out">售罄</div>
    </div>
    <div class="col">
      <div class="row items-start no-wrap goods-name-row">
        <div class="goods-name text-weight-medium col">{{ g.name }}</div>
        <!-- 管理员：第一行小眼睛开启进价，点进价关闭并复现小眼睛 -->
        <div v-if="isAdmin" class="goods-cost-toggle" :class="{ 'cursor-pointer': idx === 0 }"
          @click="idx === 0 && emit('toggleCost')">
          <q-icon v-if="idx === 0 && !showCost" name="visibility" size="16px" class="cost-eye" />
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
        <div v-if="g.stock !== 0" class="qty-ctrl">
          <q-btn round dense color="primary" class="sub-btn" :class="{ 'qty-placeholder': lineQty(g.id) <= 0 }"
            :tabindex="lineQty(g.id) > 0 ? 0 : -1" aria-label="减少" @click="changeQty(g, -1)">
            <q-icon name="remove" size="18px" />
          </q-btn>
          <q-input :model-value="lineQty(g.id)" type="number" dense borderless class="qty-input"
            :class="{ 'qty-placeholder': lineQty(g.id) <= 0 }" :tabindex="lineQty(g.id) > 0 ? 0 : -1"
            :aria-hidden="lineQty(g.id) <= 0" aria-label="修改数量" @change="onQtyInput(g, $event)" />
          <q-btn round dense color="primary" class="add-btn" aria-label="增加" @click="changeQty(g, 1)">
            <q-icon name="add" size="22px" />
          </q-btn>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { changeQty, fmtPrice, imgSrc, lineQty, setQty } from "@/utils/cart";
import { hasMedia } from "./goodsUtils";
import type { GoodsItem } from "./goodsTypes";

defineProps<{
  g: GoodsItem;
  idx: number;
  isAdmin: boolean;
  showCost: boolean;
}>();

const emit = defineEmits<{
  openViewer: [g: GoodsItem];
  toggleCost: [];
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

/* 加减按钮组（大号，触屏好点） */
.qty-ctrl {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  /* 单独换行时也贴右侧，不与价格行错位 */
  margin-left: auto;
  flex: 0 0 auto;

  .add-btn {
    width: 36px;
    height: 36px;
  }

  .sub-btn {
    width: 32px;
    height: 32px;
  }
}

/* 未加入购物车时「−」和数量隐藏但保留占位，浮现时不会引起位移 */
.qty-placeholder {
  visibility: hidden;
  pointer-events: none;
}

/* 数量输入框：直接改数字（0 = 移除），隐藏数字框 spinner */
.qty-input {
  width: 48px;

  :deep(input) {
    text-align: center;
    font-size: 15px;
    font-weight: 700;
    color: var(--q-primary);
    padding: 0;
    appearance: textfield;
    -moz-appearance: textfield;
  }

  :deep(input::-webkit-outer-spin-button),
  :deep(input::-webkit-inner-spin-button) {
    appearance: none;
    -webkit-appearance: none;
    margin: 0;
  }
}
</style>
