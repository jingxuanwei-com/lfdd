<template>
  <!-- 单个模型配置行：名称 / 地址 / Key / 模型名 / 支持图片 / 测试与删除 -->
  <q-card flat bordered class="model-row">
    <q-card-section class="row items-center justify-between q-py-sm">
      <div class="row items-center q-gutter-sm no-wrap">
        <q-icon name="smart_toy" color="primary" />
        <span class="text-body2 text-weight-medium">{{
          model.name || `模型 ${index + 1}`
        }}</span>
        <q-badge v-if="model.vision" color="primary" label="支持图片" />
      </div>
      <div class="row items-center q-gutter-xs">
        <q-btn
          flat
          dense
          no-caps
          size="sm"
          color="primary"
          icon="bolt"
          label="测试"
          :loading="testingIdx === index"
          @click="emit('test', index)"
        />
        <q-btn
          flat
          round
          dense
          size="sm"
          color="negative"
          icon="delete"
          aria-label="删除模型"
          @click="emit('remove', index)"
        />
      </div>
    </q-card-section>

    <q-card-section class="column q-gutter-sm q-pt-none">
      <!-- 所有输入框等宽整行排列，左右边界与卡片内边距完全对齐 -->
      <q-input
        v-model="model.name"
        class="full-width"
        label="名称（便于识别）"
        outlined
        dense
        placeholder="DeepSeek 文本"
      />
      <q-input
        v-model="model.model"
        class="full-width"
        label="模型名"
        outlined
        dense
        placeholder="deepseek-chat / doubao-vision…"
      />
      <q-input
        v-model="model.base_url"
        class="full-width"
        label="接口地址（OpenAI 兼容，不带 /chat/completions）"
        outlined
        dense
        placeholder="https://api.deepseek.com/v1"
      />
      <q-input
        v-model="model.api_key"
        class="full-width"
        label="API Key"
        outlined
        dense
        type="password"
        clearable
        hint="请保密，不要泄露给他人"
      />
      <q-toggle
        v-model="model.vision"
        color="primary"
        dense
        label="支持图片（智能改价必须选这类模型）"
      />
      <div
        v-if="testResults[index]"
        class="text-caption"
        :class="testResults[index]!.ok ? 'text-green-8' : 'text-negative'"
      >
        {{ testResults[index]!.msg }}
      </div>
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { useAiHub, type AiModel } from "./useAiHub";

defineProps<{ model: AiModel; index: number }>();

const emit = defineEmits<{ test: [index: number]; remove: [index: number] }>();

const { testingIdx, testResults } = useAiHub();
</script>

<style scoped lang="scss">
.model-row {
  background: #fafafa;
}
</style>
