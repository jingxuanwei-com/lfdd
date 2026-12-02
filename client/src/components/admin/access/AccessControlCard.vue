<template>
  <q-card flat bordered>
    <q-card-section class="text-subtitle1">访问控制</q-card-section>
    <q-card-section class="column q-gutter-sm q-pt-none">
      <q-toggle
        v-model="form.allow_direct"
        label="允许直接访问"
        color="primary"
        dense
      />
      <div class="text-caption text-grey-7">
        开启时任何人都可直接访问；关闭后除 /admin
        页面与已登录用户外，必须使用带有效令牌的链接才能访问。
      </div>
      <q-input
        v-model="form.site_url"
        label="网站地址"
        outlined
        dense
        clearable
        placeholder="例如 example.com（需带 http 或 https）"
        hint="App 内置前端资源时无法自动识别真实站点，请手动填写，以 http 或 https 开头；留空则使用当前浏览器地址"
      />
      <div>
        <q-btn
          color="primary"
          label="保存"
          unelevated
          :loading="saving"
          @click="save"
        />
      </div>
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { useAccessTokens } from "./useAccessTokens";

const { form, saving, save } = useAccessTokens();
</script>
