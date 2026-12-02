<template>
  <q-card flat bordered>
    <q-card-section class="text-subtitle1">模型 API</q-card-section>
    <q-card-section class="column q-gutter-sm q-pt-none">
      <q-input
        v-model="form.base_url"
        label="接口地址（OpenAI 兼容，不带 /chat/completions）"
        outlined
        dense
        placeholder="https://api.deepseek.com/v1"
      />
      <q-input
        v-model="form.api_key"
        label="API Key"
        outlined
        dense
        type="password"
        clearable
        hint="请保密，不要泄露给他人"
      />
      <q-input
        v-model="form.model"
        label="模型名"
        outlined
        dense
        placeholder="deepseek-chat"
      />
      <!-- 思考模式：请求以 thinking.type = enabled/disabled 控制深度思考 -->
      <div class="row items-center q-gutter-sm q-pt-xs">
        <q-toggle
          v-model="form.thinking"
          label="思考模式"
          color="primary"
          dense
        />
        <q-select
          v-model="form.reasoning_effort"
          :options="AI_EFFORT_OPTIONS"
          outlined
          dense
          label="思考强度"
          emit-value
          map-options
          :disable="!form.thinking"
          style="min-width: 150px"
        />
        <span class="text-caption text-grey-7">
          开启时请求带 thinking.type=enabled 与 reasoning_effort；关闭时为
          disabled
        </span>
      </div>
      <div class="row q-gutter-sm">
        <q-btn
          color="primary"
          label="保存"
          unelevated
          :loading="saving"
          @click="save"
        />
        <q-btn
          outline
          color="primary"
          label="测试连接"
          :loading="testing"
          @click="test"
        />
      </div>
      <div
        v-if="testResult"
        class="text-caption"
        :class="testOk ? 'text-green-8' : 'text-negative'"
      >
        {{ testResult }}
      </div>
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { AI_EFFORT_OPTIONS, useAiSettings } from "./useAiSettings";

const { form, saving, testing, testResult, testOk, save, test } =
  useAiSettings();
</script>
