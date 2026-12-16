<template>
  <!-- 单个商品改价确认行：商品名、当前价、识别价、确认/忽略 -->
  <div class="price-row" :class="{ 'is-done': item.done }">
    <div class="row items-start no-wrap">
      <div class="col">
        <div class="price-name">{{ item.goods_name }}</div>
        <div v-if="photoNameDiff" class="text-caption text-grey-6">
          照片识别：{{ item.photo_name }}
        </div>
      </div>
      <q-badge v-if="item.done" color="positive" label="已改价" />
      <q-badge v-else-if="!changed" color="grey-5" label="价格一致" />
    </div>

    <div class="row items-center no-wrap q-mt-sm">
      <div class="col price-values">
        <span class="text-caption text-grey-7">当前 ¥{{ fmtPrice(item.current_price) }}</span>
        <q-icon name="arrow_forward" size="14px" class="q-mx-xs text-grey-5" />
        <span class="text-negative text-weight-bold">¥{{ fmtPrice(item.price) }}</span>
      </div>
      <div class="row no-wrap q-gutter-xs">
        <q-btn
          flat
          dense
          no-caps
          size="sm"
          color="grey-7"
          label="忽略"
          :disable="item.done"
          @click="emit('ignore', item)"
        />
        <q-btn
          dense
          no-caps
          size="sm"
          color="primary"
          unelevated
          :label="changed ? '确认改价' : '确认'"
          :loading="item.saving"
          :disable="item.done"
          @click="emit('confirm', item)"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { fmtPrice } from "@/utils/cart";
import type { PriceItem } from "./usePriceScan";

const props = defineProps<{ item: PriceItem }>();

const emit = defineEmits<{
  confirm: [item: PriceItem];
  ignore: [item: PriceItem];
}>();

const changed = computed(() => props.item.price !== props.item.current_price);
// 照片名称与商品名不同才展示，便于核对模糊匹配是否合理
const photoNameDiff = computed(() => {
  const p = props.item.photo_name.trim();
  return p !== "" && p !== props.item.goods_name;
});
</script>

<style scoped lang="scss">
.price-row {
  padding: 10px 0;
  border-bottom: 1px solid #f0f0f0;

  &:last-of-type {
    border-bottom: none;
  }

  &.is-done {
    opacity: 0.6;
  }
}

.price-name {
  font-size: 14px;
  font-weight: 500;
  color: #333;
}

.price-values {
  font-size: 13px;
}
</style>
