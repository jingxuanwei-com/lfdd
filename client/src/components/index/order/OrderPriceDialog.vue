<template>
  <!-- 批量修改对话框（未结束：整单所有商品改单价，改回原价即重置） -->
  <q-dialog v-model="show">
    <q-card class="print-card">
      <q-card-section class="row items-center justify-between">
        <span class="text-body2 text-weight-medium">批量修改</span>
        <div class="row items-center">
          <!-- 管理员：小眼睛开关批发价显示 -->
          <q-btn
            v-if="isAdmin"
            flat
            dense
            round
            size="sm"
            :icon="showCost ? 'visibility_off' : 'visibility'"
            color="grey-7"
            aria-label="显示批发价"
            @click="toggleCost"
          />
          <q-icon name="price_change" color="primary" />
        </div>
      </q-card-section>

      <q-card-section class="q-pt-none">
        <div class="text-caption text-grey-7">订单 {{ order?.order_no }}</div>

        <div class="q-mt-sm price-rows">
          <div
            v-for="r in rows"
            :key="r.goods_id"
            class="price-row row items-center"
          >
            <div class="col">
              <div class="text-caption ellipsis">{{ r.name }}</div>
              <div class="text-caption text-grey-6">
                <span
                  v-if="r.edited"
                  class="text-weight-medium text-negative q-ml-xs"
                >
                  现修改 ={{ fmtPrice(r.initial) }}
                </span>
              </div>
              <!-- 管理员：开启小眼睛后显示批发价 -->
              <div v-if="isAdmin && showCost" class="text-caption text-grey-6">
                {{ fmtPrice(goodsCost[r.goods_id] ?? 0) }}
              </div>
            </div>
            <q-input
              v-model="r.val"
              type="number"
              dense
              outlined
              class="price-input"
              :aria-label="`${r.name}新单价`"
            />
            <q-btn
              flat
              dense
              round
              color="grey-7"
              icon="undo"
              size="sm"
              :aria-label="`重置${r.name}单价`"
              @click="resetRow(r)"
            />
          </div>
        </div>
      </q-card-section>

      <q-card-actions align="right">
        <q-btn
          v-if="isAdmin"
          flat
          label="一键批发价"
          color="orange"
          icon="sell"
          @click="applyWholesale"
        />
        <q-btn
          flat
          label="全部重置"
          color="grey-8"
          icon="restart_alt"
          @click="resetAll"
        />
        <q-btn flat label="取消" v-close-popup />
        <q-btn
          color="primary"
          label="保存"
          unelevated
          :loading="saving"
          @click="save"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useQuasar } from "quasar";
import { fmtPrice } from "@/utils/cart";
import { useOrders, type Order } from "./useOrders";

// 修改行：orig=原价（商品现价，分）、initial=打开时生效价（分）、val=输入框（元）
interface PriceRow {
  goods_id: string;
  name: string;
  orig: number;
  initial: number;
  edited: number;
  val: string;
}

const $q = useQuasar();
const { isAdmin, showCost, goodsCost, toggleCost, loadOrders } = useOrders();

const show = ref(false);
const order = ref<Order | null>(null);
const saving = ref(false);
const rows = ref<PriceRow[]>([]);

function open(o: Order) {
  order.value = o;
  rows.value = o.items.map(it => ({
    goods_id: it.goods_id,
    name: it.name,
    orig: it.orig_price || it.price,
    initial: it.price,
    edited: it.edited,
    val: fmtPrice(it.price)
  }));
  show.value = true;
}

// 单行重置：填回原价（保存时与商品现价一致会自动取消修改标记）
function resetRow(r: PriceRow) {
  r.val = fmtPrice(r.orig);
}

// 全部重置：所有行填回原价
function resetAll() {
  for (const r of rows.value) r.val = fmtPrice(r.orig);
}

// 一键批发价：所有行单价直接填成该商品的批发价（批发价为 0 的商品保持原价）
function applyWholesale() {
  let hit = 0;
  for (const r of rows.value) {
    const cost = goodsCost.value[r.goods_id] ?? 0;
    if (cost <= 0) continue;
    r.val = fmtPrice(cost);
    hit += 1;
  }
  if (hit === 0) {
    $q.notify({ message: "这些商品还没有批发价", color: "orange" });
    return;
  }
  $q.notify({ message: `已填充 ${hit} 项批发价，确认后点保存`, color: "grey-7" });
}

// 保存：只提交有变动的行（元 → 分），成功后刷新（合计/标记由后端算）
async function save() {
  const o = order.value;
  if (!o || saving.value) return;
  const changed: { goods_id: string; price: number }[] = [];
  for (const r of rows.value) {
    const yuan = Number(r.val);
    if (!Number.isFinite(yuan) || yuan < 0) {
      $q.notify({ message: `「${r.name}」请输入有效价格`, color: "orange" });
      return;
    }
    const fen = Math.round(yuan * 100);
    if (fen !== r.initial) changed.push({ goods_id: r.goods_id, price: fen });
  }
  if (changed.length === 0) {
    $q.notify({ message: "价格没有变动", color: "grey-7" });
    show.value = false;
    return;
  }
  saving.value = true;
  try {
    await Promise.all(
      changed.map(c =>
        fetch("/api/order/price", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: o.id, ...c })
        }).then(async res => {
          const data = await res.json().catch(() => ({}));
          if (!res.ok)
            throw new Error(data.message || `修改失败（${res.status}）`);
        })
      )
    );
    $q.notify({ message: `已修改 ${changed.length} 项`, color: "positive" });
    show.value = false;
    await loadOrders(true);
  } catch (e) {
    $q.notify({
      message: e instanceof Error ? e.message : String(e),
      color: "negative"
    });
  } finally {
    saving.value = false;
  }
}

defineExpose({ open });
</script>

<style scoped lang="scss">
/* 批量修改对话框 */
.print-card {
  width: 420px;
}

.price-rows {
  max-height: 50vh;
  overflow-y: auto;
}

.price-row {
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid #f5f5f5;

  &:last-child {
    border-bottom: none;
  }

  .price-input {
    width: 110px;
    flex-shrink: 0;
  }
}
</style>
