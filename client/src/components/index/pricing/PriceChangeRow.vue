<template>
  <!-- 单个商品识别结果行：展示各字段的当前值与识别值，点「编辑」可修改，保存后不置灰 -->
  <div class="price-row">
    <div class="row items-start no-wrap">
      <div class="col">
        <div class="price-name">{{ item.goods_name }}</div>
        <div v-if="photoNameDiff" class="text-caption text-grey-6">
          照片识别：{{ item.photo_name }}
        </div>
      </div>
      <q-badge
        v-if="diffs.length"
        color="orange"
        :label="`待改 ${diffs.length} 项`"
      />
      <q-badge v-else color="grey-5" label="已一致" />
    </div>

    <!-- 各字段：当前值 → 识别值 -->
    <div v-if="fields.price && item.price != null" class="price-line">
      <span class="line-label">售价</span>
      <span class="text-caption text-grey-7">¥{{ fmtPrice(item.current_price) }}</span>
      <q-icon name="arrow_forward" size="14px" class="text-grey-5" />
      <span class="text-negative text-weight-bold">¥{{ fmtPrice(item.price) }}</span>
    </div>
    <div v-if="fields.cost && item.cost != null" class="price-line">
      <span class="line-label">批发价</span>
      <span class="text-caption text-grey-7">¥{{ fmtPrice(item.current_cost) }}</span>
      <q-icon name="arrow_forward" size="14px" class="text-grey-5" />
      <span class="text-weight-bold text-orange">¥{{ fmtPrice(item.cost) }}</span>
    </div>
    <div v-if="fields.spec && item.spec != null" class="price-line">
      <span class="line-label">规格</span>
      <span class="text-caption text-grey-7">{{ item.current_spec || "（空）" }}</span>
      <q-icon name="arrow_forward" size="14px" class="text-grey-5" />
      <span class="text-weight-medium">{{ item.spec }}</span>
    </div>

    <div class="row justify-end q-mt-xs">
      <q-btn
        dense
        no-caps
        outline
        size="sm"
        color="primary"
        icon="edit"
        label="编辑"
        :loading="item.saving"
        @click="emit('edit', item)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { fmtPrice } from "@/utils/cart";
import { itemDiffs, usePriceScan, type PriceItem } from "./usePriceScan";

const props = defineProps<{ item: PriceItem }>();

const emit = defineEmits<{ edit: [item: PriceItem] }>();

const { fields } = usePriceScan();

const diffs = computed(() => itemDiffs(props.item, fields.value));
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
}

.price-name {
  font-size: 14px;
  font-weight: 500;
  color: #333;
}

.price-line {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
  font-size: 13px;
}

.line-label {
  min-width: 40px;
  font-size: 12px;
  color: #888;
}
</style>
