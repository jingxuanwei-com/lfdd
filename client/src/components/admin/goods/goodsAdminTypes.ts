// 商品管理面板的公共类型与媒体地址工具。
import { imgSrc } from "@/utils/cart";

export interface GoodsMedia {
  hash?: string; // 本站上传：内容哈希
  url?: string; // 第三方：图片/视频直链或网页地址
  type: "image" | "video" | "web";
}

export interface AdminGoods {
  id: string;
  menu_id: string;
  name: string;
  alias: string; // 别名（多个用逗号分隔），AI 匹配时与名称一起识别
  price: number; // 分
  cost?: number; // 进价，分（仅管理员接口返回）
  spec: string;
  stock: number;
  image: string;
  media?: GoodsMedia[]; // 图片/视频列表
  sort: number;
  status: number;
}

export { imgSrc };

// 媒体标识：本站哈希或第三方直链
export function mediaKey(m: GoodsMedia): string {
  return m.hash || m.url || "";
}

// 媒体地址：本站哈希拼成 /api/upload/{hash}，第三方直链原样使用
export function mediaSrc(m: GoodsMedia): string {
  return imgSrc(mediaKey(m));
}

// 第一张图片：首页展示用（哈希或直链）
export function firstMediaImage(media: GoodsMedia[]): string {
  const m = media.find(x => x.type === "image");
  return m ? mediaKey(m) : "";
}
