// 管理页共享逻辑：登录态、分类、当前用户等跨面板状态。
// 各面板拆分到 components/admin/ 后，通过这里的模块级单例共享同一份响应式状态。
import { computed, ref } from "vue";
import { getToken, markLoggedOut, setAuthToken } from "@/utils/guest";

export interface SidebarMenu {
  id: string;
  name: string;
}

export interface MeInfo {
  id: string;
  username: string;
  name: string;
  role: number; // 1 普通 2 管理员
  status: number;
}

export function describeError(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

// 统一请求：自动带 Bearer token，401 时清理登录态
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function api(
  path: string,
  opts: { method?: string; body?: unknown } = {}
): Promise<any> {
  // 每次请求读取当前 token（可能已被自动轮换）
  const bearer = getToken();
  const res = await fetch(path, {
    method: opts.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(bearer ? { Authorization: `Bearer ${bearer}` } : {})
    },
    ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {})
  });

  if (res.status === 401) {
    setAuthToken("");
    markLoggedOut();
    throw new Error("登录已过期，请重新登录");
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `请求失败（${res.status}）`);
  }
  return data;
}

// ================= 跨面板共享状态（模块级单例） =================
const menus = ref<SidebarMenu[]>([]);
const filterMenu = ref("0");
const meId = ref("");
const isAdmin = ref(false);

const menuOptions = computed(() =>
  menus.value.map(m => ({ label: m.name, value: m.id }))
);
const menuFilterOptions = computed(() => [
  { label: "全部分类", value: "0" },
  ...menuOptions.value
]);

function menuName(id: string) {
  return menus.value.find(m => m.id === id)?.name ?? "-";
}

async function loadMenus() {
  const data = await api("/api/goods/sidebar");
  menus.value = Array.isArray(data.menus) ? data.menus : [];
}

async function loadMe() {
  try {
    const d: MeInfo = await api("/api/user/me");
    meId.value = d.id;
    isAdmin.value = d.role === 2;
  } catch {
    isAdmin.value = false;
  }
}

// 退出登录时清空共享状态（各面板局部状态随组件卸载一并销毁）
function resetAdmin() {
  menus.value = [];
  filterMenu.value = "0";
  meId.value = "";
  isAdmin.value = false;
}

export function useAdminShared() {
  return {
    menus,
    filterMenu,
    meId,
    isAdmin,
    menuOptions,
    menuFilterOptions,
    menuName,
    loadMenus,
    loadMe,
    resetAdmin
  };
}
