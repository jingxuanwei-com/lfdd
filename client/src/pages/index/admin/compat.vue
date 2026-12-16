<template>
  <!-- 兼容设置：影响全局布局的开关（目前为底部安全区兼容） -->
  <div class="compat-page">
    <admin-compat-panel />
  </div>
</template>

<script setup lang="ts">
import AdminCompatPanel from "@/components/admin/compat/AdminCompatPanel.vue";
</script>

<style scoped lang="scss">
.compat-page {
  max-width: 720px;
}
</style>
