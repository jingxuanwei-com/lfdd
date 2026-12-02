<template>
  <div class="qty-stepper row items-center no-wrap" :class="{ large }">
    <q-btn
      round
      dense
      color="primary"
      class="sub-btn"
      :class="{ 'qty-placeholder': hidden }"
      :tabindex="hidden ? -1 : 0"
      aria-label="减少"
      @click="emit('step', -1)"
    >
      <q-icon name="remove" :size="large ? '18px' : '16px'" />
    </q-btn>
    <q-input
      :model-value="qty"
      type="number"
      dense
      borderless
      class="qty-input"
      :class="{ 'qty-placeholder': hidden }"
      :tabindex="hidden ? -1 : 0"
      :aria-hidden="hidden"
      aria-label="修改数量"
      @change="(v: string | number) => emit('input', v)"
    />
    <q-btn
      round
      dense
      color="primary"
      class="add-btn"
      aria-label="增加"
      @click="emit('step', 1)"
    >
      <q-icon name="add" :size="large ? '22px' : '18px'" />
    </q-btn>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{
  qty: number;
  /** 大号按钮（点单卡片用），触屏更好点 */
  large?: boolean;
  /** 数量为 0 时只留「+」，其余隐藏但占位，避免布局跳动 */
  hideWhenEmpty?: boolean;
}>();

const emit = defineEmits<{
  step: [delta: number];
  input: [value: string | number];
}>();

const hidden = computed(() => props.hideWhenEmpty === true && props.qty <= 0);
</script>

<style scoped lang="scss">
.qty-stepper {
  gap: 8px;

  .sub-btn,
  .add-btn {
    width: 30px;
    height: 30px;
  }

  &.large {
    .sub-btn {
      width: 32px;
      height: 32px;
    }

    .add-btn {
      width: 36px;
      height: 36px;
    }
  }
}

/* 隐藏但保留占位，浮现时不会引起位移 */
.qty-placeholder {
  visibility: hidden;
  pointer-events: none;
}

/* 数量输入框：直接改数字（0 = 移除），隐藏数字框 spinner */
.qty-input {
  width: 48px;

  :deep(input) {
    text-align: center;
    font-size: 15px;
    font-weight: 700;
    padding: 0;
    appearance: textfield;
    -moz-appearance: textfield;
  }

  :deep(input::-webkit-outer-spin-button),
  :deep(input::-webkit-inner-spin-button) {
    appearance: none;
    -webkit-appearance: none;
    margin: 0;
  }
}

.large .qty-input :deep(input) {
  color: var(--q-primary);
}
</style>
