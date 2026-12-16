package handler

import (
	"server/service"

	"github.com/gin-gonic/gin"
)

type ApiAiHandler struct {
}

// Hub 读取 AI Hub 配置（模型列表 + 功能设置 + 点单匹配提示词预览）
func (h *ApiAiHandler) Hub(c *gin.Context) {
	out, err := service.GetAiHub(service.GetAiHubInput{})
	if err != nil {
		c.JSON(500, gin.H{
			"message": "服务器内部错误",
		})
		return
	}

	c.JSON(200, out)
}

// SaveHub 保存 AI Hub 配置（模型列表 + 功能设置，立即生效）
func (h *ApiAiHandler) SaveHub(c *gin.Context) {
	var req service.SaveAiHubInput
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(400, gin.H{
			"message": "请求参数错误",
		})
		return
	}

	if _, err := service.SaveAiHub(req); err != nil {
		c.JSON(400, gin.H{
			"message": err.Error(),
		})
		return
	}

	c.JSON(200, gin.H{
		"message": "ok",
	})
}

// PricePreview 预览智能改价在不同识别字段组合下发给模型的 user 消息
// body: {"fields":["price","cost"]} → {"prompt":"商品列表：…"}
func (h *ApiAiHandler) PricePreview(c *gin.Context) {
	var req service.PreviewPricePromptInput
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(400, gin.H{
			"message": "请求参数错误",
		})
		return
	}

	out, err := service.PreviewPricePrompt(req)
	if err != nil {
		c.JSON(400, gin.H{
			"message": err.Error(),
		})
		return
	}

	c.JSON(200, out)
}

// TestModel 测试模型连通性（可传已填未存的值；空字段回退已保存的第一个模型）
func (h *ApiAiHandler) TestModel(c *gin.Context) {
	var req service.TestAiModelInput
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(400, gin.H{
			"message": "请求参数错误",
		})
		return
	}

	out, err := service.TestAiModel(req)
	if err != nil {
		c.JSON(400, gin.H{
			"message": err.Error(),
		})
		return
	}

	c.JSON(200, out)
}
