<template>
  <q-item
    class="goods-row"
    draggable="true"
    @dragstart="emit('dragstart', index)"
    @dragover.prevent
    @drop="emit('drop', index)"
    @dragend="emit('dragend')"
  >
    <q-item-section avatar class="goods-photo">
      <div class="goods-thumb">
        <img v-if="goods.image" :src="imgSrc(goods.image)" :alt="goods.name" />
        <q-icon v-else name="shopping_bag" size="22px" color="grey-5" />
      </div>
    </q-item-section>
    <q-item-section class="goods-body">
      <!-- 上：规格信息 -->
      <div class="goods-spec">
        <div class="goods-head">
          <div class="goods-name text-weight-medium">{{ goods.name }}</div>
          <div class="goods-price text-negative text-weight-bold">
            {{ (goods.price / 100).toFixed(2) }}
          </div>
        </div>
        <div class="goods-meta text-caption text-grey-7">
          {{ menuName(goods.menu_id) }}
          <span v-if="goods.spec"> · {{ goods.spec }}</span>
          <span v-if="goods.alias"> · 别名：{{ goods.alias }}</span>
          · 库存 {{ goods.stock === -1 ? "不限" : goods.stock }}
        </div>
      </div>
      <!-- 下：操作 -->
      <div class="goods-actions">
        <q-toggle
          :model-value="goods.status === 1"
          :label="goods.status === 1 ? '上架' : '下架'"
          dense
          color="positive"
          @update:model-value="(v: boolean) => toggleStatus(goods, v)"
        />
        <q-space />
        <q-btn
          dense
          flat
          round
          icon="label"
          color="deep-purple"
          aria-label="打印价格标签"
          @click="emit('printLabel', goods)"
        />
        <q-btn dense flat round icon="edit" @click="emit('edit', goods)" />
        <q-btn
          dense
          flat
          round
          icon="delete"
          color="negative"
          @click="remove(goods)"
        />
      </div>
    </q-item-section>
  </q-item>
</template>

<script setup lang="ts">
import { useAdminShared } from "../adminShared";
import { imgSrc, type AdminGoods } from "./goodsAdminTypes";
import { useGoodsAdmin } from "./useGoodsAdmin";

defineProps<{ goods: AdminGoods; index: number }>();
const emit = defineEmits<{
  edit: [goods: AdminGoods];
  printLabel: [goods: AdminGoods];
  dragstart: [index: number];
  drop: [index: number];
  dragend: [];
}>();

const { menuName } = useAdminShared();
const { toggleStatus, remove } = useGoodsAdmin();
</script>

<style scoped lang="scss">
.menu-row,
.goods-row {
  cursor: grab;

  &:active {
    cursor: grabbing;
  }
}

.goods-thumb {
  width: 40px;
  height: 40px;
  border-radius: 6px;
  background: #f5f5f5;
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

/* 商品行：左图 + 右侧上下两段（上规格 / 下操作） */
.goods-row {
  align-items: flex-start;
  padding-top: 8px;
  padding-bottom: 8px;
}

.goods-photo {
  padding-top: 2px;
}

.goods-body {
  min-width: 0;
}

.goods-spec,
.goods-actions {
  width: 100%;
  min-width: 0;
}

.goods-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.goods-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.goods-price {
  flex: 0 0 auto;
  white-space: nowrap;
}

.goods-meta {
  margin-top: 2px;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.goods-actions {
  display: flex;
  align-items: center;
  margin-top: 6px;
}

@media (max-width: 599px) {
  .goods-thumb {
    width: 34px;
    height: 34px;
  }

  .goods-actions {
    margin-top: 4px;
  }
}
</style>
