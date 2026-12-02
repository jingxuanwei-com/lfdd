<template>
  <q-card flat bordered>
    <q-card-section class="row items-center">
      <div class="text-subtitle1">访问令牌</div>
      <q-space />
      <q-btn
        v-if="expiredCount > 0"
        flat
        dense
        color="negative"
        icon="cleaning_services"
        :label="`清理失效 (${expiredCount})`"
        :loading="clearing"
        class="q-mr-xs"
        @click="clearExpired"
      />
      <q-btn
        color="primary"
        icon="add"
        label="添加令牌"
        unelevated
        dense
        @click="emit('create')"
      />
    </q-card-section>
    <q-card-section class="q-pt-none">
      <q-list v-if="tokens.length > 0" separator>
        <AccessTokenRow
          v-for="t in tokens"
          :key="t.id"
          :token="t"
          @qr="emit('qr', $event)"
          @print="emit('print', $event)"
        />
      </q-list>
      <div v-else class="text-caption text-grey-6">
        暂无令牌。添加后把生成的链接发给需要访问的人。
      </div>
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import AccessTokenRow from "./AccessTokenRow.vue";
import { useAccessTokens, type AccessTokenItem } from "./useAccessTokens";

const emit = defineEmits<{
  create: [];
  qr: [token: AccessTokenItem];
  print: [token: AccessTokenItem];
}>();

const store = useAccessTokens();
const { tokens, expiredCount, clearing, clearExpired } = store;
</script>
