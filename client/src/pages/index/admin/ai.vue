<template>
  <!-- AI 设置：栏宽由页面决定 -->
  <admin-ai-panel class="q-pt-sm panel-mid" />
</template>

<script setup lang="ts">
import AdminAiPanel from "@/components/admin/AdminAiPanel.vue";
</script>

<style scoped lang="scss">
.panel-mid {
  max-width: 640px;
}
</style>
