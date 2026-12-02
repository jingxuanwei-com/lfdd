<template>
  <!-- 工具栏：手机上搜索框独占一行，按钮换行到第二行 -->
  <div class="row q-gutter-sm items-center full-width">
    <q-input
      v-model="keyword"
      dense
      outlined
      class="col-12 col-sm-5"
      placeholder="搜索用户名 / 邮箱 / 姓名"
      clearable
      @keyup.enter="load(1)"
    >
      <template #append>
        <q-icon name="search" class="cursor-pointer" @click="load(1)" />
      </template>
    </q-input>
    <div class="row no-wrap q-gutter-sm items-center">
      <q-btn flat dense icon="refresh" label="刷新" @click="load()" />
      <q-btn
        color="primary"
        dense
        icon="person_add"
        label="添加用户"
        unelevated
        @click="emit('add')"
      />
      <span class="text-caption text-grey-6 gt-xs">共 {{ total }} 位用户</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useUsers } from "./useUsers";

const emit = defineEmits<{ add: [] }>();

const { keyword, total, load } = useUsers();
</script>
