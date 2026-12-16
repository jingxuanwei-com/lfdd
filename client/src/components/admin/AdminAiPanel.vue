<template>
  <div class="column q-gutter-md">
    <ai-hub-models-card />
    <ai-function-card
      func-key="match"
      title="AI 点单匹配"
      hint="点单页「AI 添加」用自然语言点单时使用"
      prompt-hint='要求模型只输出 JSON 数组 [{"id":"商品id","qty":数量}]'
      show-preview
    />
    <ai-function-card
      func-key="price_scan"
      title="智能改价（看图识价）"
      hint="拍照识别价目表，与当前售价对比后逐条编辑确认"
      prompt-hint='要求模型只输出 JSON 对象 {"items":[{"id":"商品id","name":"名称","price":12.5,"cost":9.5,"spec":"18个/箱"}]}'
      show-price-preview
    />
    <ai-function-card
      func-key="order_scan"
      title="拍照录单（手写货单）"
      hint="点单页拍手写货单，识别商品与数量后直接加入购物车"
      prompt-hint='要求模型只输出 JSON 数组 [{"id":"商品id","qty":数量}]'
    />
  </div>
</template>

<script setup lang="ts">
import AiFunctionCard from "./ai/AiFunctionCard.vue";
import AiHubModelsCard from "./ai/AiHubModelsCard.vue";
import { provideAiHub } from "./ai/useAiHub";

provideAiHub();
</script>
