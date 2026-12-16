<template>
  <!-- 智能改价的弹窗集合：逐条编辑 + 完整商品编辑（高级编辑）+ 附加到已有商品 + 新建商品 -->
  <price-edit-dialog />
  <price-attach-dialog />
  <goods-edit-dialog ref="goodsDlg" @saved="onSaved" />
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useQuasar } from "quasar";
import GoodsEditDialog from "@/components/admin/goods/GoodsEditDialog.vue";
import { api, describeError } from "@/components/admin/adminShared";
import PriceAttachDialog from "./PriceAttachDialog.vue";
import PriceEditDialog from "./PriceEditDialog.vue";
import { usePriceScan } from "./usePriceScan";

const $q = useQuasar();
const { registerDialogs, onGoodsCreated, syncItem } = usePriceScan();

const goodsDlg = ref<InstanceType<typeof GoodsEditDialog> | null>(null);
// 正在「高级编辑」的商品 id（保存后刷新对应行）
const advancedId = ref("");

onMounted(() => {
  registerDialogs({
    openCreate: (name, priceCents) =>
      goodsDlg.value?.open(
        undefined,
        priceCents == null ? { name } : { name, price: priceCents }
      ),
    openAdvanced: id => void openAdvanced(id)
  });
});

// 高级编辑：拉取完整商品数据后打开与商品管理一致的编辑界面
async function openAdvanced(id: string) {
  try {
    const d = await api("/api/goods/all");
    const list = Array.isArray(d.list) ? d.list : [];
    const g = list.find((x: { id: string }) => String(x.id) === id);
    if (!g) {
      $q.notify({ message: "商品不存在，可能已被删除", color: "orange" });
      return;
    }
    advancedId.value = id;
    goodsDlg.value?.open(g);
  } catch (e) {
    $q.notify({ message: describeError(e), color: "negative" });
  }
}

// 商品保存后：高级编辑刷新该行数据；新建商品则移除对应未匹配项
async function onSaved() {
  const id = advancedId.value;
  advancedId.value = "";
  if (id) {
    await syncItem(id);
    $q.notify({ message: "商品已保存", color: "positive" });
    return;
  }
  onGoodsCreated();
}
</script>
