<template>
  <q-page class="q-pa-md admin-page">
    <!-- ================= 未登录：登录（注册已关闭，初始账号见服务端启动日志） ================= -->
    <div v-if="!token" class="login-center">
      <admin-login />
    </div>

    <!-- ================= 已登录：管理界面 ================= -->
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
        v-model="tab"
        dense
        class="text-grey-7"
        active-color="primary"
        indicator-color="primary"
        align="justify"
        narrow-indicator
      >
        <q-tab
          v-if="isAdmin"
          name="goods"
          label="商品管理"
          icon="inventory_2"
        />
        <q-tab v-if="isAdmin" name="menus" label="分类管理" icon="category" />
        <q-tab name="print" label="设备管理" icon="print" />
        <q-tab v-if="isAdmin" name="users" label="用户管理" icon="people" />
        <q-tab v-if="isAdmin" name="ai" label="AI 设置" icon="smart_toy" />
        <q-tab v-if="isAdmin" name="access" label="访问管理" icon="vpn_key" />
      </q-tabs>
      <q-separator />

      <q-tab-panels v-model="tab" animated class="bg-transparent">
        <q-tab-panel name="goods" class="q-pa-none q-pt-sm">
          <admin-goods-panel />
        </q-tab-panel>
        <q-tab-panel name="menus" class="q-pa-none q-pt-sm">
          <admin-menus-panel />
        </q-tab-panel>
        <q-tab-panel name="print" class="q-pa-none q-pt-sm">
          <admin-printers-panel />
        </q-tab-panel>
        <q-tab-panel name="users" class="q-pa-none q-pt-sm">
          <admin-users-panel />
        </q-tab-panel>
        <q-tab-panel name="ai" class="q-pa-none q-pt-sm">
          <admin-ai-panel class="panel-mid" />
        </q-tab-panel>
        <q-tab-panel name="access" class="q-pa-none q-pt-sm">
          <admin-access-panel class="panel-wide" />
        </q-tab-panel>
      </q-tab-panels>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import { useQuasar } from "quasar";
import { authToken, markLoggedOut, setAuthToken } from "@/utils/guest";
import {
  api,
  describeError,
  useAdminShared
} from "@/components/admin/adminShared";
import AdminLogin from "@/components/admin/AdminLogin.vue";
import AdminGoodsPanel from "@/components/admin/AdminGoodsPanel.vue";
import AdminMenusPanel from "@/components/admin/AdminMenusPanel.vue";
import AdminPrintersPanel from "@/components/admin/AdminPrintersPanel.vue";
import AdminUsersPanel from "@/components/admin/AdminUsersPanel.vue";
import AdminAiPanel from "@/components/admin/AdminAiPanel.vue";
import AdminAccessPanel from "@/components/admin/AdminAccessPanel.vue";

const $q = useQuasar();

// 登录 token 统一放在 utils/guest 的响应式 ref 中，自动轮换后本页即时生效
const token = authToken;
const tab = ref("goods");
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
  tab.value = "goods";
}

// 非管理员看不到商品/分类/用户/AI/访问管理页签，若正停在这些页签则落到「设备管理」
function correctTab() {
  if (
    !isAdmin.value &&
    ["goods", "menus", "users", "ai", "access"].includes(tab.value)
  ) {
    tab.value = "print";
  }
}

// 初始已登录或登录成功后（token 由空变非空），加载当前用户与分类
watch(
  token,
  async v => {
    if (!v) return;
    try {
      await loadMe();
      correctTab();
      await loadMenus();
    } catch (e) {
      // 401 时 token 已被清理，静默回到登录页；其他错误提示
      if (token.value) {
        $q.notify({ message: describeError(e), color: "negative" });
      }
    }
  },
  { immediate: true }
);
</script>

<style scoped lang="scss">
.admin-wrap {
  width: 100%;
  max-width: 960px;
  margin: 0 auto;
}

/* 各面板自身不带宽度，这里统一定义栏宽 */
.panel-mid {
  max-width: 640px;
}

.panel-wide {
  max-width: 720px;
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
