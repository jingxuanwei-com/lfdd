// 商品页通用工具：错误描述、媒体地址、请求封装
import { imgSrc } from "@/utils/cart";
import type { GoodsItem, GoodsMedia } from "./goodsTypes";

export function describeError(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

// 媒体标识：本站哈希或第三方直链
export function mediaKey(m: GoodsMedia): string {
  return m.hash || m.url || "";
}

// 媒体地址：哈希拼成本站接口，第三方直链原样使用
export function mediaSrc(m: GoodsMedia): string {
  return imgSrc(mediaKey(m));
}

// 商品的全部媒体：优先 media 列表，兼容只有 image 的旧数据
export function goodsMediaOf(g: GoodsItem): GoodsMedia[] {
  if (g.media && g.media.length) return g.media;
  return g.image ? [{ hash: g.image, type: "image" }] : [];
}

// 有媒体（含仅网页嵌套）才允许点开预览
export function hasMedia(g: GoodsItem): boolean {
  return goodsMediaOf(g).length > 0;
}

export async function fetchJson<T = any>(
  url: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    throw new Error(`请求失败（${res.status}）`);
  }
  return res.json();
}
