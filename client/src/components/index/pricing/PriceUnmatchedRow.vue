<template>
  <!-- 未匹配行：照片里有、库里没匹配到，可新建商品或附加到已有商品 -->
  <div class="unmatched-row">
    <div class="row items-center no-wrap">
      <div class="col">
        <div class="unmatched-name">{{ item.name }}</div>
        <div class="text-caption text-grey-7">
          <span v-if="item.price != null">售价 ¥{{ fmtPrice(item.price) }} </span>
          <span v-if="item.cost != null">批发价 ¥{{ fmtPrice(item.cost) }} </span>
          <span v-if="item.spec">规格 {{ item.spec }}</span>
        </div>
      </div>
    </div>
    <div class="row q-gutter-xs q-mt-xs">
      <q-btn
        outline
        dense
        no-caps
        size="sm"
        color="primary"
        icon="add"
        label="新建商品"
        @click="emit('create', item)"
      />
      <q-btn
        outline
        dense
        no-caps
        size="sm"
        color="grey-8"
        icon="link"
        label="附加到已有商品"
        @click="emit('attach', item)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { fmtPrice } from "@/utils/cart";
import type { UnmatchedItem } from "./usePriceScan";

defineProps<{ item: UnmatchedItem }>();

const emit = defineEmits<{
  create: [item: UnmatchedItem];
  attach: [item: UnmatchedItem];
}>();
</script>

<style scoped lang="scss">
.unmatched-row {
  padding: 10px 0;
  border-bottom: 1px solid #f0f0f0;

  &:last-of-type {
    border-bottom: none;
  }
}

.unmatched-name {
  font-size: 14px;
  color: #333;
}
</style>
