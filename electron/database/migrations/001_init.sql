CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    username      TEXT NOT NULL DEFAULT '',
    avatar        TEXT DEFAULT '',
    email         TEXT DEFAULT '',
    role          TEXT NOT NULL DEFAULT 'user',
    preferences   TEXT DEFAULT '{}',
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS knowledge_bases (
    id             TEXT PRIMARY KEY,
    name           TEXT NOT NULL,
    description    TEXT DEFAULT '',
    icon           TEXT DEFAULT '',
    document_count INTEGER DEFAULT 0,
    created_at     TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS knowledge_documents (
    id                TEXT PRIMARY KEY,
    knowledge_base_id TEXT NOT NULL,
    title             TEXT NOT NULL,
    content           TEXT DEFAULT '',
    file_path         TEXT DEFAULT '',
    file_type         TEXT DEFAULT '',
    file_size         INTEGER DEFAULT 0,
    chunk_count       INTEGER DEFAULT 0,
    status            TEXT NOT NULL DEFAULT 'pending',
    tags              TEXT DEFAULT '[]',
    metadata          TEXT DEFAULT '{}',
    created_at        TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at        TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (knowledge_base_id) REFERENCES knowledge_bases(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_docs_base ON knowledge_documents(knowledge_base_id);
CREATE INDEX IF NOT EXISTS idx_docs_status ON knowledge_documents(status);

CREATE TABLE IF NOT EXISTS agents (
    id                 TEXT PRIMARY KEY,
    name               TEXT NOT NULL,
    description        TEXT DEFAULT '',
    avatar             TEXT DEFAULT '',
    model              TEXT NOT NULL DEFAULT 'gpt-4',
    system_prompt      TEXT DEFAULT '',
    temperature        REAL NOT NULL DEFAULT 0.7,
    max_tokens         INTEGER DEFAULT 4096,
    knowledge_base_ids TEXT DEFAULT '[]',
    tools              TEXT DEFAULT '[]',
    is_active          INTEGER NOT NULL DEFAULT 1,
    config             TEXT DEFAULT '{}',
    created_at         TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at         TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS chat_sessions (
    id            TEXT PRIMARY KEY,
    title         TEXT NOT NULL DEFAULT '新对话',
    agent_id      TEXT DEFAULT NULL,
    message_count INTEGER DEFAULT 0,
    is_pinned     INTEGER NOT NULL DEFAULT 0,
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_updated ON chat_sessions(updated_at DESC);

CREATE TABLE IF NOT EXISTS chat_messages (
    id          TEXT PRIMARY KEY,
    session_id  TEXT NOT NULL,
    role        TEXT NOT NULL,
    content     TEXT NOT NULL,
    tokens_used INTEGER DEFAULT 0,
    metadata    TEXT DEFAULT '{}',
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_messages_session ON chat_messages(session_id, created_at);

CREATE TABLE IF NOT EXISTS settings (
    key        TEXT PRIMARY KEY,
    value      TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
