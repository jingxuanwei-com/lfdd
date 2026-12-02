// AI 设置面板的共享状态：模型 API 配置与系统提示词预览。
import {
  computed,
  inject,
  onMounted,
  provide,
  ref,
  type InjectionKey
} from "vue";
import { useQuasar } from "quasar";
import { api, describeError } from "../adminShared";

export interface AiForm {
  base_url: string;
  api_key: string;
  model: string;
  system_prompt: string;
  thinking: boolean;
  reasoning_effort: string;
}

export const AI_EFFORT_OPTIONS = [
  { label: "低（快）", value: "low" },
  { label: "中（默认）", value: "medium" },
  { label: "高（深思）", value: "high" }
];

function createAiSettings() {
  const $q = useQuasar();

  const form = ref<AiForm>({
    base_url: "",
    api_key: "",
    model: "",
    system_prompt: "",
    thinking: false,
    reasoning_effort: "medium"
  });
  const saving = ref(false);
  const testing = ref(false);
  const testResult = ref("");
  const testOk = ref(false);
  // 后端按当前上架商品真实拼接的 user 消息模板（切到本页签时刷新）
  const userTemplate = ref("");

  // 拼接后的完整提示词：system 提示词（输入框实时值）+ 后端真实拼接的 user 消息
  const promptPreview = computed(() => {
    const sys = form.value.system_prompt.trim() || "（系统提示词为空）";
    const user = userTemplate.value || "（商品列表加载中…）";
    return "【system 系统提示词】\n" + sys + "\n\n【user 用户消息】\n" + user;
  });

  async function load() {
    try {
      const d = await api("/api/ai/settings");
      form.value.base_url = d.base_url ?? "";
      form.value.api_key = d.api_key ?? "";
      form.value.model = d.model ?? "";
      form.value.system_prompt = d.system_prompt ?? "";
      form.value.thinking = d.thinking === true;
      form.value.reasoning_effort = d.reasoning_effort || "medium";
      userTemplate.value = d.user_prompt_template ?? "";
      testResult.value = "";
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
    }
  }

  async function save() {
    if (!form.value.base_url.trim() || !form.value.model.trim()) {
      $q.notify({ message: "接口地址和模型名不能为空", color: "negative" });
      return;
    }
    if (!form.value.api_key.trim()) {
      $q.notify({ message: "API Key 不能为空", color: "negative" });
      return;
    }
    if (!form.value.system_prompt.trim()) {
      $q.notify({ message: "系统提示词不能为空", color: "negative" });
      return;
    }
    saving.value = true;
    try {
      await api("/api/ai/save", {
        method: "POST",
        body: {
          base_url: form.value.base_url.trim(),
          api_key: form.value.api_key.trim(),
          model: form.value.model.trim(),
          system_prompt: form.value.system_prompt.trim(),
          thinking: form.value.thinking,
          reasoning_effort: form.value.reasoning_effort
        }
      });
      $q.notify({ message: "已保存，立即生效", color: "positive" });
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
    } finally {
      saving.value = false;
    }
  }

  async function test() {
    testing.value = true;
    testResult.value = "";
    try {
      const d = await api("/api/ai/test", {
        method: "POST",
        body: {
          base_url: form.value.base_url.trim(),
          api_key: form.value.api_key.trim(),
          model: form.value.model.trim()
        }
      });
      testOk.value = true;
      testResult.value = `连通成功，模型回复：${d.reply}`;
    } catch (e) {
      testOk.value = false;
      testResult.value = describeError(e);
    } finally {
      testing.value = false;
    }
  }

  onMounted(() => void load());

  return {
    form,
    saving,
    testing,
    testResult,
    testOk,
    promptPreview,
    load,
    save,
    test
  };
}

export type AiSettingsStore = ReturnType<typeof createAiSettings>;

const aiSettingsKey: InjectionKey<AiSettingsStore> = Symbol("ai-settings");

export function provideAiSettings(): AiSettingsStore {
  const store = createAiSettings();
  provide(aiSettingsKey, store);
  return store;
}

export function useAiSettings(): AiSettingsStore {
  const store = inject(aiSettingsKey);
  if (!store) throw new Error("useAiSettings 需在 AdminAiPanel 内使用");
  return store;
}
