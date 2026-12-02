<template>
  <q-dialog v-model="show">
    <q-card style="width: 420px; max-width: 95vw">
      <q-card-section class="text-h6">添加用户</q-card-section>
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
          label="邮箱"
          type="email"
        />
        <q-input
          v-model="form.password"
          outlined
          dense
          label="密码"
          type="password"
          hint="至少 8 位"
        />
        <q-select
          v-model="form.role"
          :options="ROLE_OPTIONS"
          outlined
          dense
          label="角色"
          emit-value
          map-options
        />
      </q-card-section>
      <q-card-actions align="right">
        <q-btn flat label="取消" v-close-popup />
        <q-btn color="primary" label="创建" :loading="busy" @click="save" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { reactive, ref } from "vue";
import { useQuasar } from "quasar";
import { api, describeError } from "../adminShared";
import { useUsers } from "./useUsers";

const ROLE_OPTIONS = [
  { label: "普通用户", value: 1 },
  { label: "管理员", value: 2 }
];

const $q = useQuasar();
const { load } = useUsers();

const show = ref(false);
const busy = ref(false);
const form = reactive({ username: "", email: "", password: "", role: 1 });

function open() {
  form.username = "";
  form.email = "";
  form.password = "";
  form.role = 1;
  show.value = true;
}

async function save() {
  const username = form.username.trim();
  const email = form.email.trim();
  if (!username) {
    $q.notify({ message: "用户名不能为空", color: "negative" });
    return;
  }
  if (!email) {
    $q.notify({ message: "邮箱不能为空", color: "negative" });
    return;
  }
  if (form.password.length < 8) {
    $q.notify({ message: "密码长度至少 8 位", color: "negative" });
    return;
  }
  busy.value = true;
  try {
    await api("/api/user/create", {
      method: "POST",
      body: { username, email, password: form.password, role: form.role }
    });
    $q.notify({ message: "用户已创建", color: "positive" });
    show.value = false;
    await load(1);
  } catch (e) {
    $q.notify({ message: describeError(e), color: "negative" });
  } finally {
    busy.value = false;
  }
}

defineExpose({ open });
</script>
