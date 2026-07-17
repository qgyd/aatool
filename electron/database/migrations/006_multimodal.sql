-- 消息附件字段（多模态输入）
-- JSON 格式: [{ "type": "image", "base64": "...", "mimeType": "image/png", "size": 123456, "name": "screenshot.png" }]
ALTER TABLE chat_messages ADD COLUMN attachments TEXT DEFAULT NULL;

-- 模型视觉支持标识
ALTER TABLE ai_model_configs ADD COLUMN supports_vision INTEGER NOT NULL DEFAULT 0;
