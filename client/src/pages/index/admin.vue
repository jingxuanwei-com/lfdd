<template>
  <q-page class="q-pa-md admin-page">
    <!-- ================= 未登录：只显示登录，登录后自动进入对应管理页 ================= -->
    <div v-if="!token" class="login-center">
      <admin-login />
    </div>

    <!-- ================= 已登录：管理壳（标题 + 路由页签 + 子页面） ================= -->
    <div v-else class="admin-wrap">
      <div class="row items-center q-mb-sm">
        <div class="text-h6">管理</div>
        <q-space />
        <q-btn
          flat
          dense
          color="negative"
          icon="logout"
          label="退出登录"
          @click="logout"
        />
      </div>

      <q-tabs
        dense
        class="text-grey-7"
        active-color="primary"
        indicator-color="primary"
        align="justify"
        narrow-indicator
      >
        <q-route-tab
          v-if="isAdmin"
          to="/admin/goods"
          label="商品管理"
          icon="inventory_2"
        />
        <q-route-tab
          v-if="isAdmin"
          to="/admin/menus"
          label="分类管理"
          icon="category"
        />
        <q-route-tab to="/admin/printers" label="设备管理" icon="print" />
        <q-route-tab
          v-if="isAdmin"
          to="/admin/users"
          label="用户管理"
          icon="people"
        />
        <q-route-tab
          v-if="isAdmin"
          to="/admin/ai"
          label="AI 设置"
          icon="smart_toy"
        />
        <q-route-tab
          v-if="isAdmin"
          to="/admin/access"
          label="访问管理"
          icon="vpn_key"
        />
        <q-route-tab
          v-if="isAdmin"
          to="/admin/compat"
          label="兼容设置"
          icon="tune"
        />
      </q-tabs>
      <q-separator />

      <router-view />
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { watch } from "vue";
import { useQuasar } from "quasar";
import { useRoute, useRouter } from "vue-router";
import { authToken, markLoggedOut, setAuthToken } from "@/utils/guest";
import {
  api,
  describeError,
  useAdminShared
} from "@/components/admin/adminShared";
import AdminLogin from "@/components/admin/AdminLogin.vue";

// 仅管理员可进入的管理页；其余用户只能进设备管理
const ADMIN_ONLY = [
  "/admin/goods",
  "/admin/menus",
  "/admin/users",
  "/admin/ai",
  "/admin/access",
  "/admin/compat"
];

const $q = useQuasar();
const route = useRoute();
const router = useRouter();

// 登录 token 统一放在 utils/guest 的响应式 ref 中，自动轮换后本页即时生效
const token = authToken;
const { isAdmin, loadMe, loadMenus, resetAdmin } = useAdminShared();

async function logout() {
  try {
    await api("/api/auth/logout", { method: "POST" });
  } catch {
    // token 已失效也照常退出
  }
  setAuthToken("");
  markLoggedOut();
  resetAdmin();
  void router.replace("/admin");
}

// 已登录后校正落点：停在 /admin 就进第一个可见页；普通用户访问管理员页回设备管理
function ensureRoute() {
  if (!token.value) return;
  if (route.path === "/admin") {
    void router.replace(isAdmin.value ? "/admin/goods" : "/admin/printers");
    return;
  }
  if (!isAdmin.value && ADMIN_ONLY.includes(route.path)) {
    void router.replace("/admin/printers");
  }
}

// 初始已登录或登录成功后（token 由空变非空），加载当前用户与分类
watch(
  token,
  async v => {
    if (!v) return;
    try {
      await loadMe();
      await loadMenus();
      ensureRoute();
    } catch (e) {
      // 401 时 token 已被清理，静默回到登录页；其他错误提示
      if (token.value) {
        $q.notify({ message: describeError(e), color: "negative" });
      }
    }
  },
  { immediate: true }
);

// 权限加载完成或切换页签时再校正一次（避免普通用户停留在管理员页）
watch(isAdmin, ensureRoute);
watch(() => route.path, ensureRoute);
</script>

<style scoped lang="scss">
.admin-wrap {
  width: 100%;
  max-width: 960px;
  margin: 0 auto;
}

/* 登录卡片由本页负责居中 */
.login-center {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 60vh;
}

@media (max-width: 599px) {
  /* 小屏：压缩页面留白 */
  .admin-page {
    padding: 12px !important;
  }
}
</style>
