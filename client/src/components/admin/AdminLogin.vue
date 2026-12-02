<template>
  <q-card style="width: 360px; max-width: 95vw">
    <q-card-section class="text-h6">登录</q-card-section>
    <q-card-section class="column q-gutter-sm q-pt-none">
      <q-input
        v-model="account"
        label="账号（用户名 / 邮箱）"
        outlined
        dense
        autofocus
      />
      <q-input
        v-model="password"
        label="密码"
        type="password"
        outlined
        dense
        @keyup.enter="submitAuth"
      />
      <div v-if="authError" class="text-negative text-caption">{{
        authError
      }}</div>
      <q-btn
        color="primary"
        label="登录"
        :loading="authBusy"
        @click="submitAuth"
      />
      <div class="text-caption text-grey-6">
        初始账号与密码见服务端启动日志
      </div>
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { clearGuestIdentity, markLoggedIn, setAuthToken } from "@/utils/guest";
import { api, describeError } from "./adminShared";

const account = ref("");
const password = ref("");
const authBusy = ref(false);
const authError = ref("");

function setToken(t: string) {
  setAuthToken(t);
  // 登录后忽略并清掉游客身份（后端登录时已作废该身份）
  clearGuestIdentity();
  markLoggedIn();
}

async function submitAuth() {
  authError.value = "";
  authBusy.value = true;
  try {
    const data = await api("/api/auth/login", {
      method: "POST",
      body: { account: account.value.trim(), password: password.value }
    });
    setToken(data.token);
    password.value = "";
  } catch (e) {
    authError.value = describeError(e);
  } finally {
    authBusy.value = false;
  }
}
</script>
