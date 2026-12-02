<template>
  <div>
    <MenusToolbar @create="editDlg?.open()" />
    <MenuList @edit="editDlg?.open($event)" />
    <MenuEditDialog ref="editDlg" />
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import MenuEditDialog from "./menus/MenuEditDialog.vue";
import MenuList from "./menus/MenuList.vue";
import MenusToolbar from "./menus/MenusToolbar.vue";

const editDlg = ref<InstanceType<typeof MenuEditDialog> | null>(null);
</script>
