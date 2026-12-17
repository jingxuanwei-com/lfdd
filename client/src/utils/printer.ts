// 蓝牙小票机打印服务
// - 原生（Capacitor Android）：经典蓝牙 SPP + BLE 双通道，走原生插件（WebView 没有 Web Bluetooth API）
// - 桌面 / 网页（Electron、Chrome）：Web Bluetooth（仅 BLE）

// ==================== ESC/POS 指令 ====================
import str2gbk from "str2gbk";
import { encode as qrEncode } from "uqr";
import { lzoCompress } from "./lzo";

export const ESC_INIT = [0x1b, 0x40]; // ESC @ 初始化打印机
export const ESC_ALIGN_CENTER = [0x1b, 0x61, 0x01]; // ESC a 1 居中对齐
export const ESC_FEED = [0x1b, 0x64, 0x04]; // ESC d 4 走纸 4 行

// ==================== 运行环境 ====================
export function isNative(): boolean {
  return Boolean(
    (window as unknown as { Capacitor?: any }).Capacitor?.isNativePlatform?.()
  );
}

// ==================== 文本编码 ====================
// 连接方式：ble 低功耗 / spp 经典蓝牙
export type PrinterConn = "ble" | "spp";
// 编码格式：gbk 国产热敏机默认 / utf8 部分机型支持
export type PrinterEncoding = "gbk" | "utf8";

// 国产热敏机按 GBK 解释字节流，发 UTF-8 中文会乱码
// str2gbk：纯浏览器 GBK 编码（<1KB，基于 TextDecoder 反查实现）
export function encodeGbk(text: string): Uint8Array {
  return str2gbk(text, { onAlloc: len => new Uint8Array(len) });
}

// 按设备编码格式编码文本（utf8 机型发 UTF-8，gbk 机型发 GBK）
export function encodeText(
  text: string,
  enc: PrinterEncoding = "gbk"
): Uint8Array {
  return enc === "utf8" ? new TextEncoder().encode(text) : encodeGbk(text);
}

// 组装测试小票数据：初始化 + 居中 + 文案 + 换行 + 走纸
export function buildTestPayload(encoding: PrinterEncoding = "gbk"): number[] {
  return [
    ...ESC_INIT,
    ...ESC_ALIGN_CENTER,
    ...encodeText("你好 蓝牙小票机", encoding),
    0x0a,
    0x0a,
    ...ESC_FEED
  ];
}

// ==================== 订单小票 ====================
export interface ReceiptItem {
  name: string;
  spec: string;
  qty: number;
  price: number; // 单价，分
}
export interface ReceiptOrder {
  orderNo: string;
  createdAt: string; // 2026-11-14 12:00:00
  count: number; // 商品总件数
  total: number; // 合计，分
  paid?: number; // 实付，分；0 或与合计相同表示未单独记录
  items: ReceiptItem[];
}

// 按视觉宽度折行（文字可以换行，全字符不切半）
function wrapByWidth(s: string, maxW: number): string[] {
  const rows: string[] = [];
  let cur = "";
  let w = 0;
  for (const ch of s) {
    const cw = displayWidth(ch);
    if (cur !== "" && w + cw > maxW) {
      rows.push(cur);
      cur = ch;
      w = cw;
    } else {
      cur += ch;
      w += cw;
    }
  }
  if (cur !== "") rows.push(cur);
  return rows;
}

// 视觉宽度：全角字符（中日韩等）按 2 列计算，58mm 纸约 32 列
function displayWidth(s: string): number {
  let w = 0;
  for (const ch of s) {
    const code = ch.codePointAt(0) ?? 0;
    // 中日韩表意文字/全角形式 + 全角符号（￥ 等 U+FFE0~EE）
    if ((code > 0x1100 && code <= 0xff60) || (code >= 0xffe0 && code <= 0xffee))
      w += 2;
    else w += 1;
  }
  return w;
}
function padEndW(s: string, width: number): string {
  let out = s;
  while (displayWidth(out) < width) out += " ";
  return out;
}
function padStartW(s: string, width: number): string {
  let out = s;
  while (displayWidth(out) < width) out = " " + out;
  return out;
}

// 组装订单小票：初始化 + 居中放大标题 + 单号/时间 + 明细 + 合计 + 走纸切纸
export function buildOrderPayload(
  o: ReceiptOrder,
  encoding: PrinterEncoding = "gbk"
): number[] {
  const lines: string[] = [
    `吉祥${o.orderNo}`,
    "--------------------------------"
  ];
  for (const it of o.items) {
    // 名称不打印规格（单位），只留商品名
    const label = it.name;
    // 明细：价格固定在右侧列（数量x单价=小计，单价一位小数）；
    // 名称过长时折行续打（文字可错位），价格列不错位
    const unit = (it.price / 100).toFixed(1);
    const subtotal = ((it.price * it.qty) / 100).toFixed(1);
    const right = padStartW(`${it.qty} x${unit}=`, 9) + padStartW(subtotal, 6);
    const nameW = Math.max(32 - displayWidth(right), 4);
    const segs = wrapByWidth(label, nameW);
    for (let j = 0; j < segs.length; j++) {
      // 只有最后一行补空格接价格，前面的名称行顶格换行
      const seg = segs[j]!;
      lines.push(j === segs.length - 1 ? padEndW(seg, nameW) + right : seg);
    }
  }
  lines.push("--------------------------------");
  // 合计：总价右对齐到纸宽（与明细小计同列），按价格宽度动态留空，超长不换行
  const totalStr = `￥${(o.total / 100).toFixed(1)}`;
  lines.push(
    padEndW("合计", Math.max(32 - displayWidth(totalStr), 4)) + totalStr
  );
  // 实付与合计不同时补一行，便于对账
  if (o.paid && o.paid !== o.total) {
    const paidStr = `￥${(o.paid / 100).toFixed(1)}`;
    lines.push(
      padEndW("实付", Math.max(32 - displayWidth(paidStr), 4)) + paidStr
    );
  }
  lines.push(padEndW(`共 ${o.count} 件`, 24));

  const parts: Uint8Array[] = [
    new Uint8Array(ESC_INIT),
    // ESC ! 选字体：本机实测 0x10 = 瘦长体（0x08 是加粗、0x20 变宽），
    // 紧跟在 INIT 后、且不发 GS ! 等可能覆盖样式的大命令（与字体测试票同一路径）
    new Uint8Array([0x1b, 0x21, 0x10]),
    new Uint8Array(ESC_ALIGN_CENTER),
    encodeText(lines[0] ?? "订单小票", encoding),
    new Uint8Array([0x0a]),
    new Uint8Array([0x1b, 0x61, 0x00]), // ESC a 0 左对齐
    encodeText(lines.slice(1).join("\n"), encoding),
    new Uint8Array(ESC_FEED),
    new Uint8Array([0x1d, 0x56, 0x41, 0x03]) // GS V A 3 走纸并切纸
  ];
  const total = parts.reduce((n, p) => n + p.length, 0);
  const payload = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    payload.set(p, offset);
    offset += p.length;
  }
  return Array.from(payload);
}

// 组装二维码小票：仅二维码 + 一行说明文字 + 走纸切纸（不打印链接地址）
// 二维码内容按 UTF-8 发送（链接为 ASCII，各编码下字节一致）
export function buildQrPayload(
  text: string,
  caption = "",
  encoding: PrinterEncoding = "gbk"
): number[] {
  const data = new TextEncoder().encode(text);
  const len = data.length;
  const storeTotal = len + 3; // pL pH = 数据长度 + 3

  const parts: Uint8Array[] = [
    new Uint8Array(ESC_INIT),
    new Uint8Array(ESC_ALIGN_CENTER),
    // GS ( k 设置二维码：模型 2
    new Uint8Array([0x1d, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00]),
    // GS ( k 模块大小 5 点
    new Uint8Array([0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, 0x05]),
    // GS ( k 纠错等级 M
    new Uint8Array([0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31]),
    // GS ( k 存储二维码数据
    new Uint8Array([
      0x1d,
      0x28,
      0x6b,
      storeTotal & 0xff,
      (storeTotal >> 8) & 0xff,
      0x31,
      0x50,
      0x30
    ]),
    data,
    // GS ( k 打印二维码
    new Uint8Array([0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30]),
    new Uint8Array([0x0a]),
    ...(caption ? [encodeText(`${caption}\n`, encoding)] : []),
    new Uint8Array(ESC_FEED),
    new Uint8Array([0x1d, 0x56, 0x41, 0x03]) // GS V A 3 走纸并切纸
  ];

  const total = parts.reduce((n, p) => n + p.length, 0);
  const payload = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    payload.set(p, offset);
    offset += p.length;
  }
  return Array.from(payload);
}

// ==================== 原生：经典蓝牙 SPP ====================
export interface SppDevice {
  address: string;
  name: string;
}

function sppApi(): any {
  const api = (window as unknown as { bluetoothSerial?: any }).bluetoothSerial;
  if (!api) throw new Error("SPP 插件未加载，请执行 npx cap sync 后重启应用");
  return api;
}

// cordova 插件是回调风格，包一层 Promise 并加超时
function sppCall<T>(
  run: (ok: (v: T) => void, fail: (e: unknown) => void) => void,
  timeoutMs = 15000
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("蓝牙操作超时")),
      timeoutMs
    );
    run(
      v => {
        clearTimeout(timer);
        resolve(v);
      },
      e => {
        clearTimeout(timer);
        reject(
          new Error(
            typeof e === "string" ? e : (e as any)?.message || String(e)
          )
        );
      }
    );
  });
}

// Android 12+ 运行时权限兜底：老 cordova SPP 插件（2018 年）不申请 BLUETOOTH_CONNECT/SCAN，
// 未授权直接调 getBondedDevices/startDiscovery 会抛 SecurityException → 应用闪退。
// 借 BLE 插件的 initialize（会弹「附近设备」授权并等授权结果）先把权限拿到手。
async function ensureBtPermission(): Promise<void> {
  if (!isNative()) return;
  try {
    await bleApi().initialize({ androidNeverForLocation: true });
  } catch (e) {
    const msg = String((e as any)?.message || e || "");
    if (/BLE is not supported/i.test(msg)) return; // 无 BLE 的设备无法经此渠道授权，只能直接尝试
    if (/permission/i.test(msg)) {
      throw new Error(
        "蓝牙权限未授予，请在系统设置里允许本应用的「附近设备」权限后重试"
      );
    }
    throw e;
  }
}

// 已配对的经典蓝牙设备
export async function sppList(): Promise<SppDevice[]> {
  await ensureBtPermission();
  return sppCall<SppDevice[]>((ok, fail) => sppApi().list(ok, fail));
}

// 经典蓝牙搜索：扫描附近「未配对」设备（不返回已保存的设备）
// onDevice 每发现一个新设备回调一次；扫描结束（约 12 秒）时 resolve 完整列表
export async function sppDiscover(
  onDevice?: (d: SppDevice) => void
): Promise<SppDevice[]> {
  await ensureBtPermission();
  const api = sppApi();
  const found = new Map<string, SppDevice>();
  const emit = (raw: SppDevice) => {
    if (!raw?.address || found.has(raw.address)) return;
    const d: SppDevice = { address: raw.address, name: raw.name || "" };
    found.set(d.address, d);
    onDevice?.(d);
  };
  api.setDeviceDiscoveredListener(emit);
  try {
    const list = await sppCall<SppDevice[]>(
      (ok, fail) => api.discoverUnpaired(ok, fail),
      30000
    );
    list?.forEach(emit);
    return Array.from(found.values());
  } finally {
    try {
      api.clearDeviceDiscoveredListener();
    } catch {
      // 忽略：部分版本无此方法
    }
  }
}

// 经典蓝牙打印：连接 → 写入 → 等排空 → 断开，返回设备名
export async function sppPrint(
  device: SppDevice,
  payload: number[]
): Promise<string> {
  await ensureBtPermission(); // connect 同样需要 BLUETOOTH_CONNECT，缺失会闪退
  const api = sppApi();
  await sppCall<void>((ok, fail) => api.connect(device.address, ok, fail));
  try {
    // 连接回调刚返回时底层通道未必就绪，稍等再写，减少首包丢失
    await new Promise(r => setTimeout(r, 150));
    // 插件的 write 是「入队即 success」（BluetoothSerial.java:128-132），此时数据
    // 还在队列里没发到打印机，立刻 disconnect 会把 socket 关掉 → 提示已发送但不打印。
    // 分块写入 + 按包大小等排空（SPP 速率远高于此，够用），再断开。
    const chunkSize = 512;
    const drainMs = Math.min(1000, 300 + Math.ceil(payload.length / 8));
    for (let off = 0; off < payload.length; off += chunkSize) {
      if (off > 0) await new Promise(r => setTimeout(r, 100));
      const slice = new Uint8Array(payload.slice(off, off + chunkSize));
      await sppCall<void>((ok, fail) => api.write(slice.buffer, ok, fail));
    }
    await new Promise(r => setTimeout(r, drainMs));
    return device.name || "未知设备";
  } finally {
    // 尽力断开，失败忽略
    sppCall<void>((ok, fail) => api.disconnect(ok, fail), 3000).catch(
      () => undefined
    );
  }
}

// ==================== 原生：BLE ====================
interface BleCharacteristic {
  uuid: string;
  properties?: {
    write?: boolean;
    writeWithoutResponse?: boolean;
    notify?: boolean;
    indicate?: boolean;
  };
}
interface BleService {
  uuid: string;
  characteristics: BleCharacteristic[];
}
interface BleApi {
  initialize(o?: { androidNeverForLocation?: boolean }): Promise<void>;
  requestDevice(
    o?: Record<string, unknown>
  ): Promise<{ deviceId: string; name?: string }>;
  connect(o: { deviceId: string }): Promise<void>;
  disconnect(o: { deviceId: string }): Promise<void>;
  getServices(o: { deviceId: string }): Promise<{ services: BleService[] }>;
  getMtu(o: { deviceId: string }): Promise<{ value: number }>;
  write(o: {
    deviceId: string;
    service: string;
    characteristic: string;
    value: string;
  }): Promise<void>;
  writeWithoutResponse(o: {
    deviceId: string;
    service: string;
    characteristic: string;
    value: string;
  }): Promise<void>;
  startNotifications(o: {
    deviceId: string;
    service: string;
    characteristic: string;
  }): Promise<unknown>;
  stopNotifications(o: {
    deviceId: string;
    service: string;
    characteristic: string;
  }): Promise<unknown>;
  // 蓝牙搜索
  addListener(
    event: string,
    cb: (r: any) => void
  ): Promise<{ remove(): Promise<void> }>;
  requestLEScan(o: Record<string, unknown>): Promise<void>;
  stopLEScan(): Promise<void>;
}

function bleApi(): BleApi {
  const api = (window as unknown as { Capacitor?: any }).Capacitor?.Plugins
    ?.BluetoothLe;
  if (!api) throw new Error("BLE 插件未加载，请执行 npx cap sync 后重启应用");
  return api;
}

// 初始化 BLE：Android 上会弹「附近设备」运行时权限（SPP 也依赖这次授权）
export function bleInit(): Promise<void> {
  return bleApi().initialize({ androidNeverForLocation: true });
}

// 系统设备选择弹窗 → 连接 → 打印
export async function blePrint(payload: number[]): Promise<string> {
  const device = await bleApi().requestDevice({}); // 弹系统设备选择框
  return blePrintTo(device.deviceId, payload, device.name);
}

// 连接指定 BLE 设备并打印（用于搜索列表点击打印），返回设备名
export async function blePrintTo(
  deviceId: string,
  payload: number[],
  name = ""
): Promise<string> {
  const api = bleApi();
  await api.connect({ deviceId });
  try {
    // GATT 服务发现常滞后于连接返回（打印机有时要几百毫秒才暴露特征），
    // 立即 getServices 会拿到空/不全的列表 → 重试几次直到找到可写特征
    let target: {
      service: string;
      characteristic: string;
      useResponse: boolean;
    } | null = null;
    let svcCount = 0;
    for (let i = 0; i < 6 && !target; i++) {
      const { services } = await api.getServices({ deviceId });
      svcCount = services?.length ?? 0;
      target = findWritable(services ?? []);
      if (!target) await new Promise(r => setTimeout(r, 300));
    }
    if (!target) {
      throw new Error(
        svcCount === 0
          ? "已连接但未发现任何蓝牙服务，可能是连错了设备或打印机正忙，请重试"
          : `已连接但未找到可写特征（发现 ${svcCount} 个服务），请确认这是 BLE 小票机`
      );
    }

    // 单次写入上限 = MTU - 3（ATT 协议头）
    let mtu = 23;
    try {
      mtu = (await api.getMtu({ deviceId })).value;
    } catch {
      // 取不到就按最小值保守分片
    }
    const chunkSize = Math.max(20, mtu - 3);

    const bytes = new Uint8Array(payload);
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const opts = {
        deviceId,
        service: target.service,
        characteristic: target.characteristic,
        value: toHex(bytes.subarray(i, i + chunkSize)) // 原生插件的 value 要求 hex 字符串
      };
      if (target.useResponse) {
        await api.write(opts);
      } else {
        await api.writeWithoutResponse(opts);
      }
    }
    return name || "未知设备";
  } finally {
    api.disconnect({ deviceId }).catch(() => undefined);
  }
}

// ==================== 标签打印（汉印 HM-T260 标签机） ====================
// 协议来自汉码小程序逆向：GATT 服务 FF00，可写特征 FF02；
// 打印前先发握手查询（ESC FS& ' V1 ' getval "printer_name" CRLF），
// 打印机以 "SHEC" 前缀响应；标签数据再按 MTU 分块写入同一特征。

// 握手指令（hex 字符串，原生插件 value 要求 hex）
export const LABEL_HANDSHAKE_HEX =
  "1b1c262056312067657476616c20227072696e7465725f6e616d65220d0a";

export interface LabelContent {
  text: string;
  qr?: string; // 二维码内容（可选，渲染在文本右侧）
}

export interface LabelOptions {
  widthMm?: number; // 打印宽度 mm，默认 40
  heightMm?: number; // 标签高度 mm，默认 30
  copies?: number; // 打印份数，默认 1
  dpi?: number; // 打印头 dpi，默认 203
}

function mmToPx(mm: number, dpi: number): number {
  return Math.round((mm / 25.4) * dpi);
}

// 用 canvas 把标签内容渲染成 1bpp 单色位图（汉印固件只吃位图，不走文本指令）
// blackIsOne：CPCL 黑=1；TSPL 黑=0（与汉码 SDK overwriteImageData 一致）
function renderLabelBitmap(
  c: LabelContent,
  wPx: number,
  hPx: number,
  blackIsOne: boolean
): { bytes: Uint8Array; widthBytes: number; height: number } {
  const canvas = document.createElement("canvas");
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, wPx, hPx);
  ctx.fillStyle = "#000";

  let textRight = wPx - 8;
  if (c.qr) {
    const qr = qrEncode(c.qr, { ecc: "M" });
    const maxQr = Math.min(hPx - 16, Math.round(wPx * 0.5));
    const scale = Math.max(1, Math.floor(maxQr / qr.size));
    const size = qr.size * scale;
    const ox = wPx - size - 8;
    const oy = Math.round((hPx - size) / 2);
    for (let y = 0; y < qr.size; y++) {
      for (let x = 0; x < qr.size; x++) {
        if (qr.data[y]?.[x])
          ctx.fillRect(ox + x * scale, oy + y * scale, scale, scale);
      }
    }
    textRight = ox - 8;
  }

  const text = c.text.trim();
  if (text) {
    const maxW = textRight - 8;
    let fontSize = Math.round(hPx * 0.18);
    let lines: string[] = [];
    for (;;) {
      ctx.font = `bold ${fontSize}px sans-serif`;
      lines = [];
      let cur = "";
      for (const ch of text) {
        if (ch === "\n") {
          lines.push(cur);
          cur = "";
          continue;
        }
        const t = cur + ch;
        if (cur && ctx.measureText(t).width > maxW) {
          lines.push(cur);
          cur = ch;
        } else {
          cur = t;
        }
      }
      if (cur) lines.push(cur);
      if (lines.length * Math.round(fontSize * 1.3) <= hPx - 16 || fontSize <= 14)
        break;
      fontSize -= 2;
    }
    const lineH = Math.round(fontSize * 1.3);
    let y = Math.max(8, Math.round((hPx - lines.length * lineH) / 2));
    ctx.textBaseline = "top";
    for (const ln of lines) {
      ctx.fillText(ln, 8, y);
      y += lineH;
    }
  }

  const img = ctx.getImageData(0, 0, wPx, hPx).data;
  const wBytes = wPx / 8;
  const bytes = new Uint8Array(wBytes * hPx);
  let o = 0;
  for (let y = 0; y < hPx; y++) {
    for (let xb = 0; xb < wBytes; xb++) {
      let b = 0;
      for (let i = 0; i < 8; i++) {
        const idx = (y * wPx + xb * 8 + i) * 4;
        const gray =
          0.299 * img[idx]! + 0.587 * img[idx + 1]! + 0.114 * img[idx + 2]!;
        const black = gray <= 180;
        b = (b << 1) | (blackIsOne ? (black ? 1 : 0) : black ? 0 : 1);
      }
      bytes[o++] = b;
    }
  }
  return { bytes, widthBytes: wBytes, height: hPx };
}

function asciiBytes(s: string): number[] {
  return Array.from(s, ch => ch.charCodeAt(0) & 0xff);
}

// CPCL 打印数据（与汉码 SDK 同格式，适用于 print_mode=CPCL 的机型）：
// ! 0 200 200 <hPx> <copies> / CGLZO <wBytes> <hPx> 0 0 <len> / LZO位图 / FORM / PRINT
export function buildCpclLabelPayload(
  c: LabelContent,
  opt: LabelOptions = {}
): number[] {
  const wMm = opt.widthMm ?? 40;
  const hMm = opt.heightMm ?? 30;
  const dpi = opt.dpi ?? 203;
  const copies = opt.copies ?? 1;
  const wPx = Math.ceil(mmToPx(wMm, dpi) / 8) * 8;
  const hPx = mmToPx(hMm, dpi);
  const bmp = renderLabelBitmap(c, wPx, hPx, true);
  const lzo = lzoCompress(bmp.bytes);
  return [
    // SDK 实际输出在头与 CGLZO 之间有两个 CRLF（depth 为空时仍插入了换行）
    ...asciiBytes(`! 0 200 200 ${hPx} ${copies}\r\n\r\n`),
    ...asciiBytes(`CGLZO ${bmp.widthBytes} ${hPx} 0 0 ${lzo.length}\r\n`),
    ...Array.from(lzo),
    ...asciiBytes("\r\nFORM\r\nPRINT\r\n")
  ];
}

// ZPL 打印数据（与汉码 SDK 同格式：~DGR 定义 LZO 位图 + ^XGR 输出 + ^XZ）
export function buildZplLabelPayload(
  c: LabelContent,
  opt: LabelOptions = {}
): number[] {
  const wMm = opt.widthMm ?? 40;
  const hMm = opt.heightMm ?? 30;
  const dpi = opt.dpi ?? 203;
  const copies = opt.copies ?? 1;
  const wPx = Math.ceil(mmToPx(wMm, dpi) / 8) * 8;
  const hPx = mmToPx(hMm, dpi);
  const bmp = renderLabelBitmap(c, wPx, hPx, true);
  const lzo = lzoCompress(bmp.bytes);
  const def = `~DGR:iZPL.GRF,${bmp.widthBytes * hPx},${bmp.widthBytes},:LZO:${lzo.length},`;
  return [
    ...asciiBytes("^XA\r\n"),
    ...asciiBytes("^MNW\r\n"),
    ...asciiBytes("^XZ\r\n"),
    ...asciiBytes(def),
    ...Array.from(lzo),
    ...asciiBytes("\r\n^XA\r\n"),
    ...asciiBytes(`^PQ${copies}\r\n`),
    ...asciiBytes(`^PW${mmToPx(wMm, dpi)}\r\n`),
    ...asciiBytes("^FO0,0\r\n"),
    ...asciiBytes("^XGR:iZPL.GRF,1,1\r\n"),
    ...asciiBytes("^XZ\r\n")
  ];
}

// ESC / ESC_POLI 打印数据：1B 12 43 1B 12 43 前缀由调用方先发，
// 本体 = 1D 76 30 30 + 宽(2LE) + 高(2LE) + 长度(4LE) + LZO 位图 + 0x0C（ESC）/ 1D 66 C0 03（ESC_POLI）
export const LABEL_ESC_PREFIX = [0x1b, 0x12, 0x43, 0x1b, 0x12, 0x43];

// 浓度档位映射（SDK：depthInstruct ESC_POLI → 1D 73 65 74 63 <hex(y[depth])>）
const ESC_POLI_DENSITY_HEX = [0x23, 0x37, 0x4b, 0x5f];

interface LabelBitmap {
  bytes: Uint8Array;
  widthBytes: number;
  height: number;
}

// 把 1bpp 位图编码为 ESC / ESC_POLI 切片数据（不含 1B 12 43 前缀）
function encodeEscRasterBitmap(
  bmp: LabelBitmap,
  wMm: number,
  hMm: number,
  opt: { density?: number | undefined } = {},
  poli = false
): number[] {
  const hPx = bmp.height;
  // SDK 对 ESC/ESC_POLI 会把位图按高度切片：slice = round(宽mm*高mm/300)
  let sliceCount = Math.max(1, Math.round((wMm * hMm) / 300));
  sliceCount = Math.min(sliceCount, hPx);
  const hSlice = Math.floor(hPx / sliceCount);
  const out: number[] = [];
  for (let s = 0; s < sliceCount; s++) {
    const y0 = s * hSlice;
    const y1 = s === sliceCount - 1 ? hPx : (s + 1) * hSlice;
    const rows = y1 - y0;
    const sub = bmp.bytes.subarray(y0 * bmp.widthBytes, y1 * bmp.widthBytes);
    const lzo = lzoCompress(sub);
    const n = lzo.length;
    out.push(
      0x1b, 0x61, 0x00, // ESC a 0：左对齐
      ...(opt.density != null
        ? [0x1d, 0x73, 0x65, 0x74, 0x63, ESC_POLI_DENSITY_HEX[opt.density & 3]!]
        : []),
      0x1d, 0x76, 0x30, 0x30,
      bmp.widthBytes & 0xff, (bmp.widthBytes >> 8) & 0xff,
      rows & 0xff, (rows >> 8) & 0xff,
      n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >> 24) & 0xff,
      ...Array.from(lzo)
    );
  }
  if (poli) out.push(0x1d, 0x66, 0xc0, 0x03);
  else out.push(0x0c);
  return out;
}

export function buildEscRasterPayload(
  c: LabelContent,
  opt: LabelOptions & { density?: number } = {},
  poli = false
): number[] {
  const wMm = opt.widthMm ?? 40;
  const hMm = opt.heightMm ?? 30;
  const dpi = opt.dpi ?? 203;
  const wPx = Math.ceil(mmToPx(wMm, dpi) / 8) * 8;
  const hPx = mmToPx(hMm, dpi);
  const bmp = renderLabelBitmap(c, wPx, hPx, true);
  return encodeEscRasterBitmap(
    bmp,
    wMm,
    hMm,
    { density: opt.density },
    poli
  );
}

// 价格标签：第一行商品名，下一行居中打印价格（黑=1 位图 → ESC_POLI 切片数据）
export function buildPriceLabelPayload(
  name: string,
  priceText: string,
  opt: LabelOptions = {}
): number[] {
  const wMm = opt.widthMm ?? 40;
  const hMm = opt.heightMm ?? 30;
  const dpi = opt.dpi ?? 203;
  const wPx = Math.ceil(mmToPx(wMm, dpi) / 8) * 8;
  const hPx = mmToPx(hMm, dpi);
  const canvas = document.createElement("canvas");
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, wPx, hPx);
  ctx.fillStyle = "#000";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const maxW = wPx - 16;
  const NAME_FONT =
    '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", "Source Han Sans SC", sans-serif';
  const PRICE_FONT =
    '"Bahnschrift", "DIN Alternate", "Arial Rounded MT Bold", "Segoe UI", "Microsoft YaHei", sans-serif';
  // 商品名：靠上放置，按宽度自动缩小字号，仍放不下则折成多行
  let nameFont = Math.min(Math.round(hPx * 0.22), 44);
  let nameLines: string[] = [];
  for (;;) {
    ctx.font = `700 ${nameFont}px ${NAME_FONT}`;
    nameLines = [];
    let cur = "";
    for (const ch of name) {
      const t = cur + ch;
      if (cur && ctx.measureText(t).width > maxW) {
        nameLines.push(cur);
        cur = ch;
      } else {
        cur = t;
      }
    }
    if (cur) nameLines.push(cur);
    if (nameLines.length <= 2 || nameFont <= 12) break;
    nameFont -= 2;
  }
  const nameLineH = Math.round(nameFont * 1.2);
  let y = Math.max(6, Math.round(hPx * 0.06));
  ctx.font = `700 ${nameFont}px ${NAME_FONT}`;
  for (const ln of nameLines) {
    ctx.fillText(ln, wPx / 2, y + nameLineH / 2);
    y += nameLineH;
  }
  // 价格：在商品名下方剩余区域内尽量放大并居中（粗体数字字体）
  const priceAreaTop = y + Math.round(hPx * 0.03);
  const priceAreaBottom = hPx - Math.max(4, Math.round(hPx * 0.05));
  const availH = Math.max(16, priceAreaBottom - priceAreaTop);
  let priceFont = Math.min(
    Math.round(hPx * 0.42),
    Math.floor(availH / 1.1),
    120
  );
  priceFont = Math.max(priceFont, 14);
  for (;;) {
    ctx.font = `900 ${priceFont}px ${PRICE_FONT}`;
    if (ctx.measureText(priceText).width <= maxW || priceFont <= 14) break;
    priceFont -= 2;
  }
  const priceMidY = priceAreaTop + availH / 2;
  ctx.font = `900 ${priceFont}px ${PRICE_FONT}`;
  ctx.fillText(priceText, wPx / 2, priceMidY);

  // 转 1bpp 位图（黑=1，MSB 在前）
  const img = ctx.getImageData(0, 0, wPx, hPx).data;
  const wBytes = wPx / 8;
  const bytes = new Uint8Array(wBytes * hPx);
  let o = 0;
  for (let py = 0; py < hPx; py++) {
    for (let xb = 0; xb < wBytes; xb++) {
      let b = 0;
      for (let i = 0; i < 8; i++) {
        const idx = (py * wPx + xb * 8 + i) * 4;
        const gray =
          0.299 * img[idx]! + 0.587 * img[idx + 1]! + 0.114 * img[idx + 2]!;
        b = (b << 1) | (gray <= 180 ? 1 : 0);
      }
      bytes[o++] = b;
    }
  }
  return encodeEscRasterBitmap(
    { bytes, widthBytes: wBytes, height: hPx },
    wMm,
    hMm,
    {},
    true
  );
}

// TSPL 打印数据（与汉码 SDK 同格式：GAP/SIZE/CLS + LZO 压缩 BITMAP + PRINT）
export function buildTsplLabelPayload(
  c: LabelContent,
  opt: LabelOptions = {}
): number[] {
  const wMm = opt.widthMm ?? 40;
  const hMm = opt.heightMm ?? 30;
  const dpi = opt.dpi ?? 203;
  const copies = opt.copies ?? 1;
  const wPx = Math.ceil(mmToPx(wMm, dpi) / 8) * 8;
  const hPx = mmToPx(hMm, dpi);
  const bmp = renderLabelBitmap(c, wPx, hPx, false);
  const lzo = lzoCompress(bmp.bytes);
  const n = lzo.length;
  const lenBytes = [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >> 24) & 0xff];
  const header =
    "GAP 1,0\n      " +
    `SIZE ${wMm} mm, ${hMm} mm\n              CLS\n              BITMAP 0,0,${bmp.widthBytes},${hPx},16,`;
  return [
    ...asciiBytes(header),
    ...lenBytes,
    ...Array.from(lzo),
    ...asciiBytes(`PRINT 1,${copies}\r\n`)
  ];
}

// 找标签机可写特征：优先 FF00 服务下的 FF02（小程序实测通道），
// 找不到再退回任意可写特征
function findLabelWritable(services: BleService[]) {
  for (const svc of services) {
    if (!/ff00/i.test(svc.uuid)) continue;
    for (const c of svc.characteristics) {
      if (/ff02/i.test(c.uuid) && c.properties?.write)
        return { service: svc.uuid, characteristic: c.uuid, useResponse: true };
      if (/ff02/i.test(c.uuid) && c.properties?.writeWithoutResponse)
        return {
          service: svc.uuid,
          characteristic: c.uuid,
          useResponse: false
        };
    }
  }
  return findWritable(services);
}

// 系统弹窗选设备 → 连接 → 握手 → 打印标签
export async function bleLabelPrint(payload: number[]): Promise<string> {
  const device = await bleApi().requestDevice({});
  return bleLabelPrintTo(device.deviceId, payload, device.name);
}

// 连接标签机并打印：握手查询 → 分块写标签数据，返回设备名
export async function bleLabelPrintTo(
  deviceId: string,
  payload: number[],
  name = "",
  opts: { prefix?: number[] } = {}
): Promise<string> {
  const api = bleApi();
  await api.connect({ deviceId });
  try {
    // GATT 发现滞后于连接返回，重试几次直到拿到可写特征
    let target: {
      service: string;
      characteristic: string;
      useResponse: boolean;
    } | null = null;
    let svcCount = 0;
    for (let i = 0; i < 6 && !target; i++) {
      const { services } = await api.getServices({ deviceId });
      svcCount = services?.length ?? 0;
      target = findLabelWritable(services ?? []);
      if (!target) await new Promise(r => setTimeout(r, 300));
    }
    if (!target) {
      throw new Error(
        svcCount === 0
          ? "已连接但未发现任何蓝牙服务，请确认是标签机且已开机"
          : `已连接但未找到可写特征（发现 ${svcCount} 个服务），请确认是汉印标签机`
      );
    }

    const writeChunk = async (hex: string) => {
      const opts = {
        deviceId,
        service: target!.service,
        characteristic: target!.characteristic,
        value: hex
      };
      if (target!.useResponse) await api.write(opts);
      else await api.writeWithoutResponse(opts);
    };

    // 握手：发 getval 查询，等打印机响应（SHEC 前缀）再发数据
    await writeChunk(LABEL_HANDSHAKE_HEX);
    await new Promise(r => setTimeout(r, 500));

    // ESC/ESC_POLI 需要先发 1B 12 43 1B 12 43 前缀
    if (opts.prefix?.length) {
      await writeChunk(toHex(new Uint8Array(opts.prefix)));
      await new Promise(r => setTimeout(r, 120));
    }

    // 标签数据分块写入，单包上限 = MTU - 3（ATT 头）
    let mtu = 23;
    try {
      mtu = (await api.getMtu({ deviceId })).value;
    } catch {
      // 取不到就按最小值保守分片
    }
    const chunkSize = Math.max(20, mtu - 3);
    const bytes = new Uint8Array(payload);
    for (let i = 0; i < bytes.length; i += chunkSize) {
      await writeChunk(toHex(bytes.subarray(i, i + chunkSize)));
    }
    return name || "未知设备";
  } finally {
    api.disconnect({ deviceId }).catch(() => undefined);
  }
}

// ================= 蓝牙搜索 =================
export interface BleScanDevice {
  deviceId: string;
  name: string;
  rssi?: number;
}

// BLE 搜索：开始扫描附近广播设备（不含已保存配对关系也能发现）
// 返回停止函数；onDevice 每发现一个新设备回调一次
export async function bleScanStart(
  onDevice: (d: BleScanDevice) => void
): Promise<() => Promise<void>> {
  const api = bleApi();
  const seen = new Set<string>();
  const sub = await api.addListener("onScanResult", (r: any) => {
    const dev = r?.device ?? {};
    const id: string = dev.deviceId ?? dev.id ?? "";
    if (!id || seen.has(id)) return;
    seen.add(id);
    onDevice({
      deviceId: id,
      name: r.localName || dev.name || "",
      rssi: r.rssi
    });
  });
  try {
    await api.requestLEScan({
      services: [],
      allowDuplicates: false,
      scanMode: 2
    });
  } catch (e) {
    await sub.remove().catch(() => undefined);
    throw e;
  }
  return async () => {
    await sub.remove().catch(() => undefined);
    await api.stopLEScan().catch(() => undefined);
  };
}

// 找第一个具备写能力的特征
function findWritable(services: BleService[]) {
  for (const svc of services) {
    for (const c of svc.characteristics) {
      if (c.properties?.write)
        return { service: svc.uuid, characteristic: c.uuid, useResponse: true };
      if (c.properties?.writeWithoutResponse)
        return {
          service: svc.uuid,
          characteristic: c.uuid,
          useResponse: false
        };
    }
  }
  return null;
}

function toHex(bytes: Uint8Array): string {
  let hex = "";
  for (const b of bytes) hex += b.toString(16).padStart(2, "0");
  return hex;
}

// ==================== Web Bluetooth（Electron / Chrome） ====================
// 常见蓝牙小票机 GATT 服务 UUID（不同厂商差异大，尽量多列）
const PRINTER_SERVICES = [
  0xff00,
  0x18f0,
  0xffe0,
  0xfff0,
  0xffe5,
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "000018f0-0000-1000-8000-00805f9b34fb",
  "0000ffe0-0000-1000-8000-00805f9b34fb",
  "0000fff0-0000-1000-8000-00805f9b34fb",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455"
];

// Web Bluetooth 没有被动扫描 API，只能弹系统设备选择框（用户勾选即"搜索"）
// 已选择的设备缓存在此，供后续点击打印
const webDevices = new Map<string, any>();

// 弹出 Web Bluetooth 设备选择框，返回选中设备（同时缓存以便打印）
export async function webBluetoothPick(): Promise<{
  deviceId: string;
  name: string;
}> {
  const bluetooth = (navigator as Navigator & { bluetooth?: any }).bluetooth;
  if (!bluetooth) {
    throw new Error(
      "当前环境不支持 Web Bluetooth（需 Chrome/Edge/Chromium 内核）"
    );
  }
  if (!window.isSecureContext) {
    throw new Error(
      "页面不在安全上下文：改用 file:// 或 localhost 加载即可，无需 HTTPS"
    );
  }

  const device = await bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: PRINTER_SERVICES
  });
  webDevices.set(device.id, device);
  return { deviceId: device.id, name: device.name || "" };
}

// GATT 连接兜底：已连接则复用，断开则重连（打印机休眠后缓存设备会处于断开态）
async function gattConnect(device: any) {
  const server = device.gatt;
  if (!server.connected) await server.connect();
  return server;
}

// 向已选择的 Web Bluetooth 设备打印
export async function webBluetoothPrintTo(
  deviceId: string,
  payload: number[]
): Promise<string> {
  const device = webDevices.get(deviceId);
  if (!device) {
    // 没缓存（如刷新过页面）则重新弹选择框
    const picked = await webBluetoothPick();
    if (picked.deviceId !== deviceId) throw new Error("设备不一致，请重新选择");
    return webBluetoothPrintTo(deviceId, payload);
  }
  const server = await gattConnect(device);
  try {
    const ch = await findWritableChar(server);
    if (!ch)
      throw new Error("已连接但未找到可写服务特征，请确认这是 BLE 小票机");

    const bytes = new Uint8Array(payload);
    const CHUNK = 180; // BLE 单包容量有限
    for (let i = 0; i < bytes.length; i += CHUNK) {
      const chunk = bytes.slice(i, i + CHUNK);
      if (ch.writeValueWithResponse) {
        await ch.writeValueWithResponse(chunk);
      } else {
        await ch.writeValue(chunk);
      }
    }
    return device.name || "未知设备";
  } finally {
    server.disconnect();
  }
}

export async function webBluetoothPrint(payload: number[]): Promise<string> {
  const picked = await webBluetoothPick();
  return webBluetoothPrintTo(picked.deviceId, payload);
}

// Web Bluetooth 标签打印：优先 FF00/FF02 特征，先握手再分块写标签数据
export async function webLabelPrintTo(
  deviceId: string,
  payload: number[],
  opts: {
    noResponse?: boolean;
    prefix?: number[] | undefined;
    chunkSize?: number;
    delayMs?: number;
  } = {}
): Promise<string> {
  const device = webDevices.get(deviceId);
  if (!device) {
    const picked = await webBluetoothPick();
    if (picked.deviceId !== deviceId) throw new Error("设备不一致，请重新选择");
    return webLabelPrintTo(deviceId, payload, opts);
  }
  const server = await gattConnect(device);
  try {
    let ch: any = null;
    let services: any[];
    try {
      services = await server.getPrimaryServices();
    } catch {
      // 连接刚建立就断开（打印机休眠等）：重连重试一次
      await server.connect();
      services = await server.getPrimaryServices();
    }
    for (const svc of services) {
      if (svc.uuid !== "0000ff00-0000-1000-8000-00805f9b34fb") continue;
      for (const c of await svc.getCharacteristics()) {
        if (
          c.uuid.indexOf("ff02") >= 0 &&
          (c.properties?.write || c.properties?.writeWithoutResponse)
        ) {
          ch = c;
          break;
        }
      }
      if (ch) break;
    }
    if (!ch) ch = await findWritableChar(server);
    if (!ch)
      throw new Error("已连接但未找到可写特征，请确认这是汉印标签机");

    const write = async (b: Uint8Array) => {
      // 小程序实测：数据必须用「无响应写」（writeNoResponse）
      if (opts.noResponse !== false && ch.writeValueWithoutResponse) {
        await ch.writeValueWithoutResponse(b);
      } else if (ch.writeValueWithResponse) {
        await ch.writeValueWithResponse(b);
      } else {
        await ch.writeValue(b);
      }
    };
    // 握手：与原生通道同一条 getval 指令
    const hb = new Uint8Array(LABEL_HANDSHAKE_HEX.length / 2);
    for (let i = 0; i < hb.length; i++)
      hb[i] = parseInt(LABEL_HANDSHAKE_HEX.substr(i * 2, 2), 16);
    for (let i = 0; i < hb.length; i += 20) {
      await write(hb.slice(i, i + 20));
      await new Promise(r => setTimeout(r, 30));
    }
    await new Promise(r => setTimeout(r, 500));

    // ESC/ESC_POLI 需要先发 1B 12 43 1B 12 43 前缀，再等 100ms 发本体
    if (opts.prefix?.length) {
      await write(new Uint8Array(opts.prefix));
      await new Promise(r => setTimeout(r, 120));
    }

    // 小程序同款：200 字节大包 + 25ms 间隔
    const bytes = new Uint8Array(payload);
    const CHUNK = opts.chunkSize ?? 200;
    const DELAY = opts.delayMs ?? 25;
    for (let i = 0; i < bytes.length; i += CHUNK) {
      await write(bytes.slice(i, i + CHUNK));
      await new Promise(r => setTimeout(r, DELAY));
    }
    await new Promise(r => setTimeout(r, 300));
    return device.name || "未知设备";
  } finally {
    server.disconnect();
    // 断开后等栈稳定，避免下一次连接立即触发 "GATT operation already in progress"
    await new Promise(r => setTimeout(r, 400));
  }
}

// 调试钩子：浏览器控制台可直接发原始字节并读 notify 响应
if (typeof window !== "undefined") (window as any).__webLabelPrintTo = webLabelPrintTo;

// ==================== 标签机私有参数协议（HM-T260LR，来自云端机型表 model_id=12） ====================
// 读写参数：1B 1C + "& V1 getkey/setkey\r\n" + 01 + 命令码(2B LE) + [长度(1B) + 值字节]
// 保存生效：& V1 do "save_param_zone" → & V1 do "reset_printer"（重启打印机）
export interface LabelParamOption {
  label: string;
  raw: number;
}
export interface LabelParamDef {
  key: string;
  name: string;
  code: number; // command_value
  encode: 1 | 2 | 4;
  unit?: string;
  scale?: number; // 输入值(单位) × scale = 设备原始值
  readOnly?: boolean;
  options?: LabelParamOption[];
}

export const LABEL_PARAMS: LabelParamDef[] = [
  {
    key: "paperType",
    name: "纸张类型",
    code: 206,
    encode: 1,
    options: [
      { label: "连续纸", raw: 0 },
      { label: "标签纸", raw: 2 },
      { label: "黑标纸", raw: 1 }
    ]
  },
  {
    key: "density",
    name: "打印浓度",
    code: 203,
    encode: 1,
    options: [
      { label: "淡", raw: 35 },
      { label: "偏淡", raw: 55 },
      { label: "正常", raw: 75 },
      { label: "偏浓", raw: 95 }
    ]
  },
  { key: "shutdownTime", name: "关机时间", code: 401, encode: 4, unit: "Min" },
  { key: "sleepTime", name: "休眠等待时间", code: 400, encode: 4, unit: "Sec" },
  {
    key: "printPosition",
    name: "起始页打印位置",
    code: 207,
    encode: 1,
    unit: "mm",
    scale: 12
  },
  {
    key: "gapFeed",
    name: "定位后走纸长度",
    code: 208,
    encode: 2,
    unit: "mm",
    scale: 12
  },
  { key: "printWidth", name: "打印宽度", code: 204, encode: 2, readOnly: true },
  {
    key: "coverFeed",
    name: "盒盖后走纸",
    code: 215,
    encode: 1,
    options: [
      { label: "禁用", raw: 0 },
      { label: "启用", raw: 1 },
      { label: "合盖定位并回退", raw: 2 }
    ]
  }
];

// 纸张学习（"纸张测试"）：GS set p <raw> 然后 GS set L
export const LABEL_PAPER_LEARN_OPTIONS: LabelParamOption[] = [
  { label: "标签纸", raw: 1 },
  { label: "连续纸", raw: 0 },
  { label: "黑标纸", raw: 2 }
];

function labelValueBytes(raw: number, encode: number): number[] {
  if (raw < 0) {
    let v = raw >>> 0;
    if (encode < 4) v = v & ((1 << (8 * encode)) - 1);
    const out: number[] = [];
    for (let i = 0; i < encode; i++) {
      out.push(v & 0xff);
      v = Math.floor(v / 256);
    }
    return out;
  }
  const out: number[] = [];
  let v = raw;
  do {
    out.push(v & 0xff);
    v = Math.floor(v / 256);
  } while (v > 0);
  return out;
}

// getkey 读参数：1b 1c "& V1 getkey\r\n" 01 <code 2LE> <encode 1B>
export function buildLabelGetParam(code: number, encode: number): number[] {
  return [
    0x1b,
    0x1c,
    ...asciiBytes("& V1 getkey\r\n"),
    0x01,
    code & 0xff,
    (code >> 8) & 0xff,
    encode
  ];
}

// setkey 写参数：1b 1c "& V1 setkey\r\n" 01 <code 2LE> <len 1B> <value bytes>
export function buildLabelSetParam(
  code: number,
  encode: number,
  raw: number
): number[] {
  const val = labelValueBytes(raw, encode);
  return [
    0x1b,
    0x1c,
    ...asciiBytes("& V1 setkey\r\n"),
    0x01,
    code & 0xff,
    (code >> 8) & 0xff,
    val.length,
    ...val
  ];
}

// 打印自检页：原始字节 1B 1B 00
export const LABEL_CMD_SELF_TEST = [0x1b, 0x1b, 0x00];

// 恢复出厂设置：& V1 do "factory_default"
export function buildLabelFactoryReset(): number[] {
  return [0x1b, 0x1c, ...asciiBytes('& V1 do "factory_default"\r\n')];
}

// 纸张学习：GS set p <raw> 之后发 GS set L
export function buildLabelPaperLearnSet(paperRaw: number): number[] {
  return [0x1d, 0x73, 0x65, 0x74, 0x70, paperRaw & 0xff];
}
export const LABEL_CMD_PAPER_LEARN_START = [0x1d, 0x73, 0x65, 0x74, 0x4c];

// 保存参数区并重启打印机（设置后必须发，否则掉电丢失）
export function buildLabelSaveZone(): number[] {
  return [0x1b, 0x1c, ...asciiBytes('& V1 do "save_param_zone"\r\n')];
}
export function buildLabelResetPrinter(): number[] {
  return [0x1b, 0x1c, ...asciiBytes('& V1 do "reset_printer"\r\n')];
}

// 把 getkey 通知里的十六进制按 encode 宽度小端有符号解码
export function decodeLabelParamRaw(
  hexList: string[],
  encode: number
): number | null {
  const candidates = hexList.filter(h => h && h !== "0101");
  const pick =
    candidates.find(h => h.length === encode * 2) ??
    candidates.find(h => h.length >= encode * 2);
  if (!pick) return null;
  const buf: number[] = [];
  for (let i = 0; i < pick.length; i += 2)
    buf.push(parseInt(pick.substr(i, 2), 16));
  let v = 0;
  for (let i = 0; i < encode; i++) v += (buf[i] ?? 0) * Math.pow(256, i);
  const half = Math.pow(256, encode) / 2;
  if (v >= half) v -= Math.pow(256, encode);
  return v;
}

export interface LabelStep {
  bytes: number[];
  // 发送后等待并收集响应（毫秒）；不填则不收集
  waitMs?: number;
  ignoreError?: boolean;
}

function hexToBytes(hex: string): Uint8Array {
  const h = hex.trim();
  const n = Math.floor(h.length / 2);
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = parseInt(h.substr(i * 2, 2), 16);
  return out;
}

// 原生通知值统一转 hex（兼容 DataView / Uint8Array / 数组 / hex 或 base64 字符串）
function notifValueToHex(v: any): string {
  if (v == null) return "";
  if (typeof v === "string") {
    const s = v.trim();
    if (!s) return "";
    if (/^[0-9a-fA-F]+$/.test(s) && s.length % 2 === 0) return s.toLowerCase();
    try {
      const bin = atob(s);
      let out = "";
      for (let i = 0; i < bin.length; i++)
        out += bin.charCodeAt(i).toString(16).padStart(2, "0");
      return out;
    } catch {
      return "";
    }
  }
  if (v instanceof ArrayBuffer) return toHex(new Uint8Array(v));
  if (ArrayBuffer.isView(v))
    return toHex(new Uint8Array(v.buffer, v.byteOffset, v.byteLength));
  if (Array.isArray(v)) return toHex(Uint8Array.from(v as number[]));
  if (typeof v === "object" && v.data != null) return notifValueToHex(v.data);
  return "";
}

// App 原生标签机会话：流程与 webLabelRun 一致，走 Capacitor BLE 插件
export async function nativeLabelRun(
  deviceId: string,
  steps: LabelStep[]
): Promise<string[][]> {
  const api = bleApi();
  await api.connect({ deviceId });
  let sub: { remove(): Promise<void> } | null = null;
  const notifyTargets: { service: string; characteristic: string }[] = [];
  try {
    let writeTarget: {
      service: string;
      characteristic: string;
      useResponse: boolean;
    } | null = null;
    let services: BleService[] = [];
    for (let i = 0; i < 6 && !writeTarget; i++) {
      services = (await api.getServices({ deviceId })).services ?? [];
      writeTarget = findLabelWritable(services);
      if (!writeTarget) await new Promise(r => setTimeout(r, 300));
    }
    if (!writeTarget)
      throw new Error("已连接但未找到可写特征，请确认这是汉印标签机");

    const rx: string[] = [];
    sub = await api.addListener("notification", (ev: any) => {
      if (ev?.deviceId && ev.deviceId !== deviceId) return;
      const hex = notifValueToHex(ev?.characteristic?.value ?? ev?.value);
      if (hex) rx.push(hex);
    });

    // 订阅 FF00 服务下所有 notify 特征，接收参数读取响应
    for (const svc of services) {
      if (!/ff00/i.test(svc.uuid)) continue;
      for (const c of svc.characteristics ?? []) {
        const isNotify =
          c.properties?.notify ||
          c.properties?.indicate ||
          /ff01|ff03/i.test(c.uuid);
        if (!isNotify) continue;
        try {
          await api.startNotifications({
            deviceId,
            service: svc.uuid,
            characteristic: c.uuid
          });
          notifyTargets.push({
            service: svc.uuid,
            characteristic: c.uuid
          });
        } catch {
          // 个别特征订阅失败不影响其它
        }
      }
    }

    const write = async (b: Uint8Array) => {
      const o = {
        deviceId,
        service: writeTarget!.service,
        characteristic: writeTarget!.characteristic,
        value: toHex(b)
      };
      if (writeTarget!.useResponse) await api.write(o);
      else await api.writeWithoutResponse(o);
    };
    const sendBytes = async (bytes: number[]) => {
      const b = new Uint8Array(bytes);
      for (let i = 0; i < b.length; i += 200) {
        await write(b.slice(i, i + 200));
        await new Promise(r => setTimeout(r, 25));
      }
    };

    // 握手（20 字节小包），等机型名（HM-T260LR = 484d2d...）响应回来再开始
    const hb = hexToBytes(LABEL_HANDSHAKE_HEX);
    for (let i = 0; i < hb.length; i += 20) {
      await write(hb.slice(i, i + 20));
      await new Promise(r => setTimeout(r, 30));
    }
    for (let i = 0; i < 40; i++) {
      if (rx.some(h => h.includes("484d2d"))) break;
      await new Promise(r => setTimeout(r, 100));
    }
    await new Promise(r => setTimeout(r, 200));
    rx.length = 0;

    const results: string[][] = [];
    for (const st of steps) {
      const start = rx.length;
      try {
        await sendBytes(st.bytes);
      } catch (e) {
        if (!st.ignoreError) throw e;
      }
      if (st.waitMs) await new Promise(r => setTimeout(r, st.waitMs));
      results.push(
        rx
          .slice(start)
          .filter(s => s !== "0101" && !s.startsWith("484d2d543236304c52"))
      );
    }
    await new Promise(r => setTimeout(r, 300));
    return results;
  } finally {
    if (sub) await sub.remove().catch(() => undefined);
    for (const t of notifyTargets) {
      await api.stopNotifications({ deviceId, ...t }).catch(() => undefined);
    }
    await api.disconnect({ deviceId }).catch(() => undefined);
    await new Promise(r => setTimeout(r, 400));
  }
}

// 统一入口：App 原生走 Capacitor BLE，浏览器走 Web Bluetooth
export function labelRun(
  deviceId: string,
  steps: LabelStep[]
): Promise<string[][]> {
  return isNative() ? nativeLabelRun(deviceId, steps) : webLabelRun(deviceId, steps);
}

// 打开标签机会话执行多步私有指令；返回每步收到的非 ACK 响应（hex 列表）
export async function webLabelRun(
  deviceId: string,
  steps: LabelStep[]
): Promise<string[][]> {
  const device = webDevices.get(deviceId);
  if (!device) {
    const picked = await webBluetoothPick();
    if (picked.deviceId !== deviceId) throw new Error("设备不一致，请重新选择");
    return webLabelRun(deviceId, steps);
  }
  const server = await gattConnect(device);
  try {
    let ch: any = null;
    let services: any[];
    try {
      services = await server.getPrimaryServices();
    } catch {
      await server.connect();
      services = await server.getPrimaryServices();
    }
    for (const svc of services) {
      if (svc.uuid !== "0000ff00-0000-1000-8000-00805f9b34fb") continue;
      for (const c of await svc.getCharacteristics()) {
        if (
          c.uuid.indexOf("ff02") >= 0 &&
          (c.properties?.write || c.properties?.writeWithoutResponse)
        ) {
          ch = c;
          break;
        }
      }
      if (ch) break;
    }
    if (!ch) ch = await findWritableChar(server);
    if (!ch) throw new Error("已连接但未找到可写特征，请确认这是汉印标签机");

    // 订阅 FF00 服务下所有 notify 特征，接收参数读取响应
    const rx: string[] = [];
    for (const svc of services) {
      if (svc.uuid !== "0000ff00-0000-1000-8000-00805f9b34fb") continue;
      for (const c of await svc.getCharacteristics()) {
        if (!c.properties?.notify) continue;
        try {
          await c.startNotifications();
        } catch {
          continue;
        }
        c.addEventListener("characteristicvaluechanged", (e: any) => {
          const v = e.target.value as DataView;
          let s = "";
          for (let i = 0; i < v.byteLength; i++)
            s += v.getUint8(i).toString(16).padStart(2, "0");
          rx.push(s);
        });
      }
    }

    const write = async (b: Uint8Array) => {
      if (ch.writeValueWithoutResponse) await ch.writeValueWithoutResponse(b);
      else await ch.writeValueWithResponse(b);
    };
    const sendBytes = async (bytes: number[]) => {
      const b = new Uint8Array(bytes);
      for (let i = 0; i < b.length; i += 200) {
        await write(b.slice(i, i + 200));
        await new Promise(r => setTimeout(r, 25));
      }
    };

    // 握手
    const hb = new Uint8Array(LABEL_HANDSHAKE_HEX.length / 2);
    for (let i = 0; i < hb.length; i++)
      hb[i] = parseInt(LABEL_HANDSHAKE_HEX.substr(i * 2, 2), 16);
    for (let i = 0; i < hb.length; i += 20) {
      await write(hb.slice(i, i + 20));
      await new Promise(r => setTimeout(r, 30));
    }
    // 打印机应答较慢：等它把机型名（HM-T260LR = 484d2d...）回上来再开始，
    // 超时 4s 也继续（避免个别固件不回）
    for (let i = 0; i < 40; i++) {
      if (rx.some(h => h.includes("484d2d"))) break;
      await new Promise(r => setTimeout(r, 100));
    }
    await new Promise(r => setTimeout(r, 200));
    rx.length = 0;

    const results: string[][] = [];
    for (const st of steps) {
      const start = rx.length;
      try {
        await sendBytes(st.bytes);
      } catch (e) {
        if (!st.ignoreError) throw e;
      }
      if (st.waitMs) await new Promise(r => setTimeout(r, st.waitMs));
      results.push(
        rx
          .slice(start)
          .filter(s => s !== "0101" && !s.startsWith("484d2d543236304c52"))
      );
    }
    await new Promise(r => setTimeout(r, 300));
    return results;
  } finally {
    server.disconnect();
    await new Promise(r => setTimeout(r, 400));
  }
}

// 遍历所有服务，返回第一个具备写能力的特征
async function findWritableChar(server: any) {
  const services = await server.getPrimaryServices();
  for (const svc of services) {
    const chars = await svc.getCharacteristics();
    for (const c of chars) {
      if (c.properties?.write || c.properties?.writeWithoutResponse) return c;
    }
  }
  return null;
}

// ==================== 错误文案 ====================
export function describeError(e: any): string {
  const name = e?.name;
  const msg = String(e?.message || e || "");
  if (name === "NotFoundError" && /cancel/i.test(msg)) return "已取消选择设备";
  if (name === "NotFoundError")
    return "未发现蓝牙设备，请确认打印机已开机并进入配对模式";
  if (name === "SecurityError") {
    return "安全限制：请确认页面以 file:// 或 localhost 加载（无需 HTTPS），且由点击按钮触发";
  }
  if (/permission/i.test(msg)) {
    return `蓝牙权限被拒绝，请在系统设置中允许本应用的「附近设备」权限：${msg}`;
  }
  return msg || "测试失败";
}
