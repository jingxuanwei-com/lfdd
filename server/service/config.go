package service

import (
	"strings"

	"server/core/db"
	"server/model"
)

// ------------------------ 系统配置（sys_config 表，key-value） ------------------------
// AI 配置只存数据库（管理页维护），data/.env 仅用于不落库的启动配置。

// 配置键（旧版单模型配置，仅作 AI Hub 未配置时的兜底）
const (
	CfgAiBaseURL         = "ai_base_url"         // 大模型接口地址（OpenAI 兼容，不带 /chat/completions）
	CfgAiAPIKey          = "ai_api_key"          // 大模型 API Key
	CfgAiModel           = "ai_model"            // 模型名，如 deepseek-chat
	CfgAiSystemPrompt    = "ai_system_prompt"    // AI 商品匹配的系统提示词
	CfgAiThinking        = "ai_thinking"         // 思考模式开关："1" 开 / "0" 关
	CfgAiReasoningEffort = "ai_reasoning_effort" // 思考强度：low / medium / high
)

// DefaultAiSystemPrompt AI 商品匹配的内置系统提示词（数据库未配置时使用）
const DefaultAiSystemPrompt = "你是购物匹配助手。根据用户描述从商品列表中模糊匹配挑选商品并给出数量。" +
	"商品行的「名称」与「别名」都可用于识别同一商品（别名多个用逗号分隔）。" +
	"只输出一个 JSON 数组，元素格式 {\"id\":\"商品id\",\"qty\":购买数量}；" +
	"id 必须来自商品列表，qty 为 1-200 的整数；没有匹配的商品时输出 []。" +
	"不要输出任何其他文字、解释或代码块标记。"

// DefaultAiBaseURL 内置接口地址（数据库未配置时使用）
const DefaultAiBaseURL = "https://api.deepseek.com/v1"

// getCfg 读取配置：数据库优先 → 内置默认
func getCfg(key, def string) string {
	if db.DB != nil {
		var c model.SysConfig
		if err := db.DB.First(&c, "key = ?", key).Error; err == nil && strings.TrimSpace(c.Value) != "" {
			return strings.TrimSpace(c.Value)
		}
	}
	return def
}

// setCfg 写入配置（upsert）
func setCfg(key, value, remark string) error {
	return db.DB.Where("key = ?", key).Assign(map[string]any{
		"value": value, "remark": remark,
	}).FirstOrCreate(&model.SysConfig{Key: key}).Error
}
