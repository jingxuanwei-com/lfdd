<template>
  <!-- 分类管理弹窗：新增、重命名、删除；顺序调整走左侧分类拖拽 -->
  <q-dialog v-model="show" @show="load">
    <q-card class="category-dlg">
      <q-card-section class="row items-center justify-between">
        <div class="text-subtitle1">分类管理</div>
        <q-btn flat round dense icon="close" @click="show = false" />
      </q-card-section>

      <q-card-section class="q-pt-none">
        <div class="row no-wrap items-center q-gutter-xs q-mb-sm">
          <q-input
            v-model="newName"
            dense
            outlined
            class="col"
            placeholder="新分类名称"
            @keyup.enter="create"
          />
          <q-btn
            color="primary"
            unelevated
            dense
            no-caps
            icon="add"
            label="添加"
            :loading="saving"
            @click="create"
          />
        </div>

        <q-list v-if="list.length" separator class="category-list">
          <q-item v-for="m in list" :key="m.id" dense>
            <q-item-section class="ellipsis">{{ m.name }}</q-item-section>
            <q-item-section side>
              <div class="row no-wrap">
                <q-btn
                  flat
                  round
                  dense
                  size="sm"
                  icon="edit"
                  aria-label="重命名"
                  @click="rename(m)"
                />
                <q-btn
                  flat
                  round
                  dense
                  size="sm"
                  color="negative"
                  icon="delete"
                  aria-label="删除"
                  @click="remove(m)"
                />
              </div>
            </q-item-section>
          </q-item>
        </q-list>
        <div v-else class="text-caption text-grey-6 q-py-sm">
          暂无分类，先在上方添加一个
        </div>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useQuasar } from "quasar";
import { api, describeError, type SidebarMenu } from "@/components/admin/adminShared";

const emit = defineEmits<{ saved: [] }>();

const $q = useQuasar();

const show = ref(false);
const saving = ref(false);
const newName = ref("");
const list = ref<SidebarMenu[]>([]);

function open() {
  show.value = true;
}

async function load() {
  try {
    const data = await api("/api/goods/sidebar");
    list.value = Array.isArray(data.menus) ? data.menus : [];
  } catch (e) {
    $q.notify({ message: describeError(e), color: "negative" });
  }
}

// 分类变更后：刷新本弹窗列表 + 通知外部分类/商品同步刷新
async function afterChange() {
  await load();
  emit("saved");
}

async function create() {
  const name = newName.value.trim();
  if (!name) return;
  saving.value = true;
  try {
    await api("/api/menu/create", {
      method: "POST",
      body: { name, sort: list.value.length }
    });
    newName.value = "";
    $q.notify({ message: "已添加分类", color: "positive" });
    await afterChange();
  } catch (e) {
    $q.notify({ message: describeError(e), color: "negative" });
  } finally {
    saving.value = false;
  }
}

function rename(m: SidebarMenu) {
  $q.dialog({
    title: "重命名分类",
    prompt: { model: m.name, type: "text" },
    cancel: true,
    persistent: true
  }).onOk(async (val: string) => {
    const name = String(val || "").trim();
    if (!name || name === m.name) return;
    try {
      await api("/api/menu/update", {
        method: "POST",
        body: { id: m.id, name }
      });
      $q.notify({ message: "已保存", color: "positive" });
      await afterChange();
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
    }
  });
}

function remove(m: SidebarMenu) {
  $q.dialog({
    title: "删除分类",
    message: `确定删除「${m.name}」？分类下还有商品时无法删除。`,
    cancel: true
  }).onOk(async () => {
    try {
      await api("/api/menu/delete", { method: "POST", body: { id: m.id } });
      $q.notify({ message: "已删除", color: "positive" });
      await afterChange();
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
    }
  });
}

defineExpose({ open });
</script>

<style scoped lang="scss">
.category-dlg {
  width: 340px;
  max-width: 95vw;
}

.category-list {
  max-height: 50vh;
  overflow-y: auto;
}
</style>
