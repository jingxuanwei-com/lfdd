package router

import (
	"server/core/web"
	"server/handler"
	"server/middleware"
)

// apiai AI Hub 接口：读取/保存多模型配置与功能设置、测试模型连通性，仅管理员（RoleGuard）
func apiAiRouter() {
	apiAiHandler := &handler.ApiAiHandler{}
	group := web.Engine.Group("/api/ai")

	group.GET("/hub", middleware.RoleGuard(), apiAiHandler.Hub)
	group.POST("/hub/save", middleware.RoleGuard(), apiAiHandler.SaveHub)
	group.POST("/price-preview", middleware.RoleGuard(), apiAiHandler.PricePreview)
	group.POST("/model/test", middleware.RoleGuard(), apiAiHandler.TestModel)
}
