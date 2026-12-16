<template>
  <q-item class="access-token-item">
    <q-item-section>
      <q-item-label
        class="ellipsis"
        :class="{ 'text-grey-5': store.isExpired(token) }"
        style="font-family: monospace"
      >
        {{ token.token }}
      </q-item-label>
      <q-item-label caption class="row items-center">
        <span>有效期：{{ store.expireText(token) }}</span>
        <!-- 剩余时间徽标：剩 X 天 Y 小时 / 已过期，颜色随紧急程度变化 -->
        <q-badge
          class="q-ml-xs"
          :color="store.remainColor(token)"
          :label="store.remainText(token)"
        />
      </q-item-label>
    </q-item-section>
    <q-item-section side>
      <div class="row q-gutter-xs">
        <q-btn
          flat
          dense
          icon="link"
          @click="store.copy(store.accessUrl(token.token))"
        >
          <q-tooltip>复制访问链接</q-tooltip>
        </q-btn>
        <q-btn flat dense icon="qr_code" @click="emit('qr', token)">
          <q-tooltip>生成二维码</q-tooltip>
        </q-btn>
        <q-btn flat dense icon="print" @click="emit('print', token)">
          <q-tooltip>用小票机打印二维码</q-tooltip>
        </q-btn>
        <q-btn
          flat
          dense
          color="negative"
          icon="delete"
          @click="store.remove(token)"
        >
          <q-tooltip>删除</q-tooltip>
        </q-btn>
      </div>
    </q-item-section>
  </q-item>
</template>

<script setup lang="ts">
import { useAccessTokens, type AccessTokenItem } from "./useAccessTokens";

defineProps<{ token: AccessTokenItem }>();
const emit = defineEmits<{
  qr: [token: AccessTokenItem];
  print: [token: AccessTokenItem];
}>();

const store = useAccessTokens();
</script>

<style scoped lang="scss">
@media (max-width: 599px) {
  /* 小屏：令牌文本换行显示，操作按钮保持在右侧 */
  .access-token-item :deep(.q-item__label.ellipsis) {
    white-space: normal;
    word-break: break-all;
    font-size: 12px;
  }

  .access-token-item :deep(.q-item__section--side) {
    padding-left: 4px;
  }
}
</style>
