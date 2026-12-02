<template>
  <div class="order-item row items-center">
    <div class="item-thumb">
      <img v-if="item.image" :src="imgSrc(item.image)" :alt="item.name" />
      <q-icon v-else name="shopping_bag" size="20px" color="grey-5" />
    </div>
    <div class="col">
      <div class="text-caption ellipsis">{{ item.name }}</div>
      <div v-if="item.spec" class="text-caption text-grey-6 ellipsis">
        {{ item.spec }}
      </div>
    </div>
    <div class="text-caption text-grey-7">x{{ item.qty }}</div>
    <div class="column items-end" style="min-width: 96px">
      <!-- 单价：改过价显示原价划线 + 改后价 -->
      <div class="text-caption text-grey-7">
        <template v-if="item.edited === 1">
          <span class="text-grey-5" style="text-decoration: line-through">
            {{ fmtPrice(item.orig_price) }}
          </span>
          <span class="text-weight-medium text-negative q-ml-xs">
            {{ fmtPrice(item.price) }}
          </span>
        </template>
        <template v-else>{{ fmtPrice(item.price) }}</template>
      </div>
      <div class="text-caption text-weight-medium">
        {{ fmtPrice(item.price * item.qty) }}
      </div>
    </div>
    <q-chip
      v-if="item.edited === 1"
      dense
      size="xs"
      flat
      color="deep-orange"
      text-color="white"
      class="q-ma-none"
    >
      修改
    </q-chip>
  </div>
</template>

<script setup lang="ts">
import { fmtPrice, imgSrc } from "@/utils/cart";
import type { OrderItem } from "./useOrders";

defineProps<{ item: OrderItem }>();
</script>

<style scoped lang="scss">
.order-item {
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid #f5f5f5;

  &:last-child {
    border-bottom: none;
  }
}

.item-thumb {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: 6px;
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
</style>
