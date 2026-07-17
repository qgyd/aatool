# AIagrnt 增量系统设计文档

> 架构师：高见远 (Gao)  
> 日期：2025-07-16  
> 范围：P0-01 ~ P0-04, P1-01 ~ P1-05

---

## Part A: 系统设计

### 1. 实现方案

#### 1.1 核心技术挑战分析

| 挑战 | 难度 | 关键点 |
|------|------|--------|
| sqlite-vec 在 Electron 中加载 native 扩展 | 高 | better-sqlite3 的 `loadExtension` + 跨平台路径解析 + @electron/rebuild |
| Embedding 模型推理不阻塞主进程 | 高 | Worker Thread + Transformers.js + 模型懒加载 |
| 混合检索（向量 0.7 + 关键词 0.3） | 中 | 两路检索结果归一化 + 加权融合 |
| API Key 加密存储 + 向后兼容 | 中 | Electron safeStorage + 明文迁移 + renderer 内存缓存 |
| ChatPage 重构（453行 → <250行） | 中 | 逻辑抽取到 composable + service 层 |
| 流式渲染不完整 Markdown 代码块 | 中 | markdown-it 容错 + 流式增量渲染策略 |
| 数据备份/恢复（WAL checkpoint + 文件替换） | 中 | 连接生命周期管理 + 迁移重跑 |

#### 1.2 框架与库选型

| 需求 | 选型 | 理由 |
|------|------|------|
| 向量存储与检索 | `sqlite-vec` | 原生 SQLite 扩展，与 better-sqlite3 无缝集成；通过 `loadExtension` 加载；支持 KNN 搜索 |
| Embedding 模型推理 | `@huggingface/transformers` (Transformers.js v3) | 内置 ONNX Runtime；自动管理模型下载；提供 `pipeline('feature-extraction')` API；支持 `Xenova/all-MiniLM-L6-v2` (384维) |
| Worker 线程通信 | Node.js `worker_threads` | 原生模块，无需额外依赖；主进程 ↔ Worker 通过 `postMessage` 通信 |
| Markdown 渲染 | `markdown-it` | 插件生态丰富；支持流式安全渲染；可自定义 renderer |
| 代码语法高亮 | `shiki` | 使用 VS Code 主题；支持 100+ 语言；与 markdown-it 集成（`@shikijs/markdown-it`） |
| 全文搜索 | SQLite FTS5 | 原生支持，无需额外依赖；触发器自动同步 |

#### 1.3 架构模式

沿用现有 **分层架构 + IPC 桥接** 模式：

```
Renderer (Vue 3)                    Main Process (Electron)           Worker Thread
┌─────────────────┐                ┌──────────────────────────┐     ┌─────────────────┐
│  Views/Components│                │  Services Layer           │     │  Embedding       │
│       ↓          │   IPC invoke   │  ├─ EncryptionService     │     │  Worker          │
│  Composables     │ ←───────────→ │  ├─ ModelService          │ ←→ │  (Transformers.js)│
│  (useChatStream) │                │  ├─ EmbeddingService      │     │                  │
│       ↓          │                │  ├─ VectorSearchService   │     │  postMessage     │
│  Stores (Pinia)  │                │  ├─ KnowledgeService      │     │  protocol        │
│       ↓          │                │  ├─ ChatService           │     └─────────────────┘
│  API Layer       │                │  ├─ ChatSearchService     │
│  (ipc invoke)    │                │  ├─ BackupService         │
│  AI Service      │   fetch SSE    │  └─ AIService (main proc) │
│  (fetch stream)  │ ←─────────────→│                           │
└─────────────────┘                └──────────────────────────┘
```

**关键决策 — AI 流式请求位置**：

- **保持在 Renderer 层执行 fetch**（不移到主进程代理），理由：
  1. PRD 明确要求"callAIStream fetch 逻辑抽取到 `src/services/ai-service.ts`"（renderer 侧）
  2. Renderer 的 `fetch` + `ReadableStream` 原生支持 SSE，无需 IPC 流式传输的复杂事件桥接
  3. API Key 通过 `model:get-api-key` IPC 临时获取，内存缓存不持久化
- **主进程仅提供解密服务**，不参与 HTTP 请求

---

### 2. 文件列表

#### 新增文件

```
# 数据库迁移
electron/database/migrations/003_vector_search.sql          [新增]
electron/database/migrations/005_chat_search.sql             [新增]
electron/database/migrations/006_multimodal.sql               [新增]

# 主进程 - 基础设施服务
electron/services/encryption.service.ts                       [新增]
electron/services/embedding.service.ts                        [新增]
electron/services/vector-search.service.ts                    [新增]
electron/services/chat-search.service.ts                      [新增]
electron/services/backup.service.ts                            [新增]

# 主进程 - Worker
electron/workers/embedding.worker.ts                          [新增]

# 主进程 - IPC
electron/ipc/app.ipc.ts                                       [新增]

# 主进程 - 工具
electron/utils/model-downloader.ts                            [新增]

# Renderer - 服务层
src/services/ai-service.ts                                     [新增]

# Renderer - Composables
src/composables/useChatStream.ts                               [新增]
src/composables/useOnboarding.ts                               [新增]

# Renderer - Onboarding 组件
src/components/business/onboarding/OnboardingWizard.vue        [新增]
src/components/business/onboarding/OnboardingStepModel.vue     [新增]
src/components/business/onboarding/OnboardingStepAgent.vue     [新增]
src/components/business/onboarding/OnboardingStepChat.vue      [新增]
src/views/onboarding/OnboardingPage.vue                        [新增]

# Renderer - API 层
src/api/modules/app.api.ts                                     [新增]
```

#### 修改文件

```
# 配置与入口
package.json                                                    [修改]
vite.config.ts                                                  [修改]
electron/main.ts                                                [修改]
electron/preload.ts                                             [修改]
electron/ipc/index.ts                                           [修改]

# 数据库
electron/database/index.ts                                     [修改]

# 主进程 - 服务层（已有文件修改）
electron/services/encryption.service.ts → model.service.ts     [修改 model.service]
electron/services/knowledge.service.ts                         [修改]
electron/services/agent.service.ts                             [修改]
electron/services/chat.service.ts                               [修改]
electron/services/model.service.ts                              [修改]

# 主进程 - IPC（已有文件修改）
electron/ipc/knowledge.ipc.ts                                  [修改]
electron/ipc/chat.ipc.ts                                       [修改]
electron/ipc/model.ipc.ts                                      [修改]

# Renderer - 类型
src/types/api.ts                                                [修改]
src/types/chat.ts                                               [修改]
src/types/knowledge.ts                                          [修改]
src/types/model.ts                                              [修改]

# Renderer - API 层
src/api/modules/knowledge.api.ts                                [修改]
src/api/modules/chat.api.ts                                     [修改]
src/api/modules/model.api.ts                                    [修改]

# Renderer - Stores
src/stores/useModelStore.ts                                     [修改]
src/stores/useChatStore.ts                                      [修改]
src/stores/useKnowledgeStore.ts                                 [修改]

# Renderer - Chat 组件
src/views/chat/ChatPage.vue                                     [修改]
src/components/business/chat/ChatInput.vue                     [修改]
src/components/business/chat/ChatMessage.vue                    [修改]
src/components/business/chat/ChatSessionList.vue               [修改]

# Renderer - 通用组件
src/components/common/AppMarkdown.vue                           [修改]

# Renderer - 路由
src/router/routes.ts                                            [修改]
src/router/index.ts                                             [修改]
```

---

### 3. 数据结构和接口设计

#### 3.1 数据库表结构变更

**迁移 003_vector_search.sql (P0-01)**：
```sql
-- 文档分块表
CREATE TABLE IF NOT EXISTS document_chunks (
    id                TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    document_id       TEXT NOT NULL,
    knowledge_base_id TEXT NOT NULL,
    content           TEXT NOT NULL,
    chunk_index       INTEGER NOT NULL,
    char_count        INTEGER NOT NULL,
    created_at        TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (document_id) REFERENCES knowledge_documents(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_chunks_doc ON document_chunks(document_id);
CREATE INDEX IF NOT EXISTS idx_chunks_kb ON document_chunks(knowledge_base_id);

-- 向量嵌入虚拟表（sqlite-vec vec0 模块）
CREATE VIRTUAL TABLE IF NOT EXISTS document_embeddings USING vec0(
    embedding        float[384],
    chunk_id          TEXT,
    knowledge_base_id TEXT
);
```

**迁移 005_chat_search.sql (P1-02)**：
```sql
-- FTS5 全文索引
CREATE VIRTUAL TABLE IF NOT EXISTS chat_messages_fts USING fts5(
    content,
    content='chat_messages',
    content_rowid='rowid',
    tokenize='unicode61'
);

-- 同步触发器
CREATE TRIGGER IF NOT EXISTS chat_messages_ai AFTER INSERT ON chat_messages BEGIN
    INSERT INTO chat_messages_fts(rowid, content) VALUES (new.rowid, new.content);
END;
CREATE TRIGGER IF NOT EXISTS chat_messages_ad AFTER DELETE ON chat_messages BEGIN
    INSERT INTO chat_messages_fts(chat_messages_fts, rowid, content) VALUES('delete', old.rowid, old.content);
END;
CREATE TRIGGER IF NOT EXISTS chat_messages_au AFTER UPDATE ON chat_messages BEGIN
    INSERT INTO chat_messages_fts(chat_messages_fts, rowid, content) VALUES('delete', old.rowid, old.content);
    INSERT INTO chat_messages_fts(rowid, content) VALUES (new.rowid, new.content);
END;

-- 回填已有数据
INSERT INTO chat_messages_fts(rowid, content) SELECT rowid, content FROM chat_messages;
```

**迁移 006_multimodal.sql (P0-04)**：
```sql
-- 消息附件字段
ALTER TABLE chat_messages ADD COLUMN attachments TEXT DEFAULT NULL;
-- JSON 格式: [{ "type": "image", "base64": "...", "mimeType": "image/png", "size": 123456 }]

-- 模型视觉支持标识
ALTER TABLE ai_model_configs ADD COLUMN supports_vision INTEGER NOT NULL DEFAULT 0;
```

#### 3.2 TypeScript 类型定义

```typescript
// ===== src/types/knowledge.ts (修改) =====

/** 文档分块 */
export interface DocumentChunk {
  id: string
  documentId: string
  knowledgeBaseId: string
  content: string
  chunkIndex: number
  charCount: number
  createdAt: string
}

/** 向量检索结果 */
export interface VectorSearchResult {
  chunkId: string
  documentId: string
  knowledgeBaseId: string
  content: string
  score: number          // 综合得分 (0~1)
  vectorScore: number    // 向量相似度得分
  keywordScore: number   // 关键词匹配得分
  documentTitle: string
  chunkIndex: number
}

/** 混合检索请求 */
export interface HybridSearchRequest {
  query: string
  knowledgeBaseIds: string[]
  topK?: number              // 默认 5
  vectorWeight?: number      // 默认 0.7
  keywordWeight?: number     // 默认 0.3
}

// ===== src/types/chat.ts (修改) =====

/** 消息附件 */
export interface ChatAttachment {
  type: 'image'
  base64: string
  mimeType: string
  size: number
  name?: string
}

/** 引用来源 */
export interface MessageReference {
  documentId: string
  documentTitle: string
  chunkId: string
  content: string       // 截取的前 N 字符
  score: number
}

/** 扩展 ChatMessage.metadata */
// metadata.references 类型从 { title: string; url: string }[] 改为 MessageReference[]

/** 对话搜索结果 */
export interface ChatSearchResult {
  messageId: string
  sessionId: string
  sessionTitle: string
  content: string
  snippet: string       // 高亮片段
  createdAt: string
  role: string
}

/** 对话搜索请求 */
export interface ChatSearchRequest {
  keyword: string
  sessionId?: string    // 不传则全局搜索
  limit?: number        // 默认 50
}

// ===== src/types/model.ts (修改) =====

export interface AIModelConfig {
  // ...已有字段...
  supportsVision: boolean   // [新增] 是否支持视觉输入
}

// ===== src/types/api.ts (修改) =====

/** IPC 通道映射（增量） */
export interface IPCChannelMap {
  // 已有
  'knowledge:list': ...
  'knowledge:search': ...
  // ... (保持不变)

  // 新增 - 知识库向量检索
  'knowledge:embed-document': (documentId: string) => Promise<{ chunkCount: number; embeddingCount: number }>
  'knowledge:vector-search': (request: HybridSearchRequest) => Promise<VectorSearchResult[]>
  'knowledge:rebuild-embeddings': (knowledgeBaseId: string) => Promise<void>

  // 新增 - 模型加密
  'model:get-api-key': (modelId: string) => Promise<string | null>

  // 新增 - 对话搜索
  'chat:search-messages': (request: ChatSearchRequest) => Promise<ChatSearchResult[]>

  // 新增 - 数据备份
  'app:export-data': () => Promise<{ success: boolean; path?: string; error?: string }>
  'app:import-data': () => Promise<{ success: boolean; error?: string }>

  // 新增 - 首次检测
  'app:check-onboarding': () => Promise<{ needsOnboarding: boolean }>
}
```

#### 3.3 类图（ClassDiagram）

```mermaid
classDiagram
    class EncryptionService {
        -safeStorage: Electron.SafeStorage
        +isAvailable() boolean
        +encrypt(plaintext: string) string
        +decrypt(ciphertext: string) string
        +migratePlaintextKeys() void
    }

    class ModelService {
        -db: Database
        +list() AIModelConfigRow[]
        +detail(id: string) AIModelConfigRow
        +create(data: CreateModelInput) AIModelConfigRow
        +update(id: string, data: UpdateModelInput) AIModelConfigRow
        +remove(id: string) void
        +setDefault(id: string) AIModelConfigRow[]
        +getDefault() AIModelConfigRow
        +getDecryptedApiKey(id: string) string
    }

    class EmbeddingService {
        -worker: Worker
        -isInitialized: boolean
        -initPromise: Promise
        +ensureInitialized() Promise~void~
        +embed(text: string) Promise~number[]~
        +embedBatch(texts: string[]) Promise~number[][]~
        +terminate() void
    }

    class EmbeddingWorker {
        -pipeline: Pipeline
        +loadModel() Promise~void~
        +embed(text: string) Promise~number[]~
        +embedBatch(texts: string[]) Promise~number[][]~
    }

    class VectorSearchService {
        -db: Database
        -embeddingService: EmbeddingService
        +searchByVector(vector: number[], kbIds: string[], topK: number) ChunkResult[]
        +searchByKeyword(query: string, kbIds: string[], topK: number) ChunkResult[]
        +hybridSearch(request: HybridSearchRequest) VectorSearchResult[]
        +storeEmbeddings(chunkId: string, kbId: string, vector: number[]) void
        +deleteByDocument(documentId: string) void
        +deleteByKnowledgeBase(kbId: string) void
    }

    class KnowledgeService {
        -db: Database
        -vectorSearchService: VectorSearchService
        +list(query) PaginatedResult
        +detail(id: string) KnowledgeBase
        +create(data) KnowledgeBase
        +update(id, data) KnowledgeBase
        +remove(id: string) void
        +uploadDocument(file, kbId) KnowledgeDocument
        +chunkDocument(content: string, chunkSize: int, overlap: int) string[]
        +embedDocument(documentId: string) void
        +removeDocument(id: string) void
        +search(query: string) Document[]
        +vectorSearch(request: HybridSearchRequest) VectorSearchResult[]
    }

    class AgentService {
        -db: Database
        +list() Agent[]
        +detail(id: string) Agent
        +create(data) Agent
        +update(id, data) Agent
        +remove(id: string) void
    }

    class ChatService {
        -db: Database
        +sessions(query) PaginatedResult
        +messages(sessionId: string) ChatMessage[]
        +createSession(id?, agentId?, title?) ChatSession
        +deleteSession(id: string) void
        +renameSession(id, title) void
        +saveMessage(data) void
        +saveSessionMessages(sessionId, messages[]) void
        +searchMessages(request: ChatSearchRequest) ChatSearchResult[]
    }

    class ChatSearchService {
        -db: Database
        +search(keyword: string, sessionId?, limit?) ChatSearchResult[]
        +highlight(content: string, keyword: string) string
    }

    class BackupService {
        -db: Database
        +exportData() Promise~{success, path}~
        +importData() Promise~{success}~
    }

    class AIService {
        -apiKeyCache: Map~string, string~
        +getApiKey(modelId: string) Promise~string~
        +buildMessagesWithRAG(agent, history, ragResults, userContent) Message[]
        +buildVisionContent(text: string, attachments: ChatAttachment[]) ContentPart[]
        +streamGenerate(config: StreamConfig) AsyncGenerator~StreamChunk~
        +clearApiKeyCache() void
    }

    class UseChatStream {
        -isStreaming: Ref~boolean~
        -streamContent: Ref~string~
        -streamThinking: Ref~string~
        +streamGenerate(sessionId: string, content: string, options: StreamOptions) Promise~void~
        +stop() void
        +regenerate(sessionId: string, aiMessageId: string) Promise~void~
    }

    class UseOnboarding {
        -currentStep: Ref~number~
        -needsOnboarding: Ref~boolean~
        +checkOnboarding() Promise~void~
        +completeOnboarding() Promise~void~
        +skipOnboarding() Promise~void~
    }

    EncryptionService --> ModelService : provides encrypt/decrypt
    ModelService --> EncryptionService : uses for api_key
    EmbeddingService --> EmbeddingWorker : manages via postMessage
    VectorSearchService --> EmbeddingService : embeds query
    KnowledgeService --> VectorSearchService : delegates search
    UseChatStream --> AIService : calls streamGenerate
    AIService --> ModelService : getDecryptedApiKey (via IPC)
    UseOnboarding --> ModelService : creates default model
    UseOnboarding --> AgentService : creates default agent
```

> 完整 Mermaid 源码见 `docs/class-diagram.mermaid`

---

### 4. 程序调用流程

#### 4.1 文档上传 + Embedding 生成

```mermaid
sequenceDiagram
    participant U as User
    participant R as Renderer (KnowledgeUpload)
    participant KI as knowledge.ipc
    participant KS as KnowledgeService
    participant ES as EmbeddingService
    participant EW as EmbeddingWorker
    participant VSS as VectorSearchService
    participant DB as SQLite (better-sqlite3)

    U->>R: 选择文件上传
    R->>KI: invoke('knowledge:upload-document', {file, kbId})
    KI->>KS: uploadDocument(file, kbId)
    KS->>DB: INSERT knowledge_documents (status='processing')
    KS->>KS: chunkDocument(content, 512, 64)
    KS->>DB: INSERT document_chunks (batch)
    KS->>ES: embedBatch(chunkTexts[])
    ES->>EW: postMessage({type:'embedBatch', texts})
    EW->>EW: pipeline('feature-extraction', texts)
    EW-->>ES: postMessage({type:'result', vectors[][]})
    ES-->>KS: vectors: number[][]
    KS->>VSS: storeEmbeddings(chunkIds, kbId, vectors)
    VSS->>DB: INSERT INTO document_embeddings (vec0)
    KS->>DB: UPDATE knowledge_documents SET status='completed', chunk_count=N
    KS-->>KI: {chunkCount, embeddingCount}
    KI-->>R: result
    R-->>U: 上传完成
```

#### 4.2 对话发送 + RAG 检索 + 流式响应

```mermaid
sequenceDiagram
    participant U as User
    participant CP as ChatPage.vue
    participant UCS as useChatStream
    participant AS as AIService (renderer)
    participant KI as knowledge.ipc
    participant MI as model.ipc
    participant KS as KnowledgeService
    participant VSS as VectorSearchService
    participant ES as EmbeddingService
    participant DB as SQLite
    participant LLM as LLM API (SSE)

    U->>CP: 输入消息 + (可选)图片 → 点击发送
    CP->>UCS: streamGenerate(sessionId, content, {attachments, agent})

    UCS->>KI: invoke('knowledge:vector-search', {query: content, kbIds: agent.knowledge_base_ids, topK: 5})
    KI->>KS: vectorSearch(request)
    KS->>ES: embed(query)
    ES->>ES: (worker thread 推理)
    ES-->>KS: queryVector: number[384]
    KS->>VSS: hybridSearch(query, queryVector, kbIds, topK)
    VSS->>DB: SELECT FROM document_embeddings WHERE embedding MATCH ? AND k=5
    VSS->>DB: SELECT FROM document_chunks WHERE content LIKE ? (keyword fallback)
    VSS-->>KS: results: VectorSearchResult[]
    KS-->>KI: results
    KI-->>UCS: ragResults: VectorSearchResult[]

    UCS->>MI: invoke('model:get-api-key', modelId)
    MI->>DB: SELECT api_key FROM ai_model_configs WHERE id=?
    MI->>MI: encryptionService.decrypt(api_key)
    MI-->>UCS: apiKey (plaintext, in-memory)

    UCS->>AS: streamGenerate({model, apiKey, messages, ragResults, attachments})
    AS->>AS: buildMessagesWithRAG(agent, history, ragResults, content)
    AS->>AS: buildVisionContent(content, attachments) [if images]
    AS->>LLM: POST /chat/completions (stream=true, SSE)

    loop SSE chunks
        LLM-->>AS: data: {delta: {content, reasoning_content}}
        AS-->>UCS: yield {type:'content'|'thinking', text}
        UCS-->>CP: update aiMsg.content / thinkingContent
        CP-->>U: 实时渲染流式内容
    end

    LLM-->>AS: data: [DONE]
    UCS->>DB: saveMessage(user) + saveMessage(assistant, metadata.references=ragResults)
    UCS-->>CP: done
```

#### 4.3 API Key 加密迁移流程

```mermaid
sequenceDiagram
    participant M as Main Process
    participant ES as EncryptionService
    participant MS as ModelService
    participant DB as SQLite

    M->>ES: migratePlaintextKeys() (app ready)
    ES->>ES: isAvailable() → safeStorage.isEncryptionAvailable()
    alt safeStorage 可用
        ES->>DB: SELECT id, api_key FROM ai_model_configs
        loop 每条记录
            ES->>ES: detectPlaintext(key) → 判断是否已加密
            alt 明文
                ES->>ES: safeStorage.encryptString(key)
                ES->>DB: UPDATE ai_model_configs SET api_key=? WHERE id=?
                Note over ES: 加密后的字符串以特定前缀标记
            end
        end
    else safeStorage 不可用
        ES->>ES: fallback: base64 编码 + console.warn
    end
```

#### 4.4 数据备份/恢复

```mermaid
sequenceDiagram
    participant R as Renderer
    participant AI as app.ipc
    participant BS as BackupService
    participant DB as SQLite
    participant DG as Electron Dialog

    Note over R,DB: === 导出 ===
    R->>AI: invoke('app:export-data')
    AI->>BS: exportData()
    BS->>DG: showSaveDialog({defaultPath: 'aiagrnt-backup.db'})
    DG-->>BS: filePath
    BS->>DB: PRAGMA wal_checkpoint(TRUNCATE)
    BS->>BS: fs.copyFileSync(dbPath, filePath)
    BS-->>AI: {success: true, path}
    AI-->>R: 导出成功提示

    Note over R,DB: === 导入 ===
    R->>AI: invoke('app:import-data')
    AI->>BS: importData()
    BS->>DG: showOpenDialog({filters: [{name:'DB', extensions:['db']}]})
    DG-->>BS: filePath
    BS->>BS: db.close() (关闭当前连接)
    BS->>BS: fs.copyFileSync(filePath, dbPath)
    BS->>BS: initDatabase() (重新打开)
    BS->>BS: runMigrations() (确保 schema 最新)
    BS-->>AI: {success: true}
    AI-->>R: 导入成功，即将重启
    R->>R: app.relaunch()
```

> 完整 Mermaid 源码见 `docs/sequence-diagram.mermaid`

---

### 5. 待明确事项

| # | 问题 | 当前假设 | 需确认方 |
|---|------|----------|----------|
| 1 | sqlite-vec 的 npm 包名和版本？当前 npm 上有 `sqlite-vec` 包，但需确认是否包含预编译二进制 | 假设使用 `sqlite-vec` npm 包，提供 `getLoadablePath()` 函数返回平台对应的 `.dylib/.so/.dll` | 开发者验证 |
| 2 | Transformers.js v3 在 Electron 主进程中加载 ONNX Runtime 是否有兼容性问题？ | 假设 `@huggingface/transformers` 可在 Node.js worker thread 中正常运行；如遇问题则降级为 `onnxruntime-node` + 手动下载 ONNX 模型 | 开发者验证 |
| 3 | 模型下载到 `userData/models/` 目录，23MB 模型首次下载是否需要进度条？ | 假设需要简单的下载进度提示（通过 IPC 事件推送到 renderer） | PM 确认 |
| 4 | 对话搜索结果的展示形式：是在 ChatSessionList 顶部显示下拉结果，还是独立面板？ | 假设在 ChatSessionList 顶部内联显示搜索结果列表 | PM 确认 |
| 5 | Onboarding 是否支持通过路由 `/onboarding` 访问，还是仅作为 overlay？ | 假设使用独立路由 `/onboarding`，完成后 redirect 到 `/chat` | PM 确认 |
| 6 | 数据导入后是否需要自动重启应用？还是热重载数据？ | 假设导入后 `app.relaunch()` 重启（更安全，避免状态不一致） | PM 确认 |
| 7 | sqlite-vec 在生产打包后（electron-builder asar unpack）的路径解析 | 假设需要在 `electron-builder.yml` 中配置 `asarUnpack` 包含 sqlite-vec 原生模块 | 开发者验证 |

---

## Part B: 任务分解

### 6. 依赖包列表

```bash
# 生产依赖
npm install sqlite-vec@^0.1.6           # sqlite 向量扩展
npm install @huggingface/transformers@^3.0.0  # Embedding 模型推理 (Transformers.js v3, 含 ONNX Runtime)
npm install markdown-it@^14.1.0          # Markdown 解析
npm install @shikijs/markdown-it@^1.0.0  # Shiki + markdown-it 集成
npm install shiki@^1.0.0                 # 代码语法高亮

# 开发依赖（已有）
# @electron/rebuild@^4.2.0  — 已安装，用于编译 native 模块
```

**注意**：`sqlite-vec` 安装后需要执行 `npx @electron/rebuild` 重新编译 native 模块，确保与 Electron 33 的 ABI 兼容。需在 `electron-builder.yml` 中配置 `asarUnpack`。

---

### 7. 任务列表

#### T01: 项目基础设施 — 迁移 + sqlite-vec + 加密 + 依赖配置

**目标**：搭建所有后续功能依赖的基础设施层，包括数据库迁移、native 扩展加载、加密服务、模型下载器。

**涉及文件** (16 个)：
```
[修改] package.json                           — 添加新依赖
[修改] vite.config.ts                         — external 新增 native 模块
[修改] electron/database/index.ts             — 加载 sqlite-vec 扩展
[新增] electron/database/migrations/003_vector_search.sql
[新增] electron/database/migrations/005_chat_search.sql
[新增] electron/database/migrations/006_multimodal.sql
[新增] electron/services/encryption.service.ts — safeStorage 封装
[修改] electron/services/model.service.ts      — 集成加密 + getDecryptedApiKey
[新增] electron/utils/model-downloader.ts      — Embedding 模型下载
[修改] electron/ipc/model.ipc.ts               — 新增 model:get-api-key 通道
[修改] electron/ipc/index.ts                   — 注册 app.ipc
[新增] electron/ipc/app.ipc.ts                 — app:export/import/check-onboarding
[修改] electron/main.ts                        — safeStorage 初始化 + 迁移调用
[修改] electron/preload.ts                     — 暴露新通道
[修改] src/types/api.ts                        — IPCChannelMap 增量
[修改] src/api/modules/model.api.ts            — getApiKey 方法
[修改] src/stores/useModelStore.ts             — 移除 localStorage 明文存储
```

**依赖**：无  
**优先级**：P0  
**复杂度**：高

---

#### T02: 向量检索 + Embedding 服务 + 知识库联动 + 对话搜索

**目标**：实现 Embedding Worker、向量检索服务、知识库文档分块+嵌入、对话 FTS5 搜索，以及 agent.service.ts 修复。

**涉及文件** (13 个)：
```
[新增] electron/workers/embedding.worker.ts         — Worker 线程加载 Transformers.js
[新增] electron/services/embedding.service.ts        — Worker 生命周期管理 + embed/embedBatch
[新增] electron/services/vector-search.service.ts    — 混合检索（向量 0.7 + 关键词 0.3）
[新增] electron/services/chat-search.service.ts      — FTS5 全文搜索
[修改] electron/services/knowledge.service.ts        — 文档上传分块+嵌入 + 删除级联 + vectorSearch
[修改] electron/services/agent.service.ts            — 修复 allowedFields (补 knowledge_base_ids, tools)
[修改] electron/services/chat.service.ts             — 新增 searchMessages + saveMessage 支持 attachments
[修改] electron/ipc/knowledge.ipc.ts                 — 新增 knowledge:embed-document, knowledge:vector-search
[修改] electron/ipc/chat.ipc.ts                      — 新增 chat:search-messages
[修改] src/types/knowledge.ts                        — DocumentChunk, VectorSearchResult, HybridSearchRequest
[修改] src/types/chat.ts                             — ChatAttachment, MessageReference, ChatSearchResult
[修改] src/api/modules/knowledge.api.ts             — vectorSearch, embedDocument 方法
[修改] src/api/modules/chat.api.ts                   — searchMessages 方法
```

**依赖**：T01  
**优先级**：P0  
**复杂度**：高

---

#### T03: AI 服务 + ChatPage 重构 + 多模态输入

**目标**：将 ChatPage.vue 的流式逻辑抽取到 `useChatStream` composable 和 `ai-service.ts`；实现多模态图片输入；ChatPage 降至 < 250 行。

**涉及文件** (10 个)：
```
[新增] src/services/ai-service.ts                    — LLM 流式请求封装（fetch SSE + apiKey IPC）
[新增] src/composables/useChatStream.ts              — 统一 streamGenerate/stop/regenerate 入口
[修改] src/views/chat/ChatPage.vue                    — 重构为 <250 行，使用 useChatStream
[修改] src/components/business/chat/ChatInput.vue     — 截图粘贴/拖拽上传/文件选择 + 图片预览
[修改] src/components/business/chat/ChatMessage.vue   — 展示 references 引用来源 + attachments 图片
[修改] src/components/business/chat/ChatSessionList.vue — 顶部搜索输入框 + 搜索结果展示
[修改] src/stores/useChatStore.ts                     — 集成 useChatStream
[修改] src/stores/useKnowledgeStore.ts               — 新增 vectorSearch action
[修改] src/stores/useModelStore.ts                   — apiKey 内存缓存（配合 T01 的 getApiKey）
[修改] src/types/model.ts                            — supportsVision 字段
```

**依赖**：T01, T02  
**优先级**：P0 (核心) / P1 (重构)  
**复杂度**：高

---

#### T04: Onboarding 引导 + 代码块增强 + 数据备份 + 全局集成

**目标**：实现首次使用引导向导、AppMarkdown 升级（markdown-it + shiki）、数据导出/恢复功能，以及路由和 preload 的最终集成。

**涉及文件** (14 个)：
```
# Onboarding
[新增] src/composables/useOnboarding.ts               — 检测首次启动 + 引导状态管理
[新增] src/components/business/onboarding/OnboardingWizard.vue
[新增] src/components/business/onboarding/OnboardingStepModel.vue
[新增] src/components/business/onboarding/OnboardingStepAgent.vue
[新增] src/components/business/onboarding/OnboardingStepChat.vue
[新增] src/views/onboarding/OnboardingPage.vue

# 代码块增强
[修改] src/components/common/AppMarkdown.vue           — markdown-it + shiki + 代码块折叠/复制

# 数据备份
[新增] electron/services/backup.service.ts             — WAL checkpoint + 文件复制
[新增] src/api/modules/app.api.ts                      — exportData/importData IPC 封装

# 路由与集成
[修改] src/router/routes.ts                            — 新增 /onboarding 路由
[修改] src/router/index.ts                             — onboarding 路由守卫
[修改] electron/preload.ts                             — 最终通道暴露验证
[修改] electron/ipc/index.ts                           — 最终 IPC 注册验证
```

**依赖**：T01, T03  
**优先级**：P1  
**复杂度**：中

---

### 8. 共享知识（跨文件约定）

#### 8.1 命名约定

```
# IPC 通道命名
<domain>:<action>          — 如 knowledge:vector-search, model:get-api-key
# 迁移文件命名
NNN_description.sql        — 如 003_vector_search.sql
# Worker 消息协议
{ type: 'init' | 'embed' | 'embedBatch', id: string, payload: any }
{ type: 'result' | 'error', id: string, payload: any }
```

#### 8.2 类型约定

```typescript
// 所有 IPC 返回统一不包裹 ApiResponse（现有项目直接返回 data，保持一致）
// 所有日期存储为 ISO 8601 UTC（SQLite datetime('now')）
// JSON 字段（attachments, metadata, tags）存储为 TEXT，读取时 JSON.parse
// ID 使用 crypto.randomUUID()
// 向量维度固定 384（all-MiniLM-L6-v2）
// 分块参数：chunkSize=512, overlap=64（字符数）
// 混合检索权重：vectorWeight=0.7, keywordWeight=0.3
// RAG 参数：topK=5, 上下文注入不超过 maxTokens 的 30%
```

#### 8.3 接口约定

```typescript
// Embedding Worker 消息协议
interface WorkerRequest {
  type: 'init' | 'embed' | 'embedBatch'
  id: string                    // 请求 ID，用于匹配响应
  text?: string                 // embed 时
  texts?: string[]              // embedBatch 时
}
interface WorkerResponse {
  type: 'ready' | 'result' | 'error'
  id: string
  vector?: number[]             // embed 结果
  vectors?: number[][]          // embedBatch 结果
  error?: string
}

// AI 流式回调
interface StreamChunk {
  type: 'content' | 'thinking' | 'error' | 'done'
  text: string
}

// Vision API content 格式（OpenAI 兼容）
type ContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } }  // url = data:image/png;base64,...

// API Key 加密标记
// 加密后的字符串不以 "sk-" 或明文格式开头
// safeStorage 加密后的字符串包含不可打印字符，可用此特征检测
```

#### 8.4 sqlite-vec 集成约定

```typescript
// 数据库初始化时加载扩展
import { getLoadablePath } from 'sqlite-vec'
db.loadExtension(getLoadablePath())

// vec0 虚拟表查询语法
// KNN 搜索：
//   SELECT chunk_id, distance
//   FROM document_embeddings
//   WHERE embedding MATCH ?     -- 参数：Float32Array 序列化的 Blob
//     AND k = ?
//     AND knowledge_base_id = ?  -- 可选过滤
//   ORDER BY distance

// 插入向量：
//   INSERT INTO document_embeddings (embedding, chunk_id, knowledge_base_id)
//   VALUES (?, ?, ?)              -- embedding 参数为 Blob (Float32Array)

// 向量序列化：new Blob([new Float32Array(vector).buffer])
```

#### 8.5 Electron 打包约定

```yaml
# electron-builder.yml 新增配置
asarUnpack:
  - node_modules/better-sqlite3   # 已有
  - node_modules/sqlite-vec       # 新增
  - node_modules/@xenova/transformers  # 或 @huggingface/transformers
extraResources:
  - from: node_modules/sqlite-vec/
    to: sqlite-vec/
    filter: ["**/*.dylib", "**/*.so", "**/*.dll"]
```

---

### 9. 任务依赖图

```mermaid
graph TD
    T01["T01: 基础设施<br/>迁移+sqlite-vec+加密+依赖<br/>(16 files)"]
    T02["T02: 向量检索+Embedding<br/>+知识库联动+搜索<br/>(13 files)"]
    T03["T03: AI服务+ChatPage重构<br/>+多模态输入<br/>(10 files)"]
    T04["T04: Onboarding+代码块<br/>+数据备份+集成<br/>(14 files)"]

    T01 --> T02
    T01 --> T03
    T02 --> T03
    T01 --> T04
    T03 --> T04

    style T01 fill:#ff6b6b,color:#fff
    style T02 fill:#4ecdc4,color:#fff
    style T03 fill:#45b7d1,color:#fff
    style T04 fill:#96ceb4,color:#fff
```

**关键路径**：T01 → T02 → T03 → T04  
**可并行**：T02 与 T01 完成后可并行启动 T03 的前期工作（ai-service.ts 不依赖 T02）

**推荐开发顺序**（与 PM 建议一致）：
```
T01 (含 P0-03 加密)
  → T02 (P0-01 向量 + P0-02 联动 + P1-02 搜索)
    → T03 (P1-01 重构 + P0-04 多模态)
      → T04 (P1-03 引导 + P1-04 代码块 + P1-05 备份)
```
