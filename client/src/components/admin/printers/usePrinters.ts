// 打印机面板共享状态：扫描结果、状态提示与测试打印。
import { inject, onUnmounted, provide, ref, type InjectionKey } from "vue";
import {
  bleInit,
  bleLabelPrintTo,
  blePrintTo,
  bleScanStart,
  buildEscRasterPayload,
  encodeText,
  isNative,
  LABEL_ESC_PREFIX,
  sppDiscover,
  sppPrint,
  webBluetoothPick,
  webBluetoothPrintTo,
  webLabelPrintTo,
  type BleScanDevice,
  type PrinterEncoding,
  type SppDevice
} from "@/utils/printer";
import type { SavedPrinter } from "@/utils/printerStore";
import { describeError } from "../adminShared";

// 组装测试小票（按设备编码格式）
function buildTestPayload(enc: PrinterEncoding = "gbk") {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const lines = [
    "--------------------------------",
    "你好 蓝牙小票机",
    `当前时间：${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ` +
      `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`,
    "--------------------------------"
  ];
  // ESC/POS：初始化 + 居中放大 + 文本 + 走纸切纸
  const parts: Uint8Array[] = [
    new Uint8Array([0x1b, 0x40]), // ESC @ 初始化
    new Uint8Array([0x1b, 0x61, 0x01]), // ESC a 1 居中
    new Uint8Array([0x1d, 0x21, 0x11]), // GS ! 双倍宽高
    encodeText(lines.join("\n"), enc),
    new Uint8Array([0x1b, 0x61, 0x00]), // ESC a 0 左对齐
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

function createPrinters() {
  const scanning = ref(false);
  const status = ref("");
  const statusOk = ref(false);
  const bleDevices = ref<BleScanDevice[]>([]);
  const sppDevices = ref<SppDevice[]>([]);
  let stopBle: (() => Promise<void>) | null = null;

  // 测试打印：小票机发测试小票，标签机走 ESC_POLI 协议打印测试标签
  async function testPrinter(p: SavedPrinter) {
    if (p.transport === "wifi") {
      statusOk.value = false;
      status.value = "WiFi 打印即将支持，暂无法测试";
      return;
    }
    if (p.kind === "label") {
      // HM-T260 实测：ESC_POLI 打印语言（print_mode=5），SDK 按标签面积切片
      const payload = buildEscRasterPayload({ text: `吉祥 ${p.name}` }, {}, true);
      try {
        const name = isNative()
          ? await bleLabelPrintTo(p.id, payload, p.name, {
              prefix: LABEL_ESC_PREFIX
            })
          : await webLabelPrintTo(p.id, payload, { prefix: LABEL_ESC_PREFIX });
        statusOk.value = true;
        status.value = `已发送至 ${name}，请查看标签机出纸`;
      } catch (e) {
        statusOk.value = false;
        status.value = `测试失败：${describeError(e)}`;
      }
      return;
    }
    try {
      const payload = buildTestPayload(p.encoding);
      const name =
        p.conn === "spp"
          ? await sppPrint({ address: p.id, name: p.name }, payload)
          : isNative()
            ? await blePrintTo(p.id, payload, p.name)
            : await webBluetoothPrintTo(p.id, payload);
      statusOk.value = true;
      status.value = `已连接「${name}」，测试小票已发送，请查看打印机出纸`;
    } catch (e) {
      statusOk.value = false;
      status.value = describeError(e);
    }
  }

  // 开始搜索：
  // - 原生：BLE 实时扫描 + 传统蓝牙 discoverUnpaired（仅未配对设备，不返回已保存的）
  // - 网页：Web Bluetooth 没有被动扫描 API，弹系统设备选择框（勾选即"搜索"）
  async function startScan() {
    status.value = "";
    bleDevices.value = [];
    sppDevices.value = [];
    scanning.value = true;
    try {
      if (isNative()) {
        // 初始化 BLE（触发 Android「附近设备」运行时权限，扫描也依赖它）
        try {
          await bleInit();
        } catch {
          // 已初始化过则忽略
        }
        stopBle = await bleScanStart(d => {
          if (!bleDevices.value.some(x => x.deviceId === d.deviceId)) {
            bleDevices.value.push(d);
          }
        });

        // 传统蓝牙扫描（约 12 秒，结束后 resolve）
        // 单独 catch：权限被拒等错误只影响传统蓝牙一列，不打断 BLE 搜索
        try {
          const found = await sppDiscover(d => {
            if (!sppDevices.value.some(x => x.address === d.address)) {
              sppDevices.value.push(d);
            }
          });
          if (
            found.length === 0 &&
            bleDevices.value.length === 0 &&
            status.value === ""
          ) {
            statusOk.value = false;
            status.value =
              "未搜索到设备，请确认打印机已开机并进入配对/广播模式";
          }
        } catch (e) {
          const msg = describeError(e);
          statusOk.value = false;
          status.value = msg.includes("Location permission")
            ? "搜索传统蓝牙需要位置权限：请在系统设置 → 应用 → 权限中允许「位置」后重试（低功耗蓝牙不受影响）"
            : `传统蓝牙搜索失败：${msg}`;
        }
      } else {
        // 网页环境：Web Bluetooth 设备选择框（列出附近可见的 BLE 设备）
        try {
          const d = await webBluetoothPick();
          if (
            d.deviceId &&
            !bleDevices.value.some(x => x.deviceId === d.deviceId)
          ) {
            bleDevices.value.push(d);
          }
          statusOk.value = true;
          status.value = `已选择「${d.name || "未命名设备"}」，点击列表中的设备添加保存`;
        } catch (e) {
          statusOk.value = false;
          status.value = describeError(e);
        }
      }
    } catch (e) {
      statusOk.value = false;
      status.value = describeError(e);
    } finally {
      scanning.value = false;
      // BLE 扫描由插件持续进行，直到点「停止」或离开页面
    }
  }

  // 停止搜索
  async function stopScan() {
    scanning.value = false;
    const fn = stopBle;
    stopBle = null;
    if (fn) await fn().catch(() => undefined);
  }

  // 离开页签（组件卸载）时停止仍在进行的 BLE 扫描
  onUnmounted(() => void stopScan());

  return {
    scanning,
    status,
    statusOk,
    bleDevices,
    sppDevices,
    startScan,
    stopScan,
    testPrinter
  };
}

export type PrintersStore = ReturnType<typeof createPrinters>;

const printersKey: InjectionKey<PrintersStore> = Symbol("admin-printers");

export function providePrinters(): PrintersStore {
  const store = createPrinters();
  provide(printersKey, store);
  return store;
}

export function usePrinters(): PrintersStore {
  const store = inject(printersKey);
  if (!store) throw new Error("usePrinters 需在 AdminPrintersPanel 内使用");
  return store;
}
