<template>
  <!-- 访问管理：栏宽由页面决定 -->
  <admin-access-panel class="q-pt-sm panel-wide" />
</template>

<script setup lang="ts">
import AdminAccessPanel from "@/components/admin/AdminAccessPanel.vue";
</script>

<style scoped lang="scss">
.panel-wide {
  max-width: 720px;
}
</style>
