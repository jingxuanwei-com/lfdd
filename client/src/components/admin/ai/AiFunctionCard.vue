<template>
  <!-- 功能设置：选择该功能使用的模型 + 系统提示词 + 思考开关/强度 -->
  <q-card flat bordered>
    <q-card-section>
      <div class="text-subtitle1">{{ title }}</div>
      <div class="text-caption text-grey-7">{{ hint }}</div>
    </q-card-section>

    <q-card-section class="column q-gutter-sm q-pt-none">
      <q-select
        v-model="setting.model_id"
        :options="modelOptions"
        emit-value
        map-options
        outlined
        dense
        label="使用的模型"
        hint="模型在「模型列表」里维护"
      />

      <q-input
        v-model="setting.system_prompt"
        type="textarea"
        outlined
        autogrow
        label="系统提示词"
        :hint="promptHint"
      />
      <div class="row justify-end">
        <q-btn
          flat
          dense
          no-caps
          size="sm"
          icon="restart_alt"
          color="grey-8"
          label="重置提示词"
          @click="resetPrompt(funcKey)"
        />
      </div>

      <div class="row items-center q-gutter-sm">
        <q-toggle
          v-model="setting.thinking"
          label="思考模式"
          color="primary"
          dense
        />
        <q-select
          v-model="setting.reasoning_effort"
          :options="AI_EFFORT_OPTIONS"
          outlined
          dense
          emit-value
          map-options
          label="思考强度"
          :disable="!setting.thinking"
          style="min-width: 150px"
        />
      </div>

      <template v-if="showPreview">
        <div class="text-caption text-grey-7 q-mt-sm">
          点单时实际发送的 user 消息（商品列表取当前上架商品，实时预览）
        </div>
        <q-input
          :model-value="matchPreview || '（商品列表加载中…）'"
          type="textarea"
          readonly
          outlined
          autogrow
          :input-style="{ fontFamily: 'monospace', fontSize: '13px' }"
        />
      </template>

      <!-- 智能改价：按识别字段组合预览 user 消息 -->
      <ai-price-prompt-preview v-if="showPricePreview" />
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { computed } from "vue";
import AiPricePromptPreview from "./AiPricePromptPreview.vue";
import { AI_EFFORT_OPTIONS, useAiHub, type AiFunctionKey } from "./useAiHub";

const props = defineProps<{
  funcKey: AiFunctionKey;
  title: string;
  hint: string;
  promptHint: string;
  showPreview?: boolean;
  showPricePreview?: boolean;
}>();

const { functions, modelOptions, matchPreview, resetPrompt } = useAiHub();

// 直接绑定 store 里的功能设置对象（保存时统一提交）
const setting = computed(() => functions.value[props.funcKey]!);
</script>
