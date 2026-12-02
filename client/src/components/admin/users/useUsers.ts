// 用户管理面板的共享状态：列表、分页、搜索与增删改。
import { inject, onMounted, provide, ref, type InjectionKey } from "vue";
import { useQuasar } from "quasar";
import { api, describeError } from "../adminShared";

export interface UserItem {
  id: string;
  username: string;
  email: string;
  name: string;
  status: number; // 1 正常 0 禁用
  role: number; // 1 普通 2 管理员
  last_login_at?: string;
}

export interface UserSessionItem {
  token: string;
  ip: string;
  device: string;
  created_at: string;
  expires_at: string;
  expired: boolean;
  current: boolean;
}

export function fmtTime(v: string) {
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return v;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getMonth() + 1}-${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function createUsers() {
  const $q = useQuasar();

  const users = ref<UserItem[]>([]);
  const loading = ref(false);
  const keyword = ref("");
  const page = ref(1);
  const pageSize = 20;
  const total = ref(0);

  async function load(target = page.value) {
    loading.value = true;
    try {
      const params = new URLSearchParams({
        page: String(target),
        page_size: String(pageSize)
      });
      const kw = keyword.value.trim();
      if (kw) params.set("keyword", kw);
      const d = await api(`/api/user/list?${params.toString()}`);
      users.value = Array.isArray(d.list) ? d.list : [];
      total.value = d.total ?? 0;
      page.value = d.page ?? target;
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
    } finally {
      loading.value = false;
    }
  }

  // 角色/状态更新：全量回传 {id, role, status}
  async function patch(
    u: UserItem,
    changes: Partial<Pick<UserItem, "role" | "status">>
  ) {
    const body = { id: u.id, role: u.role, status: u.status, ...changes };
    await api("/api/user/update", { method: "POST", body });
    Object.assign(u, changes);
  }

  async function toggleStatus(u: UserItem, on: boolean) {
    try {
      await patch(u, { status: on ? 1 : 0 });
      $q.notify({ message: on ? "已启用" : "已禁用", color: "positive" });
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
      await load();
    }
  }

  async function toggleRole(u: UserItem) {
    try {
      await patch(u, { role: u.role === 2 ? 1 : 2 });
      $q.notify({ message: "角色已更新", color: "positive" });
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
      await load();
    }
  }

  function remove(u: UserItem) {
    $q.dialog({
      title: "删除用户",
      message: `确定删除「${u.username}」？其登录会话会立即失效。`,
      cancel: true
    }).onOk(async () => {
      try {
        await api("/api/user/delete", { method: "POST", body: { id: u.id } });
        $q.notify({ message: "已删除", color: "positive" });
        await load();
      } catch (e) {
        $q.notify({ message: describeError(e), color: "negative" });
      }
    });
  }

  onMounted(() => void load(1));

  return {
    users,
    loading,
    keyword,
    page,
    pageSize,
    total,
    load,
    toggleStatus,
    toggleRole,
    remove
  };
}

export type UsersStore = ReturnType<typeof createUsers>;

const usersKey: InjectionKey<UsersStore> = Symbol("admin-users");

export function provideUsers(): UsersStore {
  const store = createUsers();
  provide(usersKey, store);
  return store;
}

export function useUsers(): UsersStore {
  const store = inject(usersKey);
  if (!store) throw new Error("useUsers 需在 AdminUsersPanel 内使用");
  return store;
}
