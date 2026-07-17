-- 工作流表：存储智能体编排流程图（多 Agent 工作流）
CREATE TABLE IF NOT EXISTS workflows (
  id         TEXT PRIMARY KEY,
  agent_id   TEXT NOT NULL,
  name       TEXT NOT NULL DEFAULT '未命名工作流',
  graph      TEXT NOT NULL DEFAULT '{"nodes":[],"edges":[]}',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_workflows_agent ON workflows(agent_id);
