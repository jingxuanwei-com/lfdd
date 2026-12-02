<template>
  <q-dialog v-model="show">
    <q-card class="token-dlg" style="width: 460px; max-width: 95vw">
      <q-card-section class="text-h6 token-dlg-head"
        >添加访问令牌</q-card-section
      >
      <q-card-section class="column q-gutter-sm q-pt-none">
        <template v-if="!newUrl">
          <q-select
            v-model="expireHours"
            :options="ACCESS_EXPIRE_OPTIONS"
            label="有效期"
            outlined
            dense
            emit-value
            map-options
          />
          <div class="text-caption text-grey-7">
            令牌过期后自动失效，也可随时在本页删除。
          </div>
        </template>
        <template v-else>
          <div class="text-caption text-grey-7">
            令牌已生成，复制下面的链接分享给对方（链接中的 access
            参数即访问凭证）：
          </div>
          <q-input
            :model-value="newUrl"
            type="textarea"
            readonly
            outlined
            autogrow
            :input-style="{ fontFamily: 'monospace', fontSize: '13px' }"
          />
          <div class="row token-dlg-actions">
            <q-btn
              color="primary"
              label="复制链接"
              unelevated
              @click="copy(newUrl)"
            />
            <q-btn flat label="关闭" @click="show = false" />
          </div>
        </template>
      </q-card-section>
      <q-card-actions v-if="!newUrl" align="right">
        <q-btn flat label="取消" v-close-popup />
        <q-btn
          color="primary"
          label="生成令牌"
          unelevated
          :loading="creating"
          @click="submit"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useQuasar } from "quasar";
import { describeError } from "../adminShared";
import { ACCESS_EXPIRE_OPTIONS, useAccessTokens } from "./useAccessTokens";

const $q = useQuasar();
const { create: createToken, creating, copy } = useAccessTokens();

const show = ref(false);
const expireHours = ref(24);
const newUrl = ref("");

function open() {
  expireHours.value = 24;
  newUrl.value = "";
  show.value = true;
}

async function submit() {
  try {
    newUrl.value = await createToken(expireHours.value);
  } catch (e) {
    $q.notify({ message: describeError(e), color: "negative" });
  }
}

defineExpose({ open });
</script>

<style scoped lang="scss">
.token-dlg-actions {
  gap: 8px;
}

/* 长链接输入框：允许在 flex 容器内收缩，避免撑破弹窗 */
.token-dlg :deep(.q-field),
.token-dlg :deep(.q-field__control-container) {
  min-width: 0;
}

.token-dlg :deep(textarea) {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  white-space: pre-wrap;
  word-break: break-all;
}

@media (max-width: 599px) {
  /* 添加令牌弹窗：小屏压缩留白，链接字号缩小，按钮整行便于点按 */
  .token-dlg .q-card__section {
    padding: 12px 14px;
  }

  .token-dlg-head {
    padding-bottom: 4px;
  }

  .token-dlg :deep(textarea) {
    font-size: 12px !important;
  }

  .token-dlg-actions {
    flex-direction: column;
  }

  .token-dlg-actions .q-btn {
    width: 100%;
  }
}
</style>
