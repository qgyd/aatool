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
-- 384 维对应 all-MiniLM-L6-v2 模型
CREATE VIRTUAL TABLE IF NOT EXISTS document_embeddings USING vec0(
    embedding        float[384],
    chunk_id          TEXT,
    knowledge_base_id TEXT
);
