<template>
  <q-dialog v-model="show">
    <q-card style="width: 300px; max-width: 95vw">
      <q-card-section class="text-subtitle1">
        {{ form.id ? "编辑分类" : "新建分类" }}
      </q-card-section>
      <q-card-section>
        <q-input
          v-model="form.name"
          label="分类名称"
          outlined
          dense
          autofocus
          @keyup.enter="save"
        />
      </q-card-section>
      <q-card-actions align="right">
        <q-btn flat label="取消" v-close-popup />
        <q-btn color="primary" label="保存" :loading="saving" @click="save" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { reactive, ref } from "vue";
import { useQuasar } from "quasar";
import {
  api,
  describeError,
  useAdminShared,
  type SidebarMenu
} from "../adminShared";

const $q = useQuasar();
const { menus, loadMenus } = useAdminShared();

const show = ref(false);
const saving = ref(false);
const form = reactive({ id: "", name: "" });

function open(m?: SidebarMenu) {
  form.id = m?.id ?? "";
  form.name = m?.name ?? "";
  show.value = true;
}

async function save() {
  const name = form.name.trim();
  if (!name) {
    $q.notify({ message: "请输入分类名称", color: "negative" });
    return;
  }
  saving.value = true;
  try {
    if (form.id) {
      await api("/api/menu/update", {
        method: "POST",
        body: { id: form.id, name }
      });
    } else {
      await api("/api/menu/create", {
        method: "POST",
        body: { name, sort: menus.value.length }
      });
    }
    $q.notify({ message: "保存成功", color: "positive" });
    show.value = false;
    await loadMenus();
  } catch (e) {
    $q.notify({ message: describeError(e), color: "negative" });
  } finally {
    saving.value = false;
  }
}

defineExpose({ open });
</script>
