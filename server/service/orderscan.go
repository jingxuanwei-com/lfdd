package service

import (
	"errors"
	"strings"
)

// ------------------------ 拍照录单：手写货单识图加购物车 ------------------------
// 前端拍照压缩后传 data URL → 后端连同商品列表一起交给「AI Hub → 拍照录单」的视觉模型 →
// 模型返回 [{"id","qty"}] → 校验并封顶库存后回传命中商品，前端直接加入购物车。

type ScanOrderInput struct {
	Image string `json:"image"` // data:image/jpeg;base64,...（前端已压缩）
}

type ScanOrderOutput struct {
	List []MatchedGoods `json:"list"` // 命中商品（空数组 = 没识别到）
}

// ScanOrderImage 识别手写货单照片，返回匹配到的商品与数量
func ScanOrderImage(i ScanOrderInput) (o ScanOrderOutput, err error) {
	o.List = make([]MatchedGoods, 0)

	img := strings.TrimSpace(i.Image)
	if img == "" {
		return o, errors.New("请先拍照或选择照片")
	}
	if !strings.HasPrefix(img, "data:image/") {
		return o, errors.New("图片格式不正确")
	}
	if len(img) > priceScanMaxImageLen {
		return o, errors.New("图片过大，请重新拍照")
	}

	m, _, err := resolveAiFunction(AiFuncOrderScan)
	if err != nil {
		return o, err
	}
	if !m.Vision {
		return o, errors.New("「拍照录单」使用的模型未勾选「支持图片」，请到管理页 AI Hub 调整")
	}

	list, byID, err := buildMatchGoodsList()
	if err != nil {
		return o, err
	}
	if len(byID) == 0 {
		return o, errors.New("暂无上架商品")
	}

	user := "商品列表：\n" + list + "\n请按约定格式输出照片中货单的识别结果。"
	content, err := callAiFunction(AiFuncOrderScan, user, img)
	if err != nil {
		return o, err
	}

	parsed, err := parseMatchJSON(ParseMatchJSONInput{Content: content})
	if err != nil {
		return o, errors.New("大模型返回格式异常，请重试或换张更清晰的照片")
	}
	o.List = buildMatchedList(parsed.Pairs, byID)
	return o, nil
}
