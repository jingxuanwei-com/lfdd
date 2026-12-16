// 通用拖拽排序：容器内元素拖动后回调 (from, to)，数据顺序由调用方负责更新
import Sortable from "sortablejs";
import { onBeforeUnmount, onMounted, watch, type Ref } from "vue";

export function useSortable(
  el: Ref<HTMLElement | null>,
  enabled: () => boolean,
  onReorder: (from: number, to: number) => void,
  opts: { ghostClass?: string; filter?: string } = {}
) {
  let sortable: Sortable | null = null;

  function destroy() {
    sortable?.destroy();
    sortable = null;
  }

  function setup() {
    destroy();
    if (!el.value) return;
    sortable = Sortable.create(el.value, {
      animation: 150,
      ghostClass: opts.ghostClass ?? "sortable-ghost",
      filter: opts.filter,
      preventOnFilter: false,
      onEnd: e => {
        const from = e.oldIndex;
        const to = e.newIndex;
        if (from == null || to == null || from === to) return;
        onReorder(from, to);
      }
    });
  }

  onMounted(() => {
    if (enabled()) setup();
  });
  watch(enabled, on => (on ? setup() : destroy()));
  onBeforeUnmount(destroy);

  return { setup, destroy };
}
