<template>
  <q-dialog v-model="show">
    <q-card style="width: 520px; max-width: 95vw">
      <q-card-section class="text-h6">
        设备管理 · {{ user ? user.username : "" }}
      </q-card-section>
      <q-card-section class="q-pt-none">
        <div v-if="loading" class="text-grey-6">加载中…</div>
        <div v-else-if="sessions.length === 0" class="text-grey-6">
          该用户暂无登录会话。
        </div>
        <q-list v-else separator>
          <q-item v-for="s in sessions" :key="s.token">
            <q-item-section>
              <q-item-label>
                {{ s.device || "未知设备" }}
                <q-badge
                  v-if="s.current"
                  color="orange"
                  label="当前会话"
                  class="q-ml-xs"
                />
                <q-badge
                  v-if="s.expired"
                  color="grey-6"
                  label="已过期"
                  class="q-ml-xs"
                />
              </q-item-label>
              <q-item-label caption>
                IP {{ s.ip || "未知" }} · 登录 {{ fmtTime(s.created_at) }} ·
                过期
                {{ fmtTime(s.expires_at) }}
              </q-item-label>
            </q-item-section>
            <q-item-section side>
              <q-btn
                dense
                flat
                color="negative"
                label="踢下线"
                :disable="s.current || s.expired"
                @click="kick(s)"
              />
            </q-item-section>
          </q-item>
        </q-list>
      </q-card-section>
      <q-card-actions align="right">
        <q-btn flat label="关闭" v-close-popup />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useQuasar } from "quasar";
import { api, describeError } from "../adminShared";
import { fmtTime, type UserItem, type UserSessionItem } from "./useUsers";

const $q = useQuasar();

const show = ref(false);
const loading = ref(false);
const user = ref<UserItem | null>(null);
const sessions = ref<UserSessionItem[]>([]);

async function open(u: UserItem) {
  user.value = u;
  sessions.value = [];
  show.value = true;
  loading.value = true;
  try {
    const d = await api(
      `/api/user/sessions?user_id=${encodeURIComponent(u.id)}`
    );
    sessions.value = Array.isArray(d.list) ? d.list : [];
  } catch (e) {
    $q.notify({ message: describeError(e), color: "negative" });
  } finally {
    loading.value = false;
  }
}

function kick(s: UserSessionItem) {
  const u = user.value;
  if (!u) return;
  $q.dialog({
    title: "踢下线",
    message: `确定让「${s.device || "未知设备"}」退出登录？`,
    cancel: true
  }).onOk(async () => {
    try {
      await api("/api/user/kick", {
        method: "POST",
        body: { user_id: u.id, token: s.token }
      });
      $q.notify({ message: "已踢下线", color: "positive" });
      await open(u);
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
    }
  });
}

defineExpose({ open });
</script>
