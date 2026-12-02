<template>
  <q-card flat bordered>
    <q-card-section class="text-subtitle1"
      >AI 商品匹配 · 系统提示词</q-card-section
    >
    <q-card-section class="q-pt-none">
      <q-input
        v-model="form.system_prompt"
        type="textarea"
        outlined
        autogrow
        label="系统提示词"
        hint='匹配点单文字时发给大模型的指令；要求只输出 JSON 数组 [{"id":"商品id","qty":数量}]'
      />

      <!-- 拼接后的完整提示词展示：system 提示词 + 每次点单拼接的用户消息 -->
      <div class="text-caption text-grey-7 q-mt-md">
        拼接后的完整提示词（每次点单实际发送给大模型的内容，随上方编辑实时更新，保存后生效）
      </div>
      <q-input
        :model-value="promptPreview"
        type="textarea"
        readonly
        outlined
        autogrow
        :input-style="{ fontFamily: 'monospace', fontSize: '13px' }"
        class="q-mt-xs"
      />

      <q-btn
        class="q-mt-sm"
        color="primary"
        label="保存提示词"
        unelevated
        :loading="saving"
        @click="save"
      />
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { useAiSettings } from "./useAiSettings";

const { form, promptPreview, saving, save } = useAiSettings();
</script>
