// 商品页数据结构：与后端 service 对齐的接口返回
export interface SidebarMenu {
  id: string; // `,string` tag，如 "101"
  name: string;
}

export interface GoodsMedia {
  hash?: string; // 本站上传：内容哈希
  url?: string; // 第三方：图片/视频直链或网页地址
  type: "image" | "video" | "web";
}

export interface GoodsItem {
  id: string;
  menu_id: string;
  name: string;
  alias?: string; // 别名（多个用逗号分隔），本地搜索时与名称一起匹配
  price: number; // 单位：分（1850 = 18.50 元）
  cost?: number; // 进价，单位：分（仅管理员接口返回）
  spec: string;
  stock: number; // -1 = 不限库存，0 = 售罄
  image: string; // 第一张图片哈希（首页展示）
  media?: GoodsMedia[]; // 图片/视频列表
  sort: number; // 顺序（数值越小越靠前）
  status: number;
}
