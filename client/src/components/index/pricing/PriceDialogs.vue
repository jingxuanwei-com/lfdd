<template>
  <!-- 智能改价的弹窗集合：逐条编辑 + 附加到已有商品 + 新建商品（预填识别到的名称与价格） -->
  <price-edit-dialog />
  <price-attach-dialog />
  <goods-edit-dialog ref="goodsDlg" @saved="onGoodsCreated" />
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import GoodsEditDialog from "@/components/admin/goods/GoodsEditDialog.vue";
import PriceAttachDialog from "./PriceAttachDialog.vue";
import PriceEditDialog from "./PriceEditDialog.vue";
import { usePriceScan } from "./usePriceScan";

const { registerDialogs, onGoodsCreated } = usePriceScan();

const goodsDlg = ref<InstanceType<typeof GoodsEditDialog> | null>(null);

onMounted(() => {
  registerDialogs({
    openCreate: (name, priceCents) =>
      goodsDlg.value?.open(
        undefined,
        priceCents == null ? { name } : { name, price: priceCents }
      )
  });
});
</script>
