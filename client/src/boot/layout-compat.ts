import { applyLayoutCompat } from "@/utils/layoutCompat";

// 启动即按本地设置应用底部安全区兼容类（默认修复三键导航底部被顶起的问题）
export default () => {
  applyLayoutCompat();
};
