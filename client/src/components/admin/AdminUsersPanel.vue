<template>
  <div>
    <UsersToolbar class="q-mb-xs" @add="addDlg?.open()" />

    <div v-if="loading" class="text-grey-6 q-pa-md">加载中…</div>
    <div v-else-if="users.length === 0" class="text-grey-6 q-pa-md">
      没有匹配的用户。
    </div>
    <q-list v-else separator>
      <UserRow
        v-for="u in users"
        :key="u.id"
        :user="u"
        :me-id="meId"
        @edit="editDlg?.open($event)"
        @devices="devDlg?.open($event)"
      />
    </q-list>

    <UserPager class="q-mt-sm" />

    <UserAddDialog ref="addDlg" />
    <UserEditDialog ref="editDlg" />
    <UserSessionsDialog ref="devDlg" />
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useAdminShared } from "./adminShared";
import UserAddDialog from "./users/UserAddDialog.vue";
import UserEditDialog from "./users/UserEditDialog.vue";
import UserRow from "./users/UserRow.vue";
import UserPager from "./users/UserPager.vue";
import UserSessionsDialog from "./users/UserSessionsDialog.vue";
import UsersToolbar from "./users/UsersToolbar.vue";
import { provideUsers } from "./users/useUsers";

const usersStore = provideUsers();

const { meId } = useAdminShared();
const { users, loading } = usersStore;

const addDlg = ref<InstanceType<typeof UserAddDialog> | null>(null);
const editDlg = ref<InstanceType<typeof UserEditDialog> | null>(null);
const devDlg = ref<InstanceType<typeof UserSessionsDialog> | null>(null);
</script>
