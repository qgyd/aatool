---
AIGC:
    Label: "1"
    ContentProducer: 001191440300708461136T1XGW3
    ProduceID: d4ce44b6e6345ce0b1ef1fbbfadfde5d_f69bc96081a911f1bbe75254006c9bbf
    ReservedCode1: iEYgvFg4Mtj5D64JNIAp/hgseEVvrh7eoIidsJ06Het9RCShH3PYJf2QpAvoelspQs4rUZ6e4D9oQTRklnAS1NzkOj1enxzKFUwUi5TzxRLC1PYLmELEt4zilRgtR1cJd5+g/XJjeu6S/N9jsSO9u+1fuF+/kStksDKFSP+YlQu4JJHs/JOJ0BPPgiY=
    ContentPropagator: 001191440300708461136T1XGW3
    PropagateID: d4ce44b6e6345ce0b1ef1fbbfadfde5d_f69bc96081a911f1bbe75254006c9bbf
    ReservedCode2: iEYgvFg4Mtj5D64JNIAp/hgseEVvrh7eoIidsJ06Het9RCShH3PYJf2QpAvoelspQs4rUZ6e4D9oQTRklnAS1NzkOj1enxzKFUwUi5TzxRLC1PYLmELEt4zilRgtR1cJd5+g/XJjeu6S/N9jsSO9u+1fuF+/kStksDKFSP+YlQu4JJHs/JOJ0BPPgiY=
---

# 工作流节点类型设计

## 概述

本项目工作流系统定位为**低代码 AI 工作流编排引擎**，支持通过可视化拖拽方式组合 15 种节点类型，构建从简单自动化到复杂 Agent 协作的业务流程。

### 节点分组

所有节点按语义分为四大类：

| 分组 | 标识 | 职责 | 节点数 |
|---|---|---|---|
| 触发器（trigger） | ⚓ | 接收外部事件，启动工作流 | 2 |
| 流程控制（flow） | ⇉ | 控制执行路径的分支、循环与并行 | 5 |
| 逻辑处理（logic） | {} | 数据处理、转换与变量操作 | 4 |
| 执行器（action） | 🛠️ | 调用外部能力完成具体任务 | 6 |

## 节点分组

### 触发器（trigger）

工作流入口，监听外部事件并触发流程启动。

- **Webhook**：通过 HTTP 回调触发，支持签名校验与自定义响应
- **开始**：手动/定时触发的工作流起点

### 流程控制（flow）

控制工作流执行路径的走向与并发策略。

- **开始**：定义工作流入参
- **结束**：定义工作流输出
- **条件分支**：基于表达式/关键词/正则/语义进行多路分支
- **循环遍历**：遍历数组、条件循环、计数循环
- **并行分支**：多路并行执行，支持全部/任一/前 N 个完成等待策略

### 逻辑处理（logic）

负责数据转换、变量绑定与结构化处理。

- **代码执行**：内嵌 JS/Python 脚本，自由处理数据
- **变量赋值**：声明变量并绑定值，支持作用域管理
- **JSON 解析**：从 JSON 字符串中提取字段
- **JSON 构造**：基于模板构建 JSON 结构

### 执行器（action）

调用外部资源或服务，完成具体业务动作。

- **智能体**：调用大模型进行推理与生成
- **知识库检索**：从向量知识库中检索相关内容
- **函数调用**：调用已注册的工具函数
- **HTTP 请求**：向外部 API 发起 HTTP 调用
- **日志记录**：记录运行日志，支持持久化
- **人工审核**：暂停流程等待人工审批

## 节点详细说明

每个节点包含以下字段，使用表格组织：

| 字段 | 内容 |
|---|---|
| ID | 类型标识符 |
| 中文名 | 显示名 |
| 图标 | 视觉符号 |
| 颜色 | 主题色（hex） |
| 分组 | 所属分类 |
| 输入端口 | 端口名 + 说明 |
| 输出端口 | 端口名 + 说明 |
| 核心配置项 | 配置列表（用子列表） |
| 变量引用 | 是否支持 |
| 脚本模式 | 是否支持 |

## 节点列表

### 1. start（开始 / 输入）

| 字段 | 内容 |
|---|---|
| ID | `start` |
| 中文名 | 开始 |
| 图标 | ▶️ |
| 颜色 | `#10b981` |
| 分组 | flow |
| 输入端口 | 无 |
| 输出端口 | `output` — 携带用户输入数据 |
| 核心配置项 | - 变量名（默认 `user_input`）<br>- 默认值<br>- 输入校验：非空 / 最小长度 / 最大长度 / 正则匹配 |
| 变量引用 | ✅ |
| 脚本模式 | ❌ |

### 2. end（结束 / 输出）

| 字段 | 内容 |
|---|---|
| ID | `end` |
| 中文名 | 结束 |
| 图标 | ■ |
| 颜色 | `#10b981` |
| 分组 | flow |
| 输入端口 | `input` — 接收上游节点输出 |
| 输出端口 | 无 |
| 核心配置项 | - 输出内容（富文本 / JSON 模板）<br>- 输出格式：`text` / `markdown` / `json` / `card`<br>- 变量映射：`{{result}}`、`{{tool_data.city}}`<br>- 状态码：`200` / `400` / `500` |
| 变量引用 | ✅ |
| 脚本模式 | ⚠️（JSON 模板支持表达式） |

### 3. agent（智能体）

| 字段 | 内容 |
|---|---|
| ID | `agent` |
| 中文名 | 智能体 |
| 图标 | 💡 |
| 颜色 | `#6366f1` |
| 分组 | action |
| 输入端口 | `input` — 用户输入或上游输出 |
| 输出端口 | `success` — 推理成功<br>`error` — 调用异常 |
| 核心配置项 | - 模型选择<br>- 系统提示词<br>- 温度（0-1 滑块，默认 0.3）<br>- 最大 Token（默认 2048）<br>- 启用函数调用<br>- 可用工具<br>- 记忆上下文长度（默认 3 轮） |
| 变量引用 | ✅ |
| 脚本模式 | ⚠️（高级：支持自定义 prompt template） |

### 4. knowledge_retrieval（知识库检索）

| 字段 | 内容 |
|---|---|
| ID | `knowledge_retrieval` |
| 中文名 | 知识库检索 |
| 图标 | 🔍 |
| 颜色 | `#06b6d4` |
| 分组 | action |
| 输入端口 | `query` — 检索查询文本 |
| 输出端口 | `results` — 检索到内容<br>`empty` — 无匹配结果 |
| 核心配置项 | - 知识库源<br>- 检索方式：向量 / 关键词 / 混合<br>- Top K（默认 3）<br>- 相似度阈值（0-1 滑块，默认 0.5）<br>- 返回字段：标题 / 内容 / 来源 / 元数据 |
| 变量引用 | ✅ |
| 脚本模式 | ❌ |

### 5. condition（条件分支）

| 字段 | 内容 |
|---|---|
| ID | `condition` |
| 中文名 | 条件分支 |
| 图标 | ◇ |
| 颜色 | `#f59e0b` |
| 分组 | flow |
| 输入端口 | `input` — 待判定的数据 |
| 输出端口 | 多分支（每条分支一条线，名称可编辑） |
| 核心配置项 | - 分支列表（每条含名称、表达式、优先级、可排序）<br>- 默认分支（始终排最后）<br>- 判断方式：表达式 / 关键词匹配 / 正则 / 语义相似度 |
| 变量引用 | ✅ |
| 脚本模式 | ✅（表达式引擎支持 JS-like） |

### 6. assign（变量赋值）

| 字段 | 内容 |
|---|---|
| ID | `assign` |
| 中文名 | 变量赋值 |
| 图标 | ➕ |
| 颜色 | `#10b981` |
| 分组 | logic |
| 输入端口 | `input` — 上下文数据 |
| 输出端口 | `output` — 附加变量后的数据 |
| 核心配置项 | - 变量名（必填，如 `city`）<br>- 值（支持 `{{user_input}}`、`{{tool_result.temp}}`）<br>- 作用域：会话级 / 流程级 / 临时<br>- 类型推断（自动识别 `string` / `number` / `bool` / `object`） |
| 变量引用 | ✅ |
| 脚本模式 | ✅（高级：支持 JS 计算） |

### 7. json_parse（JSON 解析）

| 字段 | 内容 |
|---|---|
| ID | `json_parse` |
| 中文名 | JSON 解析 |
| 图标 | `{}` |
| 颜色 | `#10b981` |
| 分组 | logic |
| 输入端口 | `json_str` — JSON 字符串 |
| 输出端口 | `parsed` — 解析后的对象<br>`error` — 解析失败 |
| 核心配置项 | - 输入字段（选择上游节点输出）<br>- JSONPath 路径提取（`$.data.weather[0].temp`）<br>- 默认值 |
| 变量引用 | ✅ |
| 脚本模式 | ❌ |

### 8. json_build（JSON 构造）

| 字段 | 内容 |
|---|---|
| ID | `json_build` |
| 中文名 | JSON 构造 |
| 图标 | `[]` |
| 颜色 | `#10b981` |
| 分组 | logic |
| 输入端口 | `input` — 上游数据 |
| 输出端口 | `output` — 构造后的 JSON 字符串 |
| 核心配置项 | - 模板结构（可视化 JSON 编辑器）<br>- 变量插入（点击字段 → 选择 `{{var}}`） |
| 变量引用 | ✅ |
| 脚本模式 | ❌ |

### 9. tool_call（函数调用）

| 字段 | 内容 |
|---|---|
| ID | `tool_call` |
| 中文名 | 函数调用 |
| 图标 | 🛠️ |
| 颜色 | `#0ea5e9` |
| 分组 | action |
| 输入端口 | `params` — 函数参数 |
| 输出端口 | `success` — 调用成功<br>`error` — 调用失败<br>`timeout` — 超时 |
| 核心配置项 | - 工具选择（已注册工具列表）<br>- 参数映射（表格）<br>- 超时时间（默认 10s）<br>- 重试次数（0-3）<br>- 缓存开关<br>- 异步回调模式 |
| 变量引用 | ✅ |
| 脚本模式 | ❌ |

### 10. http_request（HTTP 请求）

| 字段 | 内容 |
|---|---|
| ID | `http_request` |
| 中文名 | HTTP 请求 |
| 图标 | 🌐 |
| 颜色 | `#06b6d4` |
| 分组 | action |
| 输入端口 | `config` — 请求配置数据 |
| 输出端口 | `response` — 响应数据<br>`error` — 请求异常 |
| 核心配置项 | - 方法：`GET` / `POST` / `PUT` / `DELETE`<br>- URL<br>- Headers（键值对）<br>- Body（JSON / YAML / 文本）<br>- 认证：Bearer Token / Basic Auth / API Key<br>- 文件上传（`multipart/form-data`） |
| 变量引用 | ✅ |
| 脚本模式 | ✅（Body 支持模板 + 脚本生成） |

### 11. log（日志记录）

| 字段 | 内容 |
|---|---|
| ID | `log` |
| 中文名 | 日志记录 |
| 图标 | 📝 |
| 颜色 | `#64748b` |
| 分组 | action |
| 输入端口 | `message` — 日志信息 |
| 输出端口 | `output` — 透传上游数据 |
| 核心配置项 | - 日志级别：`info` / `warn` / `error`<br>- 内容模板（`{{user_input}}`、`{{agent_output}}`）<br>- 是否持久化：数据库 / 仅内存 |
| 变量引用 | ✅ |
| 脚本模式 | ❌ |

### 12. manual_review（人工审核）

| 字段 | 内容 |
|---|---|
| ID | `manual_review` |
| 中文名 | 人工审核 |
| 图标 | 👤 |
| 颜色 | `#ec4899` |
| 分组 | action |
| 输入端口 | `data` — 待审核数据 |
| 输出端口 | `approved` — 审核通过<br>`rejected` — 审核驳回 |
| 核心配置项 | - 审核说明（富文本）<br>- 通知方式：飞书 / 钉钉 / Webhook<br>- 超时自动处理：拒绝 / 跳过 / 重试 |
| 变量引用 | ✅ |
| 脚本模式 | ❌ |

### 13. loop（循环遍历）

| 字段 | 内容 |
|---|---|
| ID | `loop` |
| 中文名 | 循环遍历 |
| 图标 | ⟳ |
| 颜色 | `#f59e0b` |
| 分组 | flow |
| 输入端口 | `items` — 数组或集合 |
| 输出端口 | `item` — 每次循环的当前元素<br>`done` — 循环结束<br>`empty` — 空数组<br>`index` — 当前索引（0-based） |
| 核心配置项 | - **循环类型**：遍历数组 / 条件循环 / 计数循环<br>- **遍历数组模式**：数组来源（`{{node_id.output}}`）、最大迭代次数（默认 100）<br>- **条件循环模式**：循环条件（`{{count}} < 10`）、最大迭代次数<br>- **计数循环模式**：起始值 / 结束值 / 步长<br>- 并发模式：串行 / 并行<br>- 并发上限（默认 5） |
| 变量引用 | ✅ |
| 脚本模式 | ❌ |

### 14. parallel（并行分支）

| 字段 | 内容 |
|---|---|
| ID | `parallel` |
| 中文名 | 并行分支 |
| 图标 | ⇉ |
| 颜色 | `#8b5cf6` |
| 分组 | flow |
| 输入端口 | `input` — 分发给各分支的数据 |
| 输出端口 | `merged` — 全部完成后的合并结果<br>`any` — 任一完成时 |
| 核心配置项 | - 分支列表（名称 + 超时秒数）<br>- 等待策略：全部完成 / 任一完成 / 前 N 个完成<br>- 前 N 个数量（`first_n` 时显示）<br>- 失败策略：忽略失败 / 任一失败则中止 / 全部失败才中止 |
| 变量引用 | ✅ |
| 脚本模式 | ❌ |

### 15. webhook（Webhook 触发）

| 字段 | 内容 |
|---|---|
| ID | `webhook` |
| 中文名 | Webhook |
| 图标 | ⚓ |
| 颜色 | `#3b82f6` |
| 分组 | trigger |
| 输入端口 | `config` — Webhook 配置 |
| 输出端口 | `data` — 回调携带的数据<br>`timeout` — 超时 |
| 核心配置项 | - Webhook URL（自动生成或自定义，格式：`{{base_url}}/webhook/{{workflow_id}}/{{node_id}}`）<br>- HTTP 方法：`POST` / `GET`<br>- 验证方式：无 / 签名校验 / Basic Auth<br>- 签名密钥（签名校验时）<br>- 用户名 / 密码（Basic Auth 时）<br>- 超时时间（分钟，默认 30）<br>- 超时后处理：走 `timeout` 端口 / 中止流程 / 重试<br>- 响应模板（JSON 编辑器） |
| 变量引用 | ✅ |
| 脚本模式 | ❌ |

## 通用配置（高级设置）

所有节点都内置以下四个高级选项，位于配置面板底部「高级设置」折叠区（默认收起）：

### 1. 节点名称 & 备注

- 自定义显示名（默认使用类型中文名）
- 备注描述（hover 节点时 tooltip 显示）

### 2. 执行前置条件

- 表达式过滤（如 `{{user_input}} != ""`、`{{agent_output.status}} == 200`、`{{loop_index}} < 5`）
- 不满足时行为：跳过（走 `skip` 端口）/ 中止流程
- 可选添加 `skip` 输出端口

### 3. 脚本模式

- 启用后，节点执行前运行脚本，返回值覆盖默认配置
- 语言：JavaScript / Python
- 可访问变量：`$config`（节点配置）、`$input`（上游输出）、`$ctx`（流程上下文）
- 示例：

  ```javascript
  return { ...$config, temperature: $input.isCreative ? 0.8 : 0.2 }
  ```

### 4. 结果缓存

- 启用后，相同输入参数在 TTL 内不重复执行
- TTL 默认 300 秒
- 对 `agent` / `knowledge_retrieval` / `http_request` 等节点特别有用

## 数据结构

### 节点通用结构

```typescript
interface WorkflowNodeData {
  label?: string
  displayName?: string       // 自定义显示名
  description?: string       // 备注
  // 类型专属配置
  agentConfig?: AgentConfig
  conditionBranches?: ConditionBranch[]
  // ...其他
  advanced?: NodeAdvancedConfig  // 高级设置
}
```

### 高级设置结构

```typescript
interface NodeAdvancedConfig {
  scriptMode?: {
    enabled: boolean
    language: 'javascript' | 'python'
    code: string
  }
  precondition?: {
    expression: string
    onFail: 'skip' | 'abort'
    addSkipPort: boolean
  }
  cache?: {
    enabled: boolean
    ttl: number               // 秒，默认 300
  }
}
```

## 实施状态

### 止血阶段 ✅ 已完成

- 节点自定义名称 + 备注
- `condition` 节点多分支 + 优先级排序
- `http_request` 响应缓存

### 整容阶段 ✅ 已完成

- 新增 `loop` 节点
- 新增 `code` 节点

### 健体阶段 ✅ 已完成

- 新增 `parallel` 节点
- 新增 `webhook` 节点
- 三项通用高级配置（前置条件、脚本模式、结果缓存）全节点覆盖

## 后续优化建议

- 执行器需要补 runner 引擎实现
- 表达式引擎需支持完整 JS-like 语法
- 流程级调试模式：单步执行、断点、中间变量查看
- 节点市场：预置常用节点组合模板
- 节点版本管理：节点配置变更不影响已部署工作流
*（内容由AI生成，仅供参考）*
