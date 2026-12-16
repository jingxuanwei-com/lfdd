<template>
  <!-- 管理模式入口：位置由页面决定，这里只管按钮本身 -->
  <q-btn
    round
    unelevated
    size="md"
    :color="active ? 'primary' : 'grey-8'"
    :icon="active ? 'close' : 'edit'"
    aria-label="管理模式"
    class="goods-manage-fab"
    @click="emit('click')"
  />
</template>

<script setup lang="ts">
defineProps<{ active: boolean }>();

const emit = defineEmits<{ click: [] }>();
</script>

<style scoped lang="scss">
.goods-manage-fab {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);
  opacity: 0.92;

  &:hover {
    opacity: 1;
  }
}
</style>
