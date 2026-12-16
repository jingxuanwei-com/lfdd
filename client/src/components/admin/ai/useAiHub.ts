// AI Hub 面板状态：多模型列表 + 按功能绑定模型/提示词/思考设置。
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

export interface AiModel {
  id: string;
  name: string;
  base_url: string;
  api_key: string;
  model: string;
  vision: boolean; // 是否支持图片输入（智能改价需要）
}

export interface AiFunctionSetting {
  model_id: string;
  system_prompt: string;
  thinking: boolean;
  reasoning_effort: string;
}

export type AiFunctionKey = "match" | "price_scan" | "order_scan";

export const AI_EFFORT_OPTIONS = [
  { label: "低（快）", value: "low" },
  { label: "中（默认）", value: "medium" },
  { label: "高（深思）", value: "high" }
];

// 新增模型的临时 id：功能设置里选中它时也要能识别，保存后沿用该 id
let modelSeq = 0;

function emptyModel(): AiModel {
  modelSeq += 1;
  return {
    id: `m${Date.now().toString(36)}${modelSeq}`,
    name: "",
    base_url: "",
    api_key: "",
    model: "",
    vision: false
  };
}

function emptyFunction(): AiFunctionSetting {
  return {
    model_id: "",
    system_prompt: "",
    thinking: false,
    reasoning_effort: "medium"
  };
}

function createAiHub() {
  const $q = useQuasar();

  const models = ref<AiModel[]>([]);
  const functions = ref<Record<string, AiFunctionSetting>>({
    match: emptyFunction(),
    price_scan: emptyFunction(),
    order_scan: emptyFunction()
  });
  const matchPreview = ref("");
  // 各功能内置默认提示词（「重置提示词」用）
  const defaultPrompts = ref<Record<string, string>>({});
  const saving = ref(false);
  const testingIdx = ref(-1);
  // 每个模型行的测试结果（按数组下标存，未保存的新模型也能测）
  const testResults = ref<Record<number, { ok: boolean; msg: string }>>({});

  const modelOptions = computed(() =>
    models.value.map((m, i) => ({
      label: m.name ? `${m.name}（${m.model || "未填模型名"}）` : `模型 ${i + 1}`,
      value: m.id
    }))
  );

  async function load() {
    try {
      const d = await api("/api/ai/hub");
      models.value = Array.isArray(d.models) ? d.models : [];
      const fns = d.functions ?? {};
      functions.value = {
        match: { ...emptyFunction(), ...fns.match },
        price_scan: { ...emptyFunction(), ...fns.price_scan },
        order_scan: { ...emptyFunction(), ...fns.order_scan }
      };
      matchPreview.value = d.match_prompt_preview ?? "";
      defaultPrompts.value = d.default_prompts ?? {};
      testResults.value = {};
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
    }
  }

  function addModel() {
    models.value.push(emptyModel());
  }

  function removeModel(idx: number) {
    const target = models.value[idx];
    if (!target) return;
    $q.dialog({
      title: "删除模型",
      message: `确定删除「${target.name || `模型 ${idx + 1}`}」？`,
      cancel: true
    }).onOk(() => {
      models.value.splice(idx, 1);
      // 功能里绑定的模型被删掉时，回退到第一个可用模型
      const fallback = models.value[0]?.id ?? "";
      for (const key of Object.keys(functions.value)) {
        const fn = functions.value[key];
        if (fn && fn.model_id === target.id) fn.model_id = fallback;
      }
    });
  }

  async function save() {
    if (models.value.length === 0) {
      $q.notify({ message: "至少需要一个模型", color: "negative" });
      return;
    }
    const missing = models.value.findIndex(
      m => !m.base_url.trim() || !m.model.trim() || !m.api_key.trim()
    );
    if (missing >= 0) {
      $q.notify({
        message: `第 ${missing + 1} 个模型的接口地址/模型名/API Key 不能为空`,
        color: "negative"
      });
      return;
    }
    saving.value = true;
    try {
      await api("/api/ai/hub/save", {
        method: "POST",
        body: {
          models: models.value.map(m => ({ ...m })),
          functions: {
            match: { ...functions.value.match },
            price_scan: { ...functions.value.price_scan },
            order_scan: { ...functions.value.order_scan }
          }
        }
      });
      $q.notify({ message: "已保存，立即生效", color: "positive" });
      await load();
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
    } finally {
      saving.value = false;
    }
  }

  // 测试某一行的模型连通性（用当前填写的值，不需要先保存）
  async function testModel(idx: number) {
    const m = models.value[idx];
    if (!m) return;
    testingIdx.value = idx;
    try {
      const d = await api("/api/ai/model/test", {
        method: "POST",
        body: {
          base_url: m.base_url.trim(),
          api_key: m.api_key.trim(),
          model: m.model.trim()
        }
      });
      testResults.value[idx] = { ok: true, msg: `连通成功，模型回复：${d.reply}` };
    } catch (e) {
      testResults.value[idx] = { ok: false, msg: describeError(e) };
    } finally {
      testingIdx.value = -1;
    }
  }

  // 恢复某个功能的内置默认提示词（保存后生效）
  function resetPrompt(key: AiFunctionKey) {
    const def = defaultPrompts.value[key];
    const fn = functions.value[key];
    if (!def || !fn) return;
    fn.system_prompt = def;
    $q.notify({ message: "已恢复默认提示词，记得点「保存全部」", color: "grey-7" });
  }

  onMounted(() => void load());

  return {
    models,
    functions,
    modelOptions,
    matchPreview,
    defaultPrompts,
    saving,
    testingIdx,
    testResults,
    load,
    save,
    addModel,
    removeModel,
    testModel,
    resetPrompt
  };
}

export type AiHubStore = ReturnType<typeof createAiHub>;

const aiHubKey: InjectionKey<AiHubStore> = Symbol("ai-hub");

export function provideAiHub(): AiHubStore {
  const store = createAiHub();
  provide(aiHubKey, store);
  return store;
}

export function useAiHub(): AiHubStore {
  const store = inject(aiHubKey);
  if (!store) throw new Error("useAiHub 需在 AdminAiPanel 内使用");
  return store;
}
