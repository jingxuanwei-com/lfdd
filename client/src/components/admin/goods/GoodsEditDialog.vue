<template>
  <q-dialog :model-value="show" @update:model-value="onDialogUpdate">
    <q-card style="width: 360px; max-width: 95vw">
      <q-card-section class="text-subtitle1">
        {{ form.id ? "编辑商品" : "新建商品" }}
      </q-card-section>

      <q-card-section class="column q-gutter-sm">
        <q-select
          v-model="form.menu_id"
          :options="menuOptions"
          emit-value
          map-options
          label="所属分类"
          outlined
          dense
        />
        <q-input v-model="form.name" label="名称" outlined dense autofocus />
        <q-input
          v-model="form.alias"
          label="别名（多个用逗号分隔，可空）"
          outlined
          dense
          hint="AI 点单匹配时名称与别名都会识别"
        />
        <q-input
          v-model="form.priceYuan"
          label="价格（元）"
          type="number"
          step="0.01"
          min="0"
          outlined
          dense
        />
        <q-input
          v-model="form.costYuan"
          label="批发价（元）"
          type="number"
          step="0.01"
          min="0"
          outlined
          dense
        />
        <q-input
          v-model="form.spec"
          label="规格（如：大杯 / 500g，可空）"
          outlined
          dense
        />
        <q-input
          v-model="form.stock"
          label="库存"
          type="number"
          outlined
          dense
          hint="-1 = 不限库存，0 = 售罄"
        />
        <GoodsMediaEditor v-model="form.media" />
        <q-toggle v-model="form.statusOn" label="上架销售" color="positive" />
      </q-card-section>

      <q-card-actions align="right">
        <q-btn
          v-if="form.id"
          flat
          color="negative"
          icon="delete"
          label="删除"
          class="q-mr-auto"
          @click="remove"
        />
        <q-btn flat label="取消" @click="requestClose" />
        <q-btn color="primary" label="保存" :loading="saving" @click="save" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { reactive, ref } from "vue";
import { useQuasar } from "quasar";
import { api, describeError, useAdminShared } from "../adminShared";
import GoodsMediaEditor from "./GoodsMediaEditor.vue";
import { firstMediaImage, type GoodsMedia } from "./goodsAdminTypes";

// defaultMenuId：新建商品时默认选中的分类（点单页按当前分类带入，管理页不传）
const props = defineProps<{ defaultMenuId?: string }>();

// saved：保存成功后通知外部刷新列表（管理页 / 点单页各自刷新自己的数据）
const emit = defineEmits<{ saved: [] }>();

const $q = useQuasar();
const { menus, filterMenu, menuOptions, loadMenus } = useAdminShared();

const show = ref(false);
const saving = ref(false);
const snapshot = ref("");
const form = reactive({
  id: "",
  menu_id: "",
  name: "",
  alias: "",
  priceYuan: "0",
  costYuan: "0",
  spec: "",
  stock: "-1",
  media: [] as GoodsMedia[],
  statusOn: true,
  sort: 0
});

// 可编辑商品来源：管理页（AdminGoods）与点单页（GoodsItem）都满足该结构
type GoodsEditSource = {
  id: string;
  menu_id: string;
  name: string;
  alias?: string;
  price: number;
  cost?: number;
  spec: string;
  stock: number;
  image: string;
  media?: GoodsMedia[];
  status: number;
  sort?: number;
};

// 新建时的预填值（智能改价里「新建商品」带识别到的名称与价格）
interface GoodsPreset {
  name?: string;
  price?: number; // 分
}

async function open(g?: GoodsEditSource, preset?: GoodsPreset) {
  // 首次进入页面/重启后分类可能还没加载（分类只在打开管理面板时才拉取），
  // 这里补拉一次，避免误报「请先创建分类」
  if (menus.value.length === 0) {
    try {
      await loadMenus();
    } catch {
      // 拉取失败则按无分类处理
    }
  }
  if (menus.value.length === 0) {
    $q.notify({ message: "请先创建分类", color: "negative" });
    return;
  }
  if (g) {
    form.id = g.id;
    form.menu_id = g.menu_id;
    form.name = g.name;
    form.alias = g.alias || "";
    form.priceYuan = (g.price / 100).toFixed(2);
    form.costYuan = ((g.cost ?? 0) / 100).toFixed(2);
    form.spec = g.spec;
    form.stock = String(g.stock);
    form.media =
      g.media && g.media.length
        ? g.media.map(m => ({ ...m }))
        : g.image
          ? [{ hash: g.image, type: "image" }]
          : [];
    form.statusOn = g.status === 1;
    form.sort = g.sort ?? 0;
  } else {
    form.id = "";
    const preferred =
      props.defaultMenuId && props.defaultMenuId !== "0"
        ? props.defaultMenuId
        : filterMenu.value;
    form.menu_id =
      preferred !== "0" ? preferred : menus.value[0]!.id;
    form.name = "";
    form.alias = "";
    form.priceYuan = "0";
    form.costYuan = "0";
    form.spec = "";
    form.stock = "-1";
    form.media = [];
    form.statusOn = true;
    form.sort = 0;
    // 预填：智能改价「新建商品」带照片识别到的名称与价格
    if (preset?.name) form.name = preset.name;
    if (typeof preset?.price === "number") {
      form.priceYuan = (preset.price / 100).toFixed(2);
    }
  }
  snapshot.value = JSON.stringify(form);
  show.value = true;
}

// 关闭弹窗前检查是否有未保存修改；有则弹确认，无则直接关闭
function isDirty(): boolean {
  return JSON.stringify(form) !== snapshot.value;
}

function requestClose() {
  if (!isDirty()) {
    show.value = false;
    return;
  }
  $q.dialog({
    title: "未保存的修改",
    message: "有未保存的修改，确定要放弃吗？",
    cancel: true,
    ok: "放弃修改"
  }).onOk(() => {
    show.value = false;
  });
}

// q-dialog 想通过遮罩/ESC/返回键关闭时，先走未保存检查
function onDialogUpdate(val: boolean) {
  if (val) {
    show.value = true;
    return;
  }
  requestClose();
}

async function save() {
  const name = form.name.trim();
  const price = Math.round(parseFloat(form.priceYuan || "0") * 100);
  const cost = Math.round(parseFloat(form.costYuan || "0") * 100);
  const stock = parseInt(form.stock, 10);

  if (!name) {
    $q.notify({ message: "请输入商品名称", color: "negative" });
    return;
  }
  if (!form.menu_id) {
    $q.notify({ message: "请选择所属分类", color: "negative" });
    return;
  }
  if (!Number.isFinite(price) || price < 0) {
    $q.notify({ message: "价格无效", color: "negative" });
    return;
  }
  if (!Number.isFinite(cost) || cost < 0) {
    $q.notify({ message: "批发价无效", color: "negative" });
    return;
  }
  if (!Number.isInteger(stock)) {
    $q.notify({ message: "库存需为整数（-1 = 不限）", color: "negative" });
    return;
  }

  saving.value = true;
  try {
    const body = {
      menu_id: form.menu_id,
      name,
      alias: form.alias.trim(),
      price,
      cost,
      spec: form.spec.trim(),
      stock,
      media: form.media.map(m => ({ ...m })),
      image: firstMediaImage(form.media),
      status: form.statusOn ? 1 : 0,
      sort: form.sort
    };
    if (form.id) {
      await api("/api/goods/update", {
        method: "POST",
        body: { id: form.id, ...body }
      });
    } else {
      await api("/api/goods/create", { method: "POST", body });
    }
    $q.notify({ message: "保存成功", color: "positive" });
    show.value = false;
    emit("saved");
  } catch (e) {
    $q.notify({ message: describeError(e), color: "negative" });
  } finally {
    saving.value = false;
  }
}

// 删除当前编辑的商品（点单页管理窗里也可直接删除）
function remove() {
  $q.dialog({
    title: "删除商品",
    message: `确定删除「${form.name}」？`,
    cancel: true
  }).onOk(async () => {
    try {
      await api("/api/goods/delete", {
        method: "POST",
        body: { id: form.id }
      });
      $q.notify({ message: "已删除", color: "positive" });
      show.value = false;
      emit("saved");
    } catch (e) {
      $q.notify({ message: describeError(e), color: "negative" });
    }
  });
}

defineExpose({ open });
</script>
