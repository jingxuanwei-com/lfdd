// 底部安全区兼容：解决 Android 传统三键导航下「底部被顶起一段」的问题。
// Quasar 在原生 Android 上默认给 body 加 q-safe-area-padding，会叠加 env(safe-area-inset-bottom)；
// 三键导航时 WebView 已让出导航栏高度，再叠加一次就出现底部多出一段空白。
// 默认关闭该叠加（修复）；兼容模式打开时恢复旧表现，便于个别机型回退。
import { ref } from "vue";

const STORAGE_KEY = "layout_legacy_safe_area";

function read(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

// 兼容模式（旧表现）：true = 保持 Quasar 默认安全区叠加
export const legacySafeArea = ref(read());

function apply() {
  if (typeof document === "undefined") return;
  document.body.classList.toggle(
    "fix-bottom-safe-area",
    !legacySafeArea.value
  );
}

export function setLegacySafeArea(v: boolean) {
  legacySafeArea.value = v;
  try {
    localStorage.setItem(STORAGE_KEY, v ? "1" : "0");
  } catch {
    // 隐私模式下写不了本地存储，仅当前会话生效
  }
  apply();
}

// 启动时应用一次（boot 文件调用）
export function applyLayoutCompat() {
  apply();
}
