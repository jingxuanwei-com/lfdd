<template>
  <q-item>
    <q-item-section avatar>
      <q-avatar color="primary" text-color="white" size="38px">
        {{ (user.name || user.username).charAt(0).toUpperCase() }}
      </q-avatar>
    </q-item-section>
    <q-item-section>
      <q-item-label class="text-weight-medium ellipsis">
        {{ user.name || user.username }}
        <q-badge
          v-if="user.id === meId"
          color="orange"
          label="我"
          class="q-ml-xs"
        />
        <q-badge
          :color="user.role === 2 ? 'purple' : 'grey-5'"
          :label="user.role === 2 ? '管理员' : '普通用户'"
          class="q-ml-xs"
        />
      </q-item-label>
      <q-item-label caption class="ellipsis">
        {{ user.username }} · {{ user.email }}
        <span v-if="user.last_login_at" class="gt-xs">
          · 最近登录 {{ fmtTime(user.last_login_at) }}
        </span>
      </q-item-label>
    </q-item-section>
    <!-- 操作区：竖排两行图标，避免手机上一行排不下 -->
    <q-item-section side>
      <div class="column items-end q-gutter-xs">
        <div class="row no-wrap items-center q-gutter-xs">
          <q-toggle
            :model-value="user.status === 1"
            dense
            :color="user.status === 1 ? 'positive' : 'negative'"
            :title="user.status === 1 ? '点击禁用' : '点击启用'"
            @update:model-value="(v: boolean) => toggleStatus(user, v)"
          />
          <q-btn
            dense
            flat
            round
            icon="admin_panel_settings"
            :color="user.role === 2 ? 'purple' : 'grey-6'"
            :title="
              user.role === 2 ? '当前是管理员，点击设为普通' : '点击设为管理员'
            "
            @click="toggleRole(user)"
          />
        </div>
        <div class="row no-wrap items-center q-gutter-xs">
          <q-btn
            dense
            flat
            round
            icon="edit"
            title="编辑用户名 / 密码"
            @click="emit('edit', user)"
          />
          <q-btn
            dense
            flat
            round
            icon="devices"
            title="设备管理"
            @click="emit('devices', user)"
          />
          <q-btn
            dense
            flat
            round
            icon="delete"
            color="negative"
            title="删除用户"
            :disable="user.id === meId"
            @click="remove(user)"
          />
        </div>
      </div>
    </q-item-section>
  </q-item>
</template>

<script setup lang="ts">
import { fmtTime, useUsers, type UserItem } from "./useUsers";

defineProps<{ user: UserItem; meId: string }>();
const emit = defineEmits<{
  edit: [user: UserItem];
  devices: [user: UserItem];
}>();

const { toggleStatus, toggleRole, remove } = useUsers();
</script>
