<template>
  <!-- 兼容性选项：控制 Android 传统三键导航下的底部安全区处理 -->
  <q-card flat bordered>
    <q-card-section>
      <div class="text-subtitle1">底部安全区兼容</div>
      <div class="text-caption text-grey-7">
        默认已修复：使用传统按键导航（三键）时，底部导航栏不再被顶起一段。
        仅在个别机型仍出现底部错位时，才开启兼容模式还原旧表现。
      </div>
    </q-card-section>

    <q-card-section class="row items-center justify-between q-pt-none">
      <div>
        <div class="text-body2">兼容模式（还原旧表现）</div>
        <div class="text-caption text-grey-6">
          开启后按旧版安全区叠加处理，可能出现底部多出一段空白
        </div>
      </div>
      <q-toggle
        :model-value="legacySafeArea"
        color="primary"
        @update:model-value="onToggle"
      />
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import {
  legacySafeArea,
  setLegacySafeArea
} from "@/utils/layoutCompat";

function onToggle(v: boolean | null) {
  setLegacySafeArea(v === true);
}
</script>
