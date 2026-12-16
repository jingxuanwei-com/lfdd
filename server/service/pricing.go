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

// ------------------------ 智能改价：拍照识别价格 ------------------------
// 前端拍照压缩后传 data URL → 后端把当前商品（含现价）拼进提示词，连同图片一起交给
// 「AI Hub → 智能改价」配置的视觉模型 → 模型返回照片中的商品与价格并模糊匹配到商品 id →
// 后端只保留真实存在的商品 id（匹配不到的进 unmatched，由前端提供「新建商品 / 附加到已有商品」）。

const priceScanMaxImageLen = 12 << 20 // data URL 长度上限（约 8MB 原图）

type ScanPriceInput struct {
	Image string `json:"image"` // data:image/jpeg;base64,...（前端已压缩）
}

// PriceScanItem 照片识别并匹配成功的商品
type PriceScanItem struct {
	ID           int64  `json:"id,string"`
	PhotoName    string `json:"photo_name"`    // 照片里识别到的名称
	GoodsName    string `json:"goods_name"`    // 匹配到的商品名
	CurrentPrice int    `json:"current_price"` // 当前售价（分）
	Price        int    `json:"price"`         // 识别到的新价（分）
}

// PriceScanUnmatched 照片里有、但库里匹配不到的商品
type PriceScanUnmatched struct {
	Name  string `json:"name"`
	Price int    `json:"price"` // 识别到的价格（分）
}

type ScanPriceOutput struct {
	Items     []PriceScanItem      `json:"items"`
	Unmatched []PriceScanUnmatched `json:"unmatched"`
}

// priceScanRawItem 模型返回的单项（id / price 可能是字符串或数字，用 RawMessage 兼容）
type priceScanRawItem struct {
	ID    json.RawMessage `json:"id"`
	Name  string          `json:"name"`
	Price json.RawMessage `json:"price"`
}

// ScanPriceImage 识别照片中的商品价格并给出改价建议
func ScanPriceImage(i ScanPriceInput) (o ScanPriceOutput, err error) {
	o.Items = make([]PriceScanItem, 0)
	o.Unmatched = make([]PriceScanUnmatched, 0)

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

	list, byID, err := buildPriceGoodsList()
	if err != nil {
		return o, err
	}
	if len(byID) == 0 {
		return o, errors.New("暂无上架商品")
	}

	user := fmt.Sprintf("商品列表：\n%s\n请识别照片中的商品名称与价格。", list)
	content, err := callAiFunction(AiFuncPriceScan, user, img)
	if err != nil {
		return o, err
	}

	raws, err := parsePriceScanJSON(content)
	if err != nil {
		return o, errors.New("大模型返回格式异常，请重试或换张更清晰的照片")
	}

	seen := map[int64]bool{}
	for _, r := range raws {
		cents, ok := parsePriceCents(r.Price)
		if !ok {
			continue
		}
		name := strings.TrimSpace(r.Name)

		id, idErr := parseMatchID(ParseMatchIDInput{Raw: r.ID})
		if idErr != nil || byID[id.ID].ID == 0 {
			// 未匹配到商品：交给前端选择「新建商品」或「附加到已有商品」
			if name != "" {
				o.Unmatched = append(o.Unmatched, PriceScanUnmatched{Name: name, Price: cents})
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
			Price:        cents,
		})
	}
	return o, nil
}

// buildPriceGoodsList 拼接商品列表（含现价）作为识图提示词素材；列表为空时返回空映射
func buildPriceGoodsList() (list string, byID map[int64]model.Goods, err error) {
	var goods []model.Goods
	if err = db.DB.Where("status = ?", 1).Order("sort ASC, id DESC").Find(&goods).Error; err != nil {
		return "", nil, err
	}
	byID = make(map[int64]model.Goods, len(goods))
	var sb strings.Builder
	for _, g := range goods {
		line := fmt.Sprintf("- id=%d 名称=%s 现价=%s元", g.ID, g.Name, yuanText(g.Price))
		if g.Alias != "" {
			line += " 别名=" + g.Alias
		}
		if g.Spec != "" {
			line += " 规格=" + g.Spec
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

// ------------------------ 单价修改 ------------------------

type UpdateGoodsPriceInput struct {
	ID    int64 `json:"id,string"`
	Price int   `json:"price"` // 单位：分
}

type UpdateGoodsPriceOutput struct{}

// UpdateGoodsPrice 只改售价（智能改价逐条确认时使用），其他字段保持不变
func UpdateGoodsPrice(i UpdateGoodsPriceInput) (o UpdateGoodsPriceOutput, err error) {
	if i.Price < 0 {
		return o, errors.New("价格不能为负数")
	}
	res := db.DB.Model(&model.Goods{}).Where("id = ?", i.ID).Update("price", i.Price)
	if res.Error != nil {
		return o, res.Error
	}
	if res.RowsAffected == 0 {
		return o, errors.New("商品不存在")
	}
	return o, nil
}
