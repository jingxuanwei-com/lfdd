<template>
  <!-- 智能改价提示词预览：切换售价/批发价/规格，实时展示发给模型的 user 消息 -->
  <div class="price-preview">
    <div class="row items-center q-gutter-sm">
      <span class="text-caption text-grey-7">提示词预览</span>
      <q-toggle v-model="fields.price" dense color="primary" label="售价" @update:model-value="load" />
      <q-toggle v-model="fields.cost" dense color="primary" label="批发价" @update:model-value="load" />
      <q-toggle v-model="fields.spec" dense color="primary" label="规格" @update:model-value="load" />
      <q-spinner v-if="loading" size="16px" color="primary" />
    </div>
    <q-input
      :model-value="prompt || '（加载中…）'"
      type="textarea"
      readonly
      outlined
      autogrow
      class="q-mt-xs"
      :input-style="{ fontFamily: 'monospace', fontSize: '12px' }"
    />
    <div class="text-caption text-grey-6">
      预览的是 user 消息（商品列表 + 本次识别字段），系统提示词见上方
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import { api, describeError } from "@/components/admin/adminShared";

const fields = reactive({ price: true, cost: false, spec: false });
const prompt = ref("");
const loading = ref(false);

// 按当前开关组合拉取预览（只预览 user 消息，商品列表取当前上架商品）
async function load() {
  const want = (Object.keys(fields) as ("price" | "cost" | "spec")[]).filter(
    k => fields[k]
  );
  if (want.length === 0) {
    prompt.value = "（至少开启一个识别字段）";
    return;
  }
  loading.value = true;
  try {
    const d = await api("/api/ai/price-preview", {
      method: "POST",
      body: { fields: want }
    });
    prompt.value = String(d.prompt ?? "");
  } catch (e) {
    prompt.value = describeError(e);
  } finally {
    loading.value = false;
  }
}

onMounted(() => void load());
</script>

<style scoped lang="scss">
.price-preview {
  margin-top: 4px;
  padding-top: 8px;
  border-top: 1px dashed #e5e5e5;
}
</style>
