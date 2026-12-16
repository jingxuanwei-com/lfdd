<template>
  <!-- 附加到已有商品：搜索选择商品，把它的价格改成识别价 -->
  <q-dialog
    :model-value="!!attachTarget"
    @update:model-value="v => !v && closeAttach()"
  >
    <q-card class="attach-dlg">
      <q-card-section class="row items-center justify-between">
        <div>
          <div class="text-subtitle1">附加到已有商品</div>
          <div v-if="attachTarget" class="text-caption text-grey-7">
            「{{ attachTarget.name }}」<span v-if="attachTarget.price != null">售价 ¥{{ fmtPrice(attachTarget.price) }} </span><span v-if="attachTarget.cost != null">批发价 ¥{{ fmtPrice(attachTarget.cost) }} </span><span v-if="attachTarget.spec">规格 {{ attachTarget.spec }}</span>
          </div>
        </div>
        <q-btn flat round dense icon="close" @click="closeAttach" />
      </q-card-section>

      <q-card-section class="q-pt-none">
        <q-input
          v-model="keyword"
          dense
          outlined
          clearable
          placeholder="搜索商品名称/别名"
        >
          <template #prepend>
            <q-icon name="search" />
          </template>
        </q-input>

        <div v-if="loading" class="text-caption text-grey-6 q-py-sm">加载中…</div>
        <q-list v-else-if="filtered.length" separator class="attach-list">
          <q-item
            v-for="g in filtered"
            :key="g.id"
            clickable
            dense
            @click="choose(g)"
          >
            <q-item-section>{{ g.name }}</q-item-section>
            <q-item-section side class="text-grey-7"
              >¥{{ fmtPrice(g.price) }}</q-item-section
            >
          </q-item>
        </q-list>
        <div v-else class="text-caption text-grey-6 q-py-sm">没有匹配的商品</div>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useQuasar } from "quasar";
import { api, describeError } from "@/components/admin/adminShared";
import { fmtPrice } from "@/utils/cart";
import { usePriceScan } from "./usePriceScan";

interface SimpleGoods {
  id: string;
  name: string;
  alias?: string;
  price: number;
}

const $q = useQuasar();
const { attachTarget, closeAttach, attachToGoods } = usePriceScan();

const keyword = ref("");
const loading = ref(false);
const goods = ref<SimpleGoods[]>([]);

const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase();
  if (!k) return goods.value;
  return goods.value.filter(
    g =>
      g.name.toLowerCase().includes(k) ||
      (g.alias ?? "").toLowerCase().includes(k)
  );
});

async function load() {
  loading.value = true;
  try {
    const d = await api("/api/goods/all");
    goods.value = Array.isArray(d.list) ? d.list : [];
  } catch (e) {
    $q.notify({ message: describeError(e), color: "negative" });
  } finally {
    loading.value = false;
  }
}

// 每次打开重新拉一次商品，避免列表过期
watch(attachTarget, target => {
  if (!target) return;
  keyword.value = "";
  void load();
});

function choose(g: SimpleGoods) {
  const target = attachTarget.value;
  if (!target) return;
  // 汇总识别到的字段，确认框里说清楚会覆盖什么
  const parts: string[] = [];
  if (target.price != null) parts.push(`售价 ¥${fmtPrice(target.price)}`);
  if (target.cost != null) parts.push(`批发价 ¥${fmtPrice(target.cost)}`);
  if (target.spec) parts.push(`规格 ${target.spec}`);
  $q.dialog({
    title: "附加并修改",
    message: `把「${target.name}」的 ${parts.join("、")} 附加到「${g.name}」，并覆盖其对应字段？`,
    cancel: true
  }).onOk(() => void attachToGoods(g));
}
</script>

<style scoped lang="scss">
.attach-dlg {
  width: 360px;
  max-width: 95vw;
}

.attach-list {
  max-height: 50vh;
  overflow-y: auto;
}
</style>
