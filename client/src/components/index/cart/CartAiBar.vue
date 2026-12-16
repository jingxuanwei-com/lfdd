<template>
  <!-- AI 点单：与首页输入内容同步，匹配后直接加入购物车 -->
  <div class="ai-bar q-px-md q-pb-sm">
    <div class="row items-center q-gutter-sm">
      <q-input
        v-model="aiText"
        outlined
        dense
        class="col"
        placeholder="AI 添加：如「两杯柠檬水和一个冰淇淋」"
        :disable="aiLoading"
        @keyup.enter="aiMatch"
      >
        <template #prepend>
          <q-icon name="auto_awesome" color="primary" />
        </template>
      </q-input>
      <q-btn
        color="primary"
        label="添加"
        unelevated
        :loading="aiLoading"
        @click="aiMatch"
      />
      <!-- 拍照录单：拍手写货单 → 视觉模型识别商品与数量 → 直接加入购物车 -->
      <q-btn
        outline
        color="primary"
        no-caps
        icon="photo_camera"
        label="拍照"
        :loading="orderScanLoading"
        aria-label="拍照手写货单加入购物车"
        @click="photoOrder"
      />
    </div>

    <!-- 货单照片上传进度：上传完成后提示 AI 识别中 -->
    <div v-if="orderScanLoading && orderScanProgress" class="q-mt-xs">
      <q-linear-progress
        :value="orderScanProgress.percent / 100"
        color="primary"
        track-color="grey-3"
        size="5px"
        rounded
      />
      <div class="text-caption text-grey-7 q-mt-xs">
        <template v-if="orderScanProgress.percent < 100">
          货单上传中 {{ orderScanProgress.percent }}% ·
          {{ formatSpeed(orderScanProgress.speed) }}
        </template>
        <template v-else>货单已上传，AI 正在识别…</template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useQuasar } from "quasar";
import { aiLoading, aiOrder, aiText } from "@/utils/aiOrder";
import {
  orderScanLoading,
  orderScanProgress,
  pickOrderPhoto,
  scanOrderImage
} from "@/utils/orderScan";
import { formatSpeed } from "@/utils/xhrUpload";

const $q = useQuasar();

// AI 点单：输入内容与首页共享（utils/aiOrder），匹配结果直接加入购物车
async function aiMatch() {
  if (!aiText.value.trim() || aiLoading.value) return;
  try {
    const count = await aiOrder();
    if (count === 0) {
      $q.notify({ message: "没有匹配到商品，换个说法试试", color: "orange" });
      return;
    }
    $q.notify({ message: `已加入 ${count} 种商品`, color: "positive" });
  } catch (e) {
    $q.notify({
      message: e instanceof Error ? e.message : String(e),
      color: "negative"
    });
  }
}

// 拍照录单：拍手写货单 → 后端识图 → 直接加入购物车
async function photoOrder() {
  if (orderScanLoading.value) return;
  const file = await pickOrderPhoto();
  if (!file) return;
  try {
    const count = await scanOrderImage(file);
    if (count === 0) {
      $q.notify({
        message: "货单里没有识别到商品，换个角度重拍试试",
        color: "orange"
      });
      return;
    }
    $q.notify({ message: `已按货单加入 ${count} 种商品`, color: "positive" });
  } catch (e) {
    $q.notify({
      message: e instanceof Error ? e.message : String(e),
      color: "negative"
    });
  }
}
</script>
