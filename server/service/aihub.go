package service

import (
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"server/core/db"
)

// ------------------------ AI Hub：多模型 + 按功能绑定 ------------------------
// 模型列表与功能绑定都存 sys_config（JSON）：
//   ai_hub_models    → [{"id","name","base_url","api_key","model","vision"}]
//   ai_hub_functions → {"match":{...},"price_scan":{...}}
// 首次读取时若未配置，用旧版单模型配置（ai_base_url 等）兜底，避免升级后配置丢失。

const (
	CfgAiHubModels    = "ai_hub_models"    // 模型列表（JSON 数组）
	CfgAiHubFunctions = "ai_hub_functions" // 功能绑定（JSON 对象）

	AiFuncMatch     = "match"      // AI 点单匹配（文字）
	AiFuncPriceScan = "price_scan" // 智能改价（识图）
	AiFuncOrderScan = "order_scan" // 拍照录单（识图手写货单）

	aiDefaultEffort = "medium"
)

// AiModel AI Hub 里的一个模型（OpenAI 兼容接口）
type AiModel struct {
	ID      string `json:"id"`
	Name    string `json:"name"`     // 展示名，如「DeepSeek 文本」
	BaseURL string `json:"base_url"` // 接口地址（不带 /chat/completions）
	APIKey  string `json:"api_key"`
	Model   string `json:"model"`  // 模型名，如 deepseek-chat
	Vision  bool   `json:"vision"` // 是否支持图片输入
}

// AiFunctionSetting 某个功能使用的模型与提示词
type AiFunctionSetting struct {
	ModelID         string `json:"model_id"`
	SystemPrompt    string `json:"system_prompt"`
	Thinking        bool   `json:"thinking"`
	ReasoningEffort string `json:"reasoning_effort"`
}

// DefaultPriceScanPrompt 智能改价的默认系统提示词（重新设计版）
// 设计取舍：
//   1. 分成「输入 / 匹配 / 数值 / 规格 / 输出」五段，规则可逐条核对，便于后续微调；
//   2. 明确单价↔箱价的换算口径，避免把「每个 0.5 元」写成整箱价；
//   3. 明确原价/划线价/促销价的取值优先级；
//   4. 强调「不确定就省略、禁止用 0 占位」，减少编造；
//   5. 给出输出样例与输出前自检清单，降低模型跑格式的概率。
const DefaultPriceScanPrompt = `你是商品价目表识别助手，负责把照片里的商品信息与系统商品列表对齐，供门店批量改价使用。

【输入】
- 「商品列表」每行包含：id、名称、别名、以及本次需要识别的当前值（现价 / 当前批发价 / 当前规格）。
- 照片：打印或手写的价目表、价格标签，可能倾斜、反光、字迹潦草，也可能一页多列。

【匹配规则】
1. 名称模糊匹配；别名（逗号分隔的多个叫法）视为同一商品；同名商品用规格区分。
2. 每个照片条目只匹配一个商品，取最可能的一项；id 必须来自商品列表，禁止编造或臆测编号。
3. 同一商品只输出一次；照片中重复出现时合并为一条，取字迹最清晰的那处数值。
4. 确实匹配不到的商品：id 输出空字符串 ""，其余识别到的字段照常输出，供人工处理。

【数值规则】
1. 价格单位统一为「元」，只输出数字，最多两位小数；去掉 ¥、元、千分位逗号等符号。
2. 售价 / 批发价必须与商品列表同一口径（整件 / 整箱）：照片给的是单个单价时，按规格换算
   （例：规格 18个/箱，单价 0.5 元 → 输出 9.00）。
3. 同时出现原价、划线价、促销价、会员价时，取实际成交价（促销价 / 现价），忽略划线原价。
4. 只识别本次要求的字段；识别不到或无法确定的字段直接省略，禁止猜测，也禁止用 0 占位。

【规格规则】
- 按照片原样输出（如「18个/箱」），只去掉多余空格；不要改写、不要补单位。

【输出】
只输出一个 JSON 对象，不要代码块标记、不要解释、不要任何多余文字：
{"items":[{"id":"12","name":"彩菊","price":8.5},{"id":"","name":"未录入的新品","cost":6}]}
- name 写照片上的原始名称。
- 没有任何可用条目时输出 {"items":[]}。
- 输出前自检：id 是否都来自商品列表、是否重复、是否只包含要求的字段、是否为合法 JSON。`

// aiPromptVersion 提示词版本：升级后首次读取时把智能改价提示词替换为新版设计，
// 避免旧的（用户手动改过的）提示词继续影响识别效果
const (
	CfgAiPromptVersion = "ai_prompt_version"
	aiPromptVersion    = "2"
)

// migrateAiPrompts 一次性把指定功能的提示词升级为当前版本设计，返回是否有改动
func migrateAiPrompts(funcs map[string]AiFunctionSetting) bool {
	if getCfg(CfgAiPromptVersion, "") == aiPromptVersion {
		return false
	}
	fn := funcs[AiFuncPriceScan]
	fn.SystemPrompt = DefaultPriceScanPrompt
	funcs[AiFuncPriceScan] = fn
	return true
}

// DefaultOrderScanPrompt 拍照录单的默认系统提示词
const DefaultOrderScanPrompt = "你是货单录入助手。照片里是手写的商品订单，通常包含商品名称与数量（没有数量按 1 计）。" +
	"请把每一项匹配到给定商品列表中最可能的商品（名称、别名、规格都可参考，允许模糊匹配），" +
	"识别不清的项目直接忽略。只输出一个 JSON 数组，元素格式 {\"id\":\"商品id\",\"qty\":数量}；" +
	"id 必须来自商品列表，qty 为 1-200 的整数；没有匹配的商品时输出 []。" +
	"不要输出任何解释、代码块标记或其他文字。"

// legacyAiModel 旧版单模型配置 → AI Hub 的一个模型（未配置模型列表时兜底）
func legacyAiModel() AiModel {
	return AiModel{
		ID:      "default",
		Name:    "默认模型",
		BaseURL: getCfg(CfgAiBaseURL, DefaultAiBaseURL),
		APIKey:  getCfg(CfgAiAPIKey, ""),
		Model:   getCfg(CfgAiModel, "deepseek-chat"),
		Vision:  false,
	}
}

// loadAiModels 读取模型列表：优先 AI Hub 配置，未配置时回退旧版单模型
func loadAiModels() (list []AiModel, err error) {
	raw := getCfg(CfgAiHubModels, "")
	if strings.TrimSpace(raw) != "" {
		if e := json.Unmarshal([]byte(raw), &list); e == nil && len(list) > 0 {
			return list, nil
		}
	}
	return []AiModel{legacyAiModel()}, nil
}

// loadAiFunctions 读取功能绑定：未配置时按默认规则生成（匹配=旧提示词，改价=第一个支持图片的模型）
func loadAiFunctions(models []AiModel) (out map[string]AiFunctionSetting, err error) {
	out = map[string]AiFunctionSetting{}
	raw := getCfg(CfgAiHubFunctions, "")
	if strings.TrimSpace(raw) != "" {
		_ = json.Unmarshal([]byte(raw), &out)
	}

	firstID := ""
	if len(models) > 0 {
		firstID = models[0].ID
	}
	visionID := ""
	for _, m := range models {
		if m.Vision {
			visionID = m.ID
			break
		}
	}
	if visionID == "" {
		visionID = firstID
	}

	if _, ok := out[AiFuncMatch]; !ok {
		out[AiFuncMatch] = AiFunctionSetting{
			ModelID:         firstID,
			SystemPrompt:    getCfg(CfgAiSystemPrompt, DefaultAiSystemPrompt),
			Thinking:        getCfg(CfgAiThinking, "0") == "1",
			ReasoningEffort: getCfg(CfgAiReasoningEffort, aiDefaultEffort),
		}
	}
	if _, ok := out[AiFuncPriceScan]; !ok {
		out[AiFuncPriceScan] = AiFunctionSetting{
			ModelID:         visionID,
			SystemPrompt:    DefaultPriceScanPrompt,
			Thinking:        false,
			ReasoningEffort: aiDefaultEffort,
		}
	}
	if _, ok := out[AiFuncOrderScan]; !ok {
		out[AiFuncOrderScan] = AiFunctionSetting{
			ModelID:         visionID,
			SystemPrompt:    DefaultOrderScanPrompt,
			Thinking:        false,
			ReasoningEffort: aiDefaultEffort,
		}
	}

	// 绑定的模型已被删除时，回退到第一个可用模型
	ids := map[string]bool{}
	for _, m := range models {
		ids[m.ID] = true
	}
	for key, fn := range out {
		if !ids[fn.ModelID] {
			fn.ModelID = firstID
			out[key] = fn
		}
	}

	// 提示词版本升级：首次读取时把智能改价提示词替换为新版设计
	if db.DB != nil && migrateAiPrompts(out) {
		if b, e := json.Marshal(out); e == nil {
			if e2 := setCfg(CfgAiHubFunctions, string(b), "AI Hub 功能设置"); e2 == nil {
				_ = setCfg(CfgAiPromptVersion, aiPromptVersion, "AI Hub 提示词版本")
			}
		}
	}
	return out, nil
}

// resolveAiFunction 取某个功能最终使用的模型与提示词（未配置/未绑定时报出可读错误）
func resolveAiFunction(key string) (m AiModel, fn AiFunctionSetting, err error) {
	models, err := loadAiModels()
	if err != nil {
		return m, fn, err
	}
	if len(models) == 0 {
		return m, fn, errors.New("未配置大模型：请到管理页「AI Hub」添加模型")
	}
	funcs, err := loadAiFunctions(models)
	if err != nil {
		return m, fn, err
	}
	fn = funcs[key]
	for _, item := range models {
		if item.ID == fn.ModelID {
			m = item
			break
		}
	}
	if m.Model == "" || m.BaseURL == "" {
		return m, fn, errors.New("未配置大模型：请到管理页「AI Hub」添加模型")
	}
	if m.APIKey == "" {
		return m, fn, errors.New("未配置大模型 API Key：请到管理页「AI Hub」补全")
	}
	return m, fn, nil
}

// callAiFunction 按功能配置调用大模型；imageDataURL 非空时按多模态图片消息发送
func callAiFunction(key, user, imageDataURL string) (string, error) {
	m, fn, err := resolveAiFunction(key)
	if err != nil {
		return "", err
	}
	out, err := chatCompletionExt(ChatCompletionExtInput{
		BaseURL:         m.BaseURL,
		Model:           m.Model,
		APIKey:          m.APIKey,
		System:          fn.SystemPrompt,
		User:            user,
		ImageDataURL:    imageDataURL,
		Thinking:        fn.Thinking,
		ReasoningEffort: fn.ReasoningEffort,
	})
	if err != nil {
		return "", err
	}
	return out.Content, nil
}

// ------------------------ AI Hub 配置读写（管理页） ------------------------

type GetAiHubInput struct{}

type GetAiHubOutput struct {
	Models    []AiModel                     `json:"models"`
	Functions map[string]AiFunctionSetting  `json:"functions"`
	// DefaultPrompts 各功能的内置默认提示词（前端「重置提示词」用）
	DefaultPrompts map[string]string `json:"default_prompts"`
	// MatchPromptPreview 点单匹配功能真实拼接后的提示词（商品列表取当前上架商品）
	MatchPromptPreview string `json:"match_prompt_preview"`
}

// GetAiHub 读取 AI Hub 配置（含默认提示词与点单匹配的提示词预览）
func GetAiHub(i GetAiHubInput) (o GetAiHubOutput, err error) {
	o.Models, err = loadAiModels()
	if err != nil {
		return o, err
	}
	o.Functions, err = loadAiFunctions(o.Models)
	if err != nil {
		return o, err
	}
	o.DefaultPrompts = map[string]string{
		AiFuncMatch:     DefaultAiSystemPrompt,
		AiFuncPriceScan: DefaultPriceScanPrompt,
		AiFuncOrderScan: DefaultOrderScanPrompt,
	}

	list, _, e := buildMatchGoodsList()
	if e != nil {
		return o, e
	}
	if list == "" {
		o.MatchPromptPreview = "（暂无上架商品）"
	} else {
		o.MatchPromptPreview = fmt.Sprintf("商品列表：\n%s\n用户点单：<用户输入的文字>", list)
	}
	return o, nil
}

type PreviewPricePromptInput struct {
	Fields []string `json:"fields"` // price / cost / spec，空 = 仅价格
}

type PreviewPricePromptOutput struct {
	Prompt string `json:"prompt"` // 智能改价实际发送给模型的 user 消息
}

// PreviewPricePrompt 按识别字段组合预览智能改价发给模型的 user 消息
func PreviewPricePrompt(i PreviewPricePromptInput) (o PreviewPricePromptOutput, err error) {
	fields := normalizeScanFields(i.Fields)
	list, _, e := buildPriceGoodsList(fields)
	if e != nil {
		return o, e
	}
	if list == "" {
		o.Prompt = "（暂无上架商品）"
		return o, nil
	}
	o.Prompt = fmt.Sprintf(
		"商品列表：\n%s\n本次需要识别并匹配的字段：%s。请按约定 JSON 格式输出。",
		list, scanFieldsHint(fields),
	)
	return o, nil
}

type SaveAiHubInput struct {
	Models    []AiModel                    `json:"models"`
	Functions map[string]AiFunctionSetting `json:"functions"`
}

type SaveAiHubOutput struct{}

// SaveAiHub 保存 AI Hub 配置（模型 + 功能绑定），写入 sys_config 立即生效
func SaveAiHub(i SaveAiHubInput) (o SaveAiHubOutput, err error) {
	if db.DB == nil {
		return o, errors.New("数据库未连接")
	}
	if len(i.Models) == 0 {
		return o, errors.New("至少需要一个模型")
	}

	seen := map[string]bool{}
	models := make([]AiModel, 0, len(i.Models))
	for idx, m := range i.Models {
		m.ID = strings.TrimSpace(m.ID)
		if m.ID == "" {
			m.ID = fmt.Sprintf("m%d", time.Now().UnixNano()+int64(idx))
		}
		if seen[m.ID] {
			return o, errors.New("模型 id 重复")
		}
		seen[m.ID] = true

		m.Name = strings.TrimSpace(m.Name)
		if m.Name == "" {
			m.Name = fmt.Sprintf("模型 %d", idx+1)
		}
		m.BaseURL = strings.TrimRight(strings.TrimSpace(m.BaseURL), "/")
		m.APIKey = strings.TrimSpace(m.APIKey)
		m.Model = strings.TrimSpace(m.Model)
		if m.BaseURL == "" || m.Model == "" {
			return o, fmt.Errorf("模型「%s」的接口地址和模型名不能为空", m.Name)
		}
		if m.APIKey == "" {
			return o, fmt.Errorf("模型「%s」的 API Key 不能为空", m.Name)
		}
		models = append(models, m)
	}

	funcs := map[string]AiFunctionSetting{}
	for key, fn := range i.Functions {
		if key != AiFuncMatch && key != AiFuncPriceScan && key != AiFuncOrderScan {
			continue
		}
		if !seen[fn.ModelID] {
			return o, errors.New("功能设置里选择的模型不存在")
		}
		if strings.TrimSpace(fn.SystemPrompt) == "" {
			return o, errors.New("系统提示词不能为空")
		}
		effort := strings.ToLower(strings.TrimSpace(fn.ReasoningEffort))
		if effort == "" {
			effort = aiDefaultEffort
		}
		if effort != "low" && effort != "medium" && effort != "high" {
			return o, errors.New("思考强度只支持 low / medium / high")
		}
		fn.SystemPrompt = strings.TrimSpace(fn.SystemPrompt)
		fn.ReasoningEffort = effort
		funcs[key] = fn
	}
	// 未提交的功能沿用默认规则，避免保存后缺项
	defaults, e := loadAiFunctions(models)
	if e != nil {
		return o, e
	}
	for key, fn := range defaults {
		if _, ok := funcs[key]; !ok {
			funcs[key] = fn
		}
	}

	modelsJSON, e := json.Marshal(models)
	if e != nil {
		return o, e
	}
	funcsJSON, e := json.Marshal(funcs)
	if e != nil {
		return o, e
	}
	if err = setCfg(CfgAiHubModels, string(modelsJSON), "AI Hub 模型列表"); err != nil {
		return o, err
	}
	if err = setCfg(CfgAiHubFunctions, string(funcsJSON), "AI Hub 功能设置"); err != nil {
		return o, err
	}
	return o, nil
}

type TestAiModelInput struct {
	BaseURL string `json:"base_url"` // 空 = 用第一个已保存模型
	APIKey  string `json:"api_key"`
	Model   string `json:"model"`
}

type TestAiModelOutput struct {
	Reply string `json:"reply"` // 模型原样回复
}

// TestAiModel 测试模型连通性：入参为空时回退到已保存的第一个模型（方便「先填再测」）
func TestAiModel(i TestAiModelInput) (o TestAiModelOutput, err error) {
	baseURL := strings.TrimSpace(i.BaseURL)
	modelName := strings.TrimSpace(i.Model)
	apiKey := strings.TrimSpace(i.APIKey)

	if baseURL == "" || modelName == "" || apiKey == "" {
		models, e := loadAiModels()
		if e != nil {
			return o, e
		}
		if len(models) > 0 {
			if baseURL == "" {
				baseURL = models[0].BaseURL
			}
			if modelName == "" {
				modelName = models[0].Model
			}
			if apiKey == "" {
				apiKey = models[0].APIKey
			}
		}
	}
	if apiKey == "" {
		return o, errors.New("未配置 API Key")
	}

	out, err := chatCompletionExt(ChatCompletionExtInput{
		BaseURL: baseURL,
		Model:   modelName,
		APIKey:  apiKey,
		System:  "你是连通性测试助手。",
		User:    "收到请只回复：ok",
	})
	if err != nil {
		return o, err
	}
	o.Reply = strings.TrimSpace(out.Content)
	if o.Reply == "" {
		o.Reply = "已连通（模型返回空内容）"
	}
	return o, nil
}
