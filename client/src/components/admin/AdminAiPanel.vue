<template>
  <div class="column q-gutter-md" style="max-width: 640px">
    <AiModelCard />
    <AiPromptCard />
  </div>
</template>

<script setup lang="ts">
import AiModelCard from "./ai/AiModelCard.vue";
import AiPromptCard from "./ai/AiPromptCard.vue";
import { provideAiSettings } from "./ai/useAiSettings";

provideAiSettings();
</script>
