<template>
  <!-- 管理模式开关行：图标 + 标题 + 说明 + 开关 -->
  <div class="manage-switch-row row items-center no-wrap">
    <q-icon :name="icon" size="20px" class="manage-switch-icon" />
    <div class="col">
      <div class="manage-switch-label">{{ label }}</div>
      <div class="manage-switch-hint">{{ hint }}</div>
    </div>
    <q-toggle
      :model-value="modelValue"
      :color="color"
      dense
      @update:model-value="emit('update:modelValue', Boolean($event))"
    />
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    modelValue: boolean;
    icon: string;
    label: string;
    hint?: string;
    color?: string;
  }>(),
  { hint: "", color: "primary" }
);

const emit = defineEmits<{ "update:modelValue": [value: boolean] }>();
</script>

<style scoped lang="scss">
.manage-switch-row {
  gap: 10px;
  padding: 8px 12px;
}

.manage-switch-icon {
  color: #666;
}

.manage-switch-label {
  font-size: 14px;
  color: #333;
  line-height: 1.4;
}

.manage-switch-hint {
  font-size: 11px;
  color: #999;
  line-height: 1.4;
}
</style>
