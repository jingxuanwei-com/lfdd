// 带进度的上传请求：图片上传统一走这里，供上传按钮/识图功能展示进度与速度
import { apiPath } from "./api";
import { getAccessToken } from "./access";

export interface UploadProgress {
  percent: number; // 0-100
  speed: number; // 字节/秒
  loaded: number;
  total: number;
}

export interface PostWithProgressOptions {
  token?: string;
  onProgress?: (p: UploadProgress) => void;
}

// 解析响应：优先 JSON，失败时用文本兜底
function parseBody(xhr: XMLHttpRequest): { data: Record<string, unknown>; text: string } {
  const text = xhr.responseText || "";
  try {
    const data = JSON.parse(text) as Record<string, unknown>;
    return { data, text };
  } catch {
    return { data: {}, text };
  }
}

// 格式化速度文本：B/s、KB/s、MB/s
export function formatSpeed(bytesPerSec: number): string {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return "0 KB/s";
  if (bytesPerSec >= 1024 * 1024) {
    return `${(bytesPerSec / 1024 / 1024).toFixed(1)} MB/s`;
  }
  if (bytesPerSec >= 1024) return `${Math.round(bytesPerSec / 1024)} KB/s`;
  return `${Math.round(bytesPerSec)} B/s`;
}

// 上传 FormData（商品图片/视频等二进制）
export function uploadFormWithProgress(
  url: string,
  form: FormData,
  opts: PostWithProgressOptions = {}
): Promise<Record<string, unknown>> {
  return sendWithProgress(url, form, opts);
}

// 上传 JSON 请求体（拍照识图：图片以 data URL 放在 JSON 里）
export function postJsonWithProgress(
  url: string,
  body: unknown,
  opts: PostWithProgressOptions = {}
): Promise<Record<string, unknown>> {
  return sendWithProgress(url, JSON.stringify(body), opts, "application/json");
}

function sendWithProgress(
  url: string,
  body: FormData | string,
  opts: PostWithProgressOptions,
  contentType?: string
): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    // XHR 不走 boot 里的 fetch 补丁，必须自己改写后端地址（App 内不同源）
    xhr.open("POST", apiPath(url));
    if (opts.token) xhr.setRequestHeader("Authorization", `Bearer ${opts.token}`);
    // 开启访问限制后服务端要求带访问令牌，否则会被拦成伪装 404
    const access = getAccessToken();
    if (access) xhr.setRequestHeader("X-Access-Token", access);
    if (contentType) xhr.setRequestHeader("Content-Type", contentType);

    let startTime = 0;
    let lastTime = 0;
    let lastLoaded = 0;
    let lastSpeed = 0;

    xhr.upload.onprogress = e => {
      if (!e.lengthComputable) return;
      const now = performance.now();
      if (!startTime) {
        startTime = now;
        lastTime = now;
      }
      // 速度用最近一段区间的增量计算，再做平滑，避免数字乱跳
      const dt = (now - lastTime) / 1000;
      if (dt >= 0.2) {
        const instant = (e.loaded - lastLoaded) / dt;
        lastSpeed = lastSpeed > 0 ? lastSpeed * 0.6 + instant * 0.4 : instant;
        lastTime = now;
        lastLoaded = e.loaded;
      }
      opts.onProgress?.({
        percent: Math.min(100, Math.round((e.loaded / e.total) * 100)),
        speed: lastSpeed,
        loaded: e.loaded,
        total: e.total
      });
    };

    xhr.onload = () => {
      const { data, text } = parseBody(xhr);
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data);
        return;
      }
      const message =
        typeof data.message === "string"
          ? data.message
          : text || `请求失败（${xhr.status}）`;
      const err = new Error(message) as Error & { status?: number };
      err.status = xhr.status;
      reject(err);
    };

    xhr.onerror = () => reject(new Error("网络异常，请重试"));
    xhr.onabort = () => reject(new Error("上传已取消"));
    xhr.send(body);
  });
}
