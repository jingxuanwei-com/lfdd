<template>
  <div class="cart-line row items-center">
    <div class="cart-thumb">
      <img v-if="line.image" :src="imgSrc(line.image)" :alt="line.name" />
      <q-icon v-else name="shopping_bag" size="28px" color="grey-5" />
    </div>
    <div class="col">
      <div class="text-weight-medium ellipsis">{{ line.name }}</div>
      <div v-if="line.spec" class="text-caption text-grey-7 ellipsis">
        {{ line.spec }}
      </div>
      <div class="text-negative text-weight-bold q-mt-xs">
        {{ fmtPrice(line.price) }}
        <span class="text-caption text-grey-6 text-weight-regular"> / 件</span>
      </div>
    </div>
    <div class="column items-end q-gutter-xs">
      <div class="row items-center q-gutter-sm">
        <q-btn round dense color="primary" icon="remove" size="md" aria-label="减少" @click="changeQty(line, -1)" />
        <q-input :model-value="line.qty" type="number" dense borderless class="qty-input" aria-label="修改数量"
          @change="onQtyInput(line, $event)" />
        <q-btn round dense color="primary" icon="add" size="md" aria-label="增加" @click="changeQty(line, 1)" />
        <q-btn flat dense round color="negative" icon="delete" size="sm" aria-label="删除该商品"
          @click="confirmRemove(line)" />
      </div>
      <div class="text-caption text-grey-6">
        小计 {{ fmtPrice(line.price * line.qty) }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useQuasar } from "quasar";
import {
  changeQty,
  fmtPrice,
  imgSrc,
  removeLine,
  setQty,
  type CartLine
} from "@/utils/cart";

defineProps<{ line: CartLine }>();

const $q = useQuasar();

// 数量输入框直接改数字：0/非法 → 移除该行，超库存由 setQty 封顶
function onQtyInput(line: CartLine, v: string | number) {
  const n = Math.floor(Number(v));
  setQty(line, Number.isFinite(n) ? n : 0);
}

// 删除单个商品：二次确认，防止手误点掉
function confirmRemove(line: CartLine) {
  $q.dialog({
    title: "删除商品",
    message: `确定把「${line.name}」从购物车删除吗？`,
    cancel: true,
    persistent: true
  }).onOk(() => {
    removeLine(line.id);
  });
}
</script>

<style scoped lang="scss">
.cart-line {
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid #f0f0f0;

  &:last-child {
    border-bottom: none;
  }
}

.cart-thumb {
  width: 64px;
  height: 64px;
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

/* 数量输入框：直接改数字（0 = 移除），隐藏数字框 spinner */
.qty-input {
  width: 48px;

  :deep(input) {
    text-align: center;
    font-size: 15px;
    font-weight: 700;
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
