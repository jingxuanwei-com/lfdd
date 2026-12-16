<template>
  <!-- 模型列表：多模型增删 + 顶部保存 -->
  <q-card flat bordered>
    <q-card-section class="row items-center justify-between">
      <div>
        <div class="text-subtitle1">模型列表</div>
        <div class="text-caption text-grey-7">
          可添加多个 OpenAI 兼容模型；智能改价需要勾选「支持图片」的视觉模型
        </div>
      </div>
      <div class="row items-center q-gutter-sm">
        <q-btn
          outline
          color="primary"
          no-caps
          icon="add"
          label="添加模型"
          @click="addModel"
        />
        <q-btn
          color="primary"
          unelevated
          no-caps
          label="保存全部"
          :loading="saving"
          @click="save"
        />
      </div>
    </q-card-section>

    <q-card-section class="column q-gutter-sm q-pt-none">
      <ai-model-row
        v-for="(m, i) in models"
        :key="i"
        :model="m"
        :index="i"
        @test="testModel"
        @remove="removeModel"
      />
      <div v-if="models.length === 0" class="text-caption text-grey-6">
        还没有模型，点右上角「添加模型」新增一个
      </div>
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import AiModelRow from "./AiModelRow.vue";
import { useAiHub } from "./useAiHub";

const { models, saving, addModel, removeModel, testModel, save } = useAiHub();
</script>
