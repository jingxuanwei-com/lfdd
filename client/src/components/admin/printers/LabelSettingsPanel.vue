<template>
  <!-- 标签机高级设置（汉印 HM-T260LR 私有指令协议） -->
  <div class="q-gutter-y-xs">
    <div class="row q-gutter-xs items-center">
      <q-btn
        color="primary"
        dense
        unelevated
        size="sm"
        icon="download"
        label="读取参数"
        :loading="labelBusy"
        @click="labelReadParams"
      />
      <q-btn
        outline
        color="primary"
        dense
        size="sm"
        icon="print"
        label="打印自检页"
        :disable="labelBusy"
        @click="labelSelfTest"
      />
      <q-btn
        outline
        color="negative"
        dense
        size="sm"
        icon="restore"
        label="恢复出厂设置"
        :disable="labelBusy"
        @click="labelFactoryReset"
      />
    </div>

    <!-- 纸张测试（纸张学习） -->
    <div class="row q-gutter-xs items-center">
      <span class="text-caption" style="min-width: 118px">纸张测试</span>
      <q-btn
        v-for="o in LABEL_PAPER_LEARN_OPTIONS"
        :key="o.raw"
        dense
        outline
        size="sm"
        color="primary"
        :label="o.label"
        :disable="labelBusy"
        @click="labelPaperLearn(o)"
      />
    </div>

    <!-- 参数设置/显示 -->
    <div
      v-for="pd in LABEL_PARAMS"
      :key="pd.key"
      class="row q-gutter-xs items-center"
    >
      <span class="text-caption" style="min-width: 118px">
        {{ pd.name }}<template v-if="pd.unit">（{{ pd.unit }}）</template>
      </span>
      <template v-if="pd.readOnly">
        <span class="text-caption">{{ labelRead[pd.key] ?? "—" }}</span>
      </template>
      <template v-else-if="pd.options">
        <q-btn
          v-for="o in pd.options"
          :key="o.raw"
          dense
          outline
          size="xs"
          :color="labelRaw[pd.key] === o.raw ? 'primary' : 'grey-7'"
          :label="o.label"
          :disable="labelBusy"
          @click="labelSetParam(pd, o.raw)"
        />
      </template>
      <template v-else>
        <q-input
          v-model.number="labelInput[pd.key]"
          type="number"
          dense
          outlined
          style="width: 90px"
        />
        <q-btn
          dense
          unelevated
          size="xs"
          color="primary"
          label="设置"
          :disable="labelBusy"
          @click="labelSetNumeric(pd)"
        />
        <span
          v-if="labelRead[pd.key]"
          class="text-caption text-grey-7"
        >
          当前：{{ labelRead[pd.key] }}
        </span>
      </template>
    </div>

    <div
      v-if="labelMsg"
      class="text-caption"
      :class="labelMsgOk ? 'text-positive' : 'text-negative'"
    >
      {{ labelMsg }}
    </div>
    <div
      v-if="labelResult"
      class="text-caption bg-grey-1 q-pa-sm rounded"
      style="white-space: pre-wrap; word-break: break-all"
    >
      {{ labelResult }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from "vue";
import { useQuasar } from "quasar";
import {
  buildLabelFactoryReset,
  buildLabelGetParam,
  buildLabelPaperLearnSet,
  buildLabelResetPrinter,
  buildLabelSaveZone,
  buildLabelSetParam,
  decodeLabelParamRaw,
  describeError,
  LABEL_CMD_PAPER_LEARN_START,
  LABEL_CMD_SELF_TEST,
  LABEL_PAPER_LEARN_OPTIONS,
  LABEL_PARAMS,
  labelRun,
  type LabelParamDef,
  type LabelStep
} from "@/utils/printer";
import type { SavedPrinter } from "@/utils/printerStore";

const props = defineProps<{ printer: SavedPrinter }>();

const $q = useQuasar();
const labelBusy = ref(false);
const labelMsg = ref("");
const labelMsgOk = ref(false);
const labelResult = ref("");
const labelRead = reactive<Record<string, string>>({});
const labelRaw = reactive<Record<string, number | undefined>>({});
const labelInput = reactive<Record<string, number | undefined>>({});
for (const pd of LABEL_PARAMS) {
  if (!pd.options && !pd.readOnly) labelInput[pd.key] = 0;
}

function labelRawToText(pd: LabelParamDef, raw: number): string {
  if (pd.options) {
    const hit = pd.options.find(o => o.raw === raw);
    return hit ? hit.label : String(raw);
  }
  if (pd.scale) return `${raw / pd.scale}${pd.unit ?? ""}`;
  return `${raw}${pd.unit ?? ""}`;
}

async function runLabelSteps(
  steps: LabelStep[],
  desc: string
): Promise<string[][] | null> {
  if (props.printer.transport === "wifi") {
    labelMsgOk.value = false;
    labelMsg.value = "WiFi 打印即将支持，暂无法使用该设备";
    return null;
  }
  labelBusy.value = true;
  labelResult.value = "";
  try {
    const res = await labelRun(props.printer.id, steps);
    labelMsgOk.value = true;
    labelMsg.value = desc;
    return res;
  } catch (e) {
    labelMsgOk.value = false;
    labelMsg.value = `操作失败：${describeError(e)}`;
    return null;
  } finally {
    labelBusy.value = false;
  }
}

async function labelReadParams() {
  const steps: LabelStep[] = LABEL_PARAMS.map(pd => ({
    bytes: buildLabelGetParam(pd.code, pd.encode),
    waitMs: 700
  }));
  const res = await runLabelSteps(steps, "参数已读取，见下方结果");
  if (!res) return;
  const lines: string[] = [];
  LABEL_PARAMS.forEach((pd, i) => {
    const hex = res[i] ?? [];
    const raw = decodeLabelParamRaw(hex, pd.encode);
    lines.push(
      `${pd.name}(cmd ${pd.code}): ${
        raw === null ? "未解析" : labelRawToText(pd, raw)
      }  原始=[${hex.join(", ")}]`
    );
    if (raw === null) {
      delete labelRaw[pd.key];
      delete labelRead[pd.key];
    } else {
      labelRaw[pd.key] = raw;
      labelRead[pd.key] = labelRawToText(pd, raw);
    }
  });
  labelResult.value = lines.join("\n");
}

async function labelSelfTest() {
  await runLabelSteps(
    [{ bytes: LABEL_CMD_SELF_TEST, waitMs: 800 }],
    "已发送：打印自检页（1B 1B 00）"
  );
}

function labelFactoryReset() {
  $q.dialog({
    title: "恢复出厂设置",
    message: "确定恢复出厂设置？打印机参数会恢复默认并重启。",
    cancel: true,
    persistent: true
  }).onOk(() => {
    void runLabelSteps(
      [{ bytes: buildLabelFactoryReset(), waitMs: 1000 }],
      "已发送：恢复出厂设置（factory_default）"
    );
  });
}

async function labelPaperLearn(o: { label: string; raw: number }) {
  await runLabelSteps(
    [
      { bytes: buildLabelPaperLearnSet(o.raw), waitMs: 200 },
      { bytes: LABEL_CMD_PAPER_LEARN_START, waitMs: 800 }
    ],
    `已发送：纸张学习（${o.label}），请检查打印机出纸/定位`
  );
}

async function labelSetParam(pd: LabelParamDef, raw: number) {
  const ok = await runLabelSteps(
    [
      { bytes: buildLabelSetParam(pd.code, pd.encode, raw), waitMs: 200 },
      { bytes: buildLabelSaveZone(), waitMs: 200 },
      {
        bytes: buildLabelResetPrinter(),
        waitMs: 800,
        ignoreError: true
      }
    ],
    `已设置：${pd.name} = ${labelRawToText(pd, raw)}（已保存并重启打印机）`
  );
  if (ok) {
    labelRaw[pd.key] = raw;
    labelRead[pd.key] = labelRawToText(pd, raw);
  }
}

async function labelSetNumeric(pd: LabelParamDef) {
  const input = Number(labelInput[pd.key]);
  if (!Number.isFinite(input)) {
    labelMsgOk.value = false;
    labelMsg.value = "请输入有效数字";
    return;
  }
  const raw = pd.scale ? Math.round(input * pd.scale) : Math.round(input);
  await labelSetParam(pd, raw);
}
</script>
