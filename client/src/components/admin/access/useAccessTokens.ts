// 访问控制 / 访问令牌的共享状态与接口请求。
// 面板通过 provideAccessTokens() 注入，各子组件用 useAccessTokens() 取用同一份状态。
import {
  computed,
  inject,
  onMounted,
  provide,
  reactive,
  ref,
  type InjectionKey
} from "vue";
import { useQuasar } from "quasar";
import { api, describeError } from "../adminShared";

export interface AccessTokenItem {
  id: string;
  token: string;
  expires_at: string | null;
  created_at: string;
}

export const ACCESS_EXPIRE_OPTIONS = [
  { label: "2 小时", value: 2 },
  { label: "6 小时", value: 6 },
  { label: "12 小时", value: 12 },
  { label: "1 天", value: 24 },
  { label: "7 天", value: 168 },
  { label: "30 天", value: 720 },
  { label: "90 天", value: 2160 },
  { label: "1 年", value: 8760 },
  { label: "永久有效", value: 0 }
];

function isExpired(t: AccessTokenItem) {
  if (!t.expires_at) return false;
  const d = new Date(t.expires_at);
  return !Number.isNaN(d.getTime()) && d.getTime() <= Date.now();
}

function expireText(t: AccessTokenItem) {
  if (!t.expires_at) return "永久有效";
  const d = new Date(t.expires_at);
  if (Number.isNaN(d.getTime())) return "永久有效";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function createAccessTokens() {
  const $q = useQuasar();

  const form = reactive({ allow_direct: true, site_url: "" });
  const tokens = ref<AccessTokenItem[]>([]);
  const saving = ref(false);
  const clearing = ref(false);
  const creating = ref(false);

  const expiredCount = computed(() => tokens.value.filter(isExpired).length);

  // 带令牌的访问链接：优先用配置的网站地址（App 内无法识别站点），留空则用当前地址
  function accessUrl(token: string): string {
    const site = (form.site_url || "").trim().replace(/\/+$/, "");
    const base = site ? `${site}/` : `${location.origin}${location.pathname}`;
    return `${base}#/?access=${encodeURIComponent(token)}`;
  }

  async function load() {
    try {
      const d = await api("/api/access/settings");
      form.allow_direct = d.allow_direct !== false;
      form.site_url = d.site_url ?? "";
      tokens.value = Array.isArray(d.tokens) ? d.tokens : [];
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
    }
  }

  async function save() {
    saving.value = true;
    try {
      await api("/api/access/save", {
        method: "POST",
        body: {
          allow_direct: form.allow_direct,
          site_url: (form.site_url || "").trim()
        }
      });
      $q.notify({ message: "已保存，立即生效", color: "positive" });
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
    } finally {
      saving.value = false;
    }
  }

  async function create(expireHours: number): Promise<string> {
    creating.value = true;
    try {
      const d = await api("/api/access/token/create", {
        method: "POST",
        body: { expire_hours: expireHours }
      });
      await load();
      return accessUrl(d.token);
    } finally {
      creating.value = false;
    }
  }

  async function clearExpired() {
    clearing.value = true;
    try {
      const d = await api("/api/access/token/clear-expired", {
        method: "POST"
      });
      $q.notify({
        message: `已清理 ${d.deleted ?? 0} 个失效令牌`,
        color: "positive"
      });
      await load();
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
    } finally {
      clearing.value = false;
    }
  }

  function remove(t: AccessTokenItem) {
    $q.dialog({
      title: "删除令牌",
      message: "删除后该链接将立即无法访问，确定继续？",
      cancel: true
    }).onOk(async () => {
      try {
        await api("/api/access/token/delete", {
          method: "POST",
          body: { id: t.id }
        });
        $q.notify({ message: "已删除", color: "positive" });
        await load();
      } catch (e) {
        $q.notify({ message: describeError(e), color: "negative" });
      }
    });
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      $q.notify({ message: "已复制", color: "positive" });
    } catch {
      $q.notify({ message: "复制失败，请手动选择复制", color: "negative" });
    }
  }

  onMounted(() => void load());

  return {
    form,
    tokens,
    saving,
    clearing,
    creating,
    expiredCount,
    isExpired,
    expireText,
    accessUrl,
    load,
    save,
    create,
    clearExpired,
    remove,
    copy
  };
}

export type AccessTokensStore = ReturnType<typeof createAccessTokens>;

const accessTokensKey: InjectionKey<AccessTokensStore> =
  Symbol("access-tokens");

export function provideAccessTokens(): AccessTokensStore {
  const store = createAccessTokens();
  provide(accessTokensKey, store);
  return store;
}

export function useAccessTokens(): AccessTokensStore {
  const store = inject(accessTokensKey);
  if (!store) throw new Error("useAccessTokens 需在 AdminAccessPanel 内使用");
  return store;
}
