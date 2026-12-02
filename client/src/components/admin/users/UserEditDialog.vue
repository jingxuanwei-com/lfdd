<template>
  <q-dialog v-model="show">
    <q-card style="width: 420px; max-width: 95vw">
      <q-card-section class="text-h6">编辑用户</q-card-section>
      <q-card-section class="column q-gutter-sm q-pt-none">
        <q-input
          v-model="form.username"
          outlined
          dense
          label="用户名"
          autofocus
        />
        <q-input
          v-model="form.email"
          outlined
          dense
          type="email"
          label="邮箱"
          hint="邮箱也可用于登录"
        />
        <q-input
          v-model="form.password"
          outlined
          dense
          label="新密码"
          type="password"
          hint="留空则不修改密码；修改后该用户的其他登录会失效"
        />
      </q-card-section>
      <q-card-actions align="right">
        <q-btn flat label="取消" v-close-popup />
        <q-btn color="primary" label="保存" :loading="busy" @click="save" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { reactive, ref } from "vue";
import { useQuasar } from "quasar";
import { api, describeError, useAdminShared } from "../adminShared";
import { useUsers, type UserItem } from "./useUsers";

const $q = useQuasar();
const { load } = useUsers();
const { loadMe } = useAdminShared();

const show = ref(false);
const busy = ref(false);
const form = reactive({ id: "", username: "", email: "", password: "" });

function open(u: UserItem) {
  form.id = u.id;
  form.username = u.username;
  form.email = u.email;
  form.password = "";
  show.value = true;
}

async function save() {
  const username = form.username.trim();
  if (!username) {
    $q.notify({ message: "用户名不能为空", color: "negative" });
    return;
  }
  const email = form.email.trim();
  if (!email || !email.includes("@")) {
    $q.notify({ message: "请输入正确的邮箱", color: "negative" });
    return;
  }
  if (form.password && form.password.length < 8) {
    $q.notify({ message: "密码长度至少 8 位", color: "negative" });
    return;
  }
  const body: Record<string, unknown> = { id: form.id, username, email };
  if (form.password) body.password = form.password;

  busy.value = true;
  try {
    await api("/api/user/update-info", { method: "POST", body });
    $q.notify({
      message: form.password ? "已保存，该用户的旧登录已失效" : "已保存",
      color: "positive"
    });
    show.value = false;
    await load();
    await loadMe(); // 改的是自己时同步刷新页面上显示的用户名/邮箱
  } catch (e) {
    $q.notify({ message: describeError(e), color: "negative" });
  } finally {
    busy.value = false;
  }
}

defineExpose({ open });
</script>
