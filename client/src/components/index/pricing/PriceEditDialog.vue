<template>
  <!-- 编辑识别结果：按开启的字段展示，预填识别到的值，保存后仍可再次编辑 -->
  <q-dialog :model-value="!!editing" @update:model-value="v => !v && closeEdit()">
    <q-card class="edit-card">
      <q-card-section class="row items-center justify-between">
        <div>
          <div class="text-subtitle1">编辑「{{ editing?.goods_name }}」</div>
          <div v-if="editing" class="text-caption text-grey-7">
            照片识别：{{ editing.photo_name || editing.goods_name }}
          </div>
        </div>
        <q-btn flat round dense icon="close" @click="closeEdit" />
      </q-card-section>

      <q-card-section class="column q-gutter-sm q-pt-none">
        <q-input
          v-if="fields.price"
          v-model="priceYuan"
          type="number"
          step="0.01"
          min="0"
          outlined
          dense
          label="售价（元）"
          :hint="editing ? `当前 ¥${fmtPrice(editing.current_price)}` : ''"
        />
        <q-input
          v-if="fields.cost"
          v-model="costYuan"
          type="number"
          step="0.01"
          min="0"
          outlined
          dense
          label="批发价（元）"
          :hint="editing ? `当前 ¥${fmtPrice(editing.current_cost)}` : ''"
        />
        <q-input
          v-if="fields.spec"
          v-model="specText"
          outlined
          dense
          label="规格"
          :hint="editing ? `当前 ${editing.current_spec || '（空）'}` : ''"
        />
      </q-card-section>

      <q-card-actions class="row items-center">
        <!-- 高级编辑：打开与商品管理一致的完整商品编辑界面 -->
        <q-btn
          flat
          no-caps
          color="grey-8"
          icon="tune"
          label="高级编辑"
          @click="advanced"
        />
        <q-space />
        <q-btn flat label="取消" v-close-popup />
        <q-btn
          color="primary"
          unelevated
          label="保存"
          :loading="editing?.saving"
          @click="submit"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import { useQuasar } from "quasar";
import { fmtPrice } from "@/utils/cart";
import { usePriceScan } from "./usePriceScan";

const $q = useQuasar();
const { editing, fields, closeEdit, saveEdit, openAdvanced } = usePriceScan();

const priceYuan = ref("");
const costYuan = ref("");
const specText = ref("");

// 打开时按「识别值 → 当前值」顺序预填
watch(editing, item => {
  if (!item) return;
  priceYuan.value = fmtPrice(item.price ?? item.current_price);
  costYuan.value = fmtPrice(item.cost ?? item.current_cost);
  specText.value = item.spec ?? item.current_spec;
});

// 高级编辑：交给页面打开完整商品编辑弹窗（名称/价格/库存/媒体等全部字段）
function advanced() {
  const item = editing.value;
  if (item) openAdvanced(item);
}

function submit() {
  const item = editing.value;
  if (!item) return;
  const values: { price?: number; cost?: number; spec?: string } = {};

  if (fields.value.price) {
    const fen = Math.round(Number(priceYuan.value) * 100);
    if (!Number.isFinite(fen) || fen < 0) {
      $q.notify({ message: "售价无效", color: "negative" });
      return;
    }
    values.price = fen;
  }
  if (fields.value.cost) {
    const fen = Math.round(Number(costYuan.value) * 100);
    if (!Number.isFinite(fen) || fen < 0) {
      $q.notify({ message: "批发价无效", color: "negative" });
      return;
    }
    values.cost = fen;
  }
  if (fields.value.spec) {
    values.spec = specText.value.trim();
  }
  void saveEdit(values);
}
</script>

<style scoped lang="scss">
.edit-card {
  width: 360px;
  max-width: 94vw;
}
</style>
