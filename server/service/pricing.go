package service

import (
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"server/core/db"
	"server/model"
	"strconv"
	"strings"
)

// ------------------------ 智能改价：拍照识别价格/批发价/规格 ------------------------
// 前端拍照压缩后传 data URL，并指定本次要识别的字段（price / cost / spec）→
// 后端把当前商品（含现价/批发价/规格）拼进提示词，连同图片交给「AI Hub → 智能改价」的视觉模型 →
// 模型返回照片中的商品与对应字段并模糊匹配到商品 id →
// 后端只保留真实存在的商品 id（匹配不到的进 unmatched，由前端提供「新建商品 / 附加到已有商品」）。

const priceScanMaxImageLen = 12 << 20 // data URL 长度上限（约 8MB 原图）

// 识别字段
const (
	ScanFieldPrice = "price" // 售价
	ScanFieldCost  = "cost"  // 批发价
	ScanFieldSpec  = "spec"  // 规格
)

type ScanPriceInput struct {
	Image  string   `json:"image"`  // data:image/jpeg;base64,...（前端已压缩）
	Fields []string `json:"fields"` // 本次要识别的字段：price / cost / spec，空 = 仅价格
}

// PriceScanItem 照片识别并匹配成功的商品（识别到的字段用指针，未识别为 nil）
type PriceScanItem struct {
	ID           int64   `json:"id,string"`
	PhotoName    string  `json:"photo_name"`    // 照片里识别到的名称
	GoodsName    string  `json:"goods_name"`    // 匹配到的商品名
	CurrentPrice int     `json:"current_price"` // 当前售价（分）
	Price        *int    `json:"price,omitempty"`
	CurrentCost  int     `json:"current_cost"` // 当前批发价（分）
	Cost         *int    `json:"cost,omitempty"`
	CurrentSpec  string  `json:"current_spec"` // 当前规格
	Spec         *string `json:"spec,omitempty"`
}

// PriceScanUnmatched 照片里有、但库里匹配不到的商品
type PriceScanUnmatched struct {
	Name  string  `json:"name"`
	Price *int    `json:"price,omitempty"`
	Cost  *int    `json:"cost,omitempty"`
	Spec  *string `json:"spec,omitempty"`
}

type ScanPriceOutput struct {
	Items     []PriceScanItem      `json:"items"`
	Unmatched []PriceScanUnmatched `json:"unmatched"`
	Fields    []string             `json:"fields"` // 本次实际识别的字段，前端据此展示
}

// priceScanRawItem 模型返回的单项（字段值可能是字符串或数字，用 RawMessage 兼容）
type priceScanRawItem struct {
	ID    json.RawMessage `json:"id"`
	Name  string          `json:"name"`
	Price json.RawMessage `json:"price"`
	Cost  json.RawMessage `json:"cost"`
	Spec  json.RawMessage `json:"spec"`
}

// normalizeScanFields 归一化识别字段：只接受 price/cost/spec，空则默认仅价格
func normalizeScanFields(in []string) []string {
	seen := map[string]bool{}
	out := make([]string, 0, 3)
	for _, f := range in {
		switch strings.TrimSpace(f) {
		case ScanFieldPrice, ScanFieldCost, ScanFieldSpec:
			if !seen[f] {
				seen[f] = true
				out = append(out, f)
			}
		}
	}
	if len(out) == 0 {
		out = []string{ScanFieldPrice}
	}
	return out
}

// ScanPriceImage 识别照片中的商品字段并给出修改建议
func ScanPriceImage(i ScanPriceInput) (o ScanPriceOutput, err error) {
	o.Items = make([]PriceScanItem, 0)
	o.Unmatched = make([]PriceScanUnmatched, 0)
	fields := normalizeScanFields(i.Fields)
	o.Fields = fields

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

	m, _, err := resolveAiFunction(AiFuncPriceScan)
	if err != nil {
		return o, err
	}
	if !m.Vision {
		return o, fmt.Errorf("「智能改价」使用的模型「%s」未勾选「支持图片」，请到管理页 AI Hub 调整", m.Name)
	}

	list, byID, err := buildPriceGoodsList(fields)
	if err != nil {
		return o, err
	}
	if len(byID) == 0 {
		return o, errors.New("暂无上架商品")
	}

	user := fmt.Sprintf(
		"商品列表：\n%s\n本次需要识别并匹配的字段：%s。请按约定 JSON 格式输出。",
		list, scanFieldsHint(fields),
	)
	content, err := callAiFunction(AiFuncPriceScan, user, img)
	if err != nil {
		return o, err
	}

	raws, err := parsePriceScanJSON(content)
	if err != nil {
		return o, errors.New("大模型返回格式异常，请重试或换张更清晰的照片")
	}

	want := map[string]bool{}
	for _, f := range fields {
		want[f] = true
	}

	seen := map[int64]bool{}
	for _, r := range raws {
		name := strings.TrimSpace(r.Name)
		var price, cost *int
		var spec *string
		if want[ScanFieldPrice] {
			if cents, ok := parsePriceCents(r.Price); ok {
				price = &cents
			}
		}
		if want[ScanFieldCost] {
			if cents, ok := parsePriceCents(r.Cost); ok {
				cost = &cents
			}
		}
		if want[ScanFieldSpec] {
			if s, ok := parseSpecText(r.Spec); ok {
				spec = &s
			}
		}
		if price == nil && cost == nil && spec == nil {
			continue // 该行没有任何可用字段
		}

		id, idErr := parseMatchID(ParseMatchIDInput{Raw: r.ID})
		if idErr != nil || byID[id.ID].ID == 0 {
			// 未匹配到商品：交给前端选择「新建商品」或「附加到已有商品」
			if name != "" {
				o.Unmatched = append(o.Unmatched, PriceScanUnmatched{
					Name: name, Price: price, Cost: cost, Spec: spec,
				})
			}
			continue
		}
		if seen[id.ID] {
			continue // 同一商品重复识别，保留第一条
		}
		seen[id.ID] = true

		g := byID[id.ID]
		o.Items = append(o.Items, PriceScanItem{
			ID:           g.ID,
			PhotoName:    name,
			GoodsName:    g.Name,
			CurrentPrice: g.Price,
			Price:        price,
			CurrentCost:  g.Cost,
			Cost:         cost,
			CurrentSpec:  g.Spec,
			Spec:         spec,
		})
	}
	return o, nil
}

// scanFieldsHint 生成"本次识别字段"的说明文本（给模型的 user 消息用）
func scanFieldsHint(fields []string) string {
	parts := make([]string, 0, len(fields))
	for _, f := range fields {
		switch f {
		case ScanFieldPrice:
			parts = append(parts, "price（售价，单位元，数字）")
		case ScanFieldCost:
			parts = append(parts, "cost（批发价，单位元，数字）")
		case ScanFieldSpec:
			parts = append(parts, "spec（规格，如「18个/箱」）")
		}
	}
	return strings.Join(parts, "、")
}

// buildPriceGoodsList 拼接商品列表（含本次需要识别的当前值）作为识图提示词素材
func buildPriceGoodsList(fields []string) (list string, byID map[int64]model.Goods, err error) {
	var goods []model.Goods
	if err = db.DB.Where("status = ?", 1).Order("sort ASC, id DESC").Find(&goods).Error; err != nil {
		return "", nil, err
	}
	want := map[string]bool{}
	for _, f := range fields {
		want[f] = true
	}

	byID = make(map[int64]model.Goods, len(goods))
	var sb strings.Builder
	for _, g := range goods {
		line := fmt.Sprintf("- id=%d 名称=%s", g.ID, g.Name)
		if want[ScanFieldPrice] {
			line += " 现价=" + yuanText(g.Price) + "元"
		}
		if want[ScanFieldCost] {
			line += " 当前批发价=" + yuanText(g.Cost) + "元"
		}
		if want[ScanFieldSpec] {
			if g.Spec == "" {
				line += " 当前规格=（空）"
			} else {
				line += " 当前规格=" + g.Spec
			}
		}
		sb.WriteString(line)
		sb.WriteByte('\n')
		byID[g.ID] = g
	}
	return sb.String(), byID, nil
}

// yuanText 分 → 元文本（8.00）
func yuanText(cents int) string {
	return strconv.FormatFloat(float64(cents)/100, 'f', 2, 64)
}

// parsePriceScanJSON 解析模型输出（容忍代码块包裹、对象或数组两种形态）
func parsePriceScanJSON(content string) ([]priceScanRawItem, error) {
	s := strings.TrimSpace(content)
	if m := fenceRe.FindStringSubmatch(s); m != nil {
		s = strings.TrimSpace(m[1])
	}

	// 优先按 {"items":[...]} 解析
	if start := strings.IndexByte(s, '{'); start >= 0 {
		if end := strings.LastIndexByte(s, '}'); end > start {
			var obj struct {
				Items []priceScanRawItem `json:"items"`
			}
			if err := json.Unmarshal([]byte(s[start:end+1]), &obj); err == nil && obj.Items != nil {
				return obj.Items, nil
			}
		}
	}
	// 兜底：直接是数组
	if start := strings.IndexByte(s, '['); start >= 0 {
		if end := strings.LastIndexByte(s, ']'); end > start {
			var arr []priceScanRawItem
			if err := json.Unmarshal([]byte(s[start:end+1]), &arr); err == nil {
				return arr, nil
			}
		}
	}
	return nil, errors.New("解析失败")
}

// parsePriceCents 价格（元）→ 分，兼容字符串 "8.50" 与数字 8.5
func parsePriceCents(raw json.RawMessage) (int, bool) {
	if len(raw) == 0 {
		return 0, false
	}
	var yuan float64
	if err := json.Unmarshal(raw, &yuan); err != nil {
		var s string
		if err := json.Unmarshal(raw, &s); err != nil {
			return 0, false
		}
		s = strings.TrimSpace(strings.TrimPrefix(strings.TrimSpace(s), "¥"))
		v, e := strconv.ParseFloat(s, 64)
		if e != nil {
			return 0, false
		}
		yuan = v
	}
	if math.IsNaN(yuan) || math.IsInf(yuan, 0) || yuan < 0 || yuan > 999999 {
		return 0, false
	}
	return int(math.Round(yuan * 100)), true
}

// parseSpecText 规格文本（去掉多余空白，空串视为未识别）
func parseSpecText(raw json.RawMessage) (string, bool) {
	if len(raw) == 0 {
		return "", false
	}
	var s string
	if err := json.Unmarshal(raw, &s); err != nil {
		return "", false
	}
	s = strings.TrimSpace(s)
	if s == "" || s == "null" {
		return "", false
	}
	return s, true
}

// ------------------------ 商品字段修改 ------------------------

type PatchGoodsInput struct {
	ID    int64   `json:"id,string"`
	Price *int    `json:"price"` // 售价（分），nil = 不修改
	Cost  *int    `json:"cost"`  // 批发价（分），nil = 不修改
	Spec  *string `json:"spec"`  // 规格，nil = 不修改
}

type PatchGoodsOutput struct{}

// PatchGoods 只修改传入的字段（智能改价逐条保存时使用），其他字段保持不变
func PatchGoods(i PatchGoodsInput) (o PatchGoodsOutput, err error) {
	updates := map[string]any{}
	if i.Price != nil {
		if *i.Price < 0 {
			return o, errors.New("售价不能为负数")
		}
		updates["price"] = *i.Price
	}
	if i.Cost != nil {
		if *i.Cost < 0 {
			return o, errors.New("批发价不能为负数")
		}
		updates["cost"] = *i.Cost
	}
	if i.Spec != nil {
		updates["spec"] = strings.TrimSpace(*i.Spec)
	}
	if len(updates) == 0 {
		return o, errors.New("没有需要修改的内容")
	}

	res := db.DB.Model(&model.Goods{}).Where("id = ?", i.ID).Updates(updates)
	if res.Error != nil {
		return o, res.Error
	}
	if res.RowsAffected == 0 {
		return o, errors.New("商品不存在或内容未变化")
	}
	return o, nil
}
