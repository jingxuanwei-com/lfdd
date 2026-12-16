<template>
  <!-- 吸顶：本地模糊搜索（名称/别名/规格，支持拼音与容错）+ AI 点单 -->
  <div class="goods-topbar">
    <q-input
      v-model="searchText"
      outlined
      dense
      clearable
      class="search-input"
      placeholder="搜索：名称/别名/拼音"
      :loading="searchLoading"
    >
      <template #prepend>
        <q-icon name="search" color="grey-7" />
      </template>
    </q-input>

    <!-- AI 点单：自然语言描述 → 大模型匹配商品 → 自动加入购物车（拍照录单在购物车页） -->
    <div class="ai-bar row items-center q-gutter-sm">
      <q-input
        v-model="aiText"
        outlined
        dense
        class="col"
        placeholder="AI 添加：如「两杯柠檬水和一个冰淇淋」"
        :disable="aiLoading"
        @keyup.enter="aiMatch"
      >
        <template #prepend>
          <q-icon name="auto_awesome" color="primary" />
        </template>
      </q-input>
      <q-btn
        color="primary"
        label="添加"
        unelevated
        :loading="aiLoading"
        @click="aiMatch"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useQuasar } from "quasar";
import { aiLoading, aiOrder, aiText } from "@/utils/aiOrder";
import { describeError } from "./goodsUtils";

defineProps<{ searchLoading: boolean }>();

// q-input 清空时会把值置为 null，model 兼容 null
const searchText = defineModel<string | null>("searchText", { default: "" });

const $q = useQuasar();

// ================= AI 点单（状态与购物车页共享，见 utils/aiOrder） =================
async function aiMatch() {
  if (!aiText.value.trim() || aiLoading.value) return;
  try {
    const count = await aiOrder();
    if (count === 0) {
      $q.notify({ message: "没有匹配到商品，换个说法试试", color: "orange" });
      return;
    }
    $q.notify({
      message: `已加入 ${count} 种商品`,
      color: "positive"
    });
  } catch (e) {
    $q.notify({ message: describeError(e), color: "negative" });
  }
}
</script>

<style scoped lang="scss">
/* 吸顶顶部栏：模糊搜索 + AI 点单；吸顶与左右铺满（负边距）由页面决定 */
.goods-topbar {
  padding: 8px 12px 4px;
  background: #fff;
  border-bottom: 1px solid #f0f0f0;
}

.search-input {
  margin-bottom: 8px;
}

/* AI 点单输入条 */
.ai-bar {
  margin-bottom: 8px;
}
</style>
