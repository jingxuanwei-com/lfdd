<template>
  <!-- 标签机设置管理（汉印 HM-T260LR 私有指令协议） -->
  <q-card flat bordered>
    <q-card-section class="q-pb-xs">
      <div class="text-subtitle2">
        标签机设置管理（HM-T260LR 私有指令）
      </div>
      <div class="text-caption text-grey-6">
        读/写参数 = 1B 1C getkey / setkey；打印自检页 = 1B 1B 00；恢复出厂 = do
        "factory_default"；纸张学习 = 1D 73 65 74 70 + 1D 73 65 74 4C
      </div>
    </q-card-section>
    <q-card-section class="q-pt-none">
      <div v-if="labelPrinters.length === 0" class="text-grey-6">
        请先添加一台「标签打印机」设备
      </div>
      <template v-else>
        <div class="row q-col-gutter-sm items-center q-mb-sm">
          <q-select
            v-model="labelPrinterId"
            :options="labelPrinterOptions"
            dense
            outlined
            emit-value
            map-options
            label="选择标签机"
            class="col-12 col-sm-5"
          />
          <div class="col-12 col-sm-auto row q-gutter-xs">
            <q-btn
              color="primary"
              dense
              unelevated
              icon="download"
              label="读取参数"
              :loading="labelBusy"
              @click="labelReadParams"
            />
            <q-btn
              outline
              color="primary"
              dense
              icon="print"
              label="打印自检页"
              :disable="labelBusy"
              @click="labelSelfTest"
            />
            <q-btn
              outline
              color="negative"
              dense
              icon="restore"
              label="恢复出厂设置"
              :disable="labelBusy"
              @click="labelFactoryReset"
            />
          </div>
        </div>

        <!-- 纸张测试（纸张学习） -->
        <div class="row q-gutter-xs items-center q-mb-xs">
          <span class="text-caption" style="min-width: 130px"
            >纸张测试（纸张学习）</span
          >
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
          class="row q-gutter-xs items-center q-mb-xs"
        >
          <span class="text-caption" style="min-width: 130px">
            {{ pd.name }}<template v-if="pd.unit">（{{ pd.unit }}）</template>
          </span>
          <template v-if="pd.readOnly">
            <span class="text-body2">{{ labelRead[pd.key] ?? "—" }}</span>
          </template>
          <template v-else-if="pd.options">
            <q-btn
              v-for="o in pd.options"
              :key="o.raw"
              dense
              outline
              size="sm"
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
              style="width: 110px"
            />
            <q-btn
              dense
              unelevated
              size="sm"
              color="primary"
              label="设置"
              :disable="labelBusy"
              @click="labelSetNumeric(pd)"
            />
          </template>
          <span
            v-if="!pd.options && labelRead[pd.key]"
            class="text-caption text-grey-7"
          >
            当前：{{ labelRead[pd.key] }}
          </span>
        </div>

        <div
          v-if="labelResult"
          class="text-caption bg-grey-1 q-pa-sm rounded"
          style="white-space: pre-wrap; word-break: break-all"
        >
          {{ labelResult }}
        </div>
      </template>
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { useQuasar } from "quasar";
import {
  buildLabelFactoryReset,
  buildLabelGetParam,
  buildLabelPaperLearnSet,
  buildLabelResetPrinter,
  buildLabelSaveZone,
  buildLabelSetParam,
  decodeLabelParamRaw,
  isNative,
  LABEL_CMD_PAPER_LEARN_START,
  LABEL_CMD_SELF_TEST,
  LABEL_PAPER_LEARN_OPTIONS,
  LABEL_PARAMS,
  webLabelRun,
  type LabelParamDef,
  type LabelStep
} from "@/utils/printer";
import { printers } from "@/utils/printerStore";
import { describeError } from "../adminShared";
import { usePrinters } from "./usePrinters";

const $q = useQuasar();
const { status, statusOk } = usePrinters();

const labelPrinters = computed(() =>
  printers.value.filter(p => p.kind === "label")
);
const labelPrinterOptions = computed(() =>
  labelPrinters.value.map(p => ({ label: `${p.name}（${p.id}）`, value: p.id }))
);
const labelPrinterId = ref("");
watch(
  labelPrinters,
  list => {
    if (!list.some(p => p.id === labelPrinterId.value)) {
      labelPrinterId.value = list[0]?.id ?? "";
    }
  },
  { immediate: true }
);

const labelBusy = ref(false);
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
  const id = labelPrinterId.value;
  if (!id) {
    statusOk.value = false;
    status.value = "请先选择标签机";
    return null;
  }
  if (isNative()) {
    statusOk.value = false;
    status.value = "该设置管理请在网页端使用（Web Bluetooth）";
    return null;
  }
  labelBusy.value = true;
  labelResult.value = "";
  try {
    const res = await webLabelRun(id, steps);
    statusOk.value = true;
    status.value = desc;
    return res;
  } catch (e) {
    statusOk.value = false;
    status.value = `操作失败：${describeError(e)}`;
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
    statusOk.value = false;
    status.value = "请输入有效数字";
    return;
  }
  const raw = pd.scale ? Math.round(input * pd.scale) : Math.round(input);
  await labelSetParam(pd, raw);
}
</script>
