// 通用拖拽排序：容器内元素拖动后回调 (from, to)，数据顺序由调用方负责更新
import Sortable from "sortablejs";
import { onBeforeUnmount, onMounted, watch, type Ref } from "vue";

export function useSortable(
  el: Ref<HTMLElement | null>,
  enabled: () => boolean,
  onReorder: (from: number, to: number) => void,
  opts: {
    ghostClass?: string;
    filter?: string;
    delayMs?: number; // 长按多久才进入拖拽（避免轻触/点按误拖）
    chosenClass?: string; // 长按选中时的样式类（用虚线框提示可拖）
  } = {}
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
      chosenClass: opts.chosenClass ?? "sortable-chosen",
      filter: opts.filter,
      preventOnFilter: false,
      // 长按才开始拖拽：桌面鼠标与触屏一致，防止轻微滑动就改变顺序
      delay: opts.delayMs ?? 400,
      delayOnTouchOnly: false,
      touchStartThreshold: 4,
      // 拖到滚动区顶部/底部自动上下滚动（商品列表、左侧分类都适用）
      scroll: true,
      scrollSensitivity: 90,
      scrollSpeed: 14,
      bubbleScroll: true,
      forceAutoScrollFallback: true,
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
