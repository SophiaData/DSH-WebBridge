# DSH WebBridge 网页模型 Provider

当前默认只展示 ChatGPT 网页版；可用模型受账号登录状态及网页兼容性的限制。Gemini 已不再由 WebBridge 提供网页 Provider，其旧实现已删除，改由官方 Connected Apps MCP 连接独立只读网关（见 [README](../README.md)）。

| provider id | 网页模型 | 工具通道 |
| --- | --- | --- |
| `webbridge-chatgpt` | ChatGPT 网页版 | ChatGPT 原生 MCP → WebBridge → DSH 原工具执行器 |

其他历史站点预设可选启用，但默认不暴露；Google AI Studio 是独立站点。

## 与 DSH LLM 接口

来源是当前安装的 `@deepseek-ai/dsh-llm` 的 `LlmAdapter` 基类。主入口按站点创建 Provider，保留独立的 `ChatSession` 和 `WebChatAdapter`：

- `providerInfo`：Provider 标识与显示名
- `listModels`：从已登录的站点目录选择模型
- `resolveModel` / `prepareCall`：准备模型、推理档位与调用参数
- `stream` / `generate`：将网页回复转换成 DSH 文字块或工具调用块

### ChatGPT 路径

1. 每个 DSH Session 恢复独立的 ChatGPT 网页会话。
2. 输入框只发送新增用户内容及短上下文引用；网页侧使用 `dsh_get_context` 读取完整或增量上下文。
3. ChatGPT 原生 MCP 工具调用经 WebBridge 到 DSH 工具执行器。
4. 网页正文在生成期间流式同步回 DSH，支持取消与旧轮次恢复。

### 已移除的 Gemini 路径

`webbridge-gemini`、`gemini-web`、`gemini-protocol.js`、`gemini-dom.js`、Gemini 模型目录和 Gemini DOM 读取/回复判定已删除。WebChatAdapter 不再接受 `parseReply` 文本工具回调，也不再向网页注入工具 Schema 或解析 `<<<TOOL_CALLS>>>` 信封。Gemini 的工具调用只走官方 Connected Apps MCP；当前只读网关的部署与限制见仓库 README。

## 验收条件

- ChatGPT 原有 MCP、会话、模型目录和流式回归测试保持通过。
- Gemini 不在站点预设或模型菜单中；`loadAdapter(settings, 'gemini')` 以 `unknown-site` 拒绝。
- 通用站点上下文仅走原有 TXT 附件，不注入工具 Schema；ChatGPT 只走原生 MCP。
- 通过单元、冒烟与浏览器实测之后，才能宣称生产可用。
