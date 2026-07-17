<script setup lang="ts">
/**
 * WorkflowNode — 工作流自定义节点（Vue Flow 节点模板）。
 *
 * 每种节点类型有不同的颜色/图标，统一展示：
 * - 标题栏（类型图标 + 名称）
 * - 副标题（description / 关联信息）
 * - 运行状态指示器（运行中/成功/失败）
 *
 * Props 来自 Vue Flow 的 NodeProps 泛型。
 */
import { computed, inject } from 'vue'
import type { NodeProps } from '@vue-flow/core'
import { Handle, Position } from '@vue-flow/core'
import type { WorkflowNodeData, WorkflowRunStatus } from '@/types/workflow'

const props = defineProps<NodeProps & { data: WorkflowNodeData & { runStatus?: WorkflowRunStatus } }>()

/** 各类型的视觉配置 */
const TYPE_CONFIG: Record<string, { color: string; bg: string; icon: string }> = {
  input:        { color: '#6366f1', bg: '#eef2ff', icon: '\u25B6' },
  agent:        { color: '#8b5cf6', bg: '#f5f3ff', icon: '\u25C6' },
  knowledge:    { color: '#0ea5e9', bg: '#f0f9ff', icon: '\u25C8' },
  tool:         { color: '#f59e0b', bg: '#fffbeb', icon: '\u2699' },
  condition:    { color: '#f97316', bg: '#fff7ed', icon: '\u25C7' },
  output:       { color: '#10b981', bg: '#ecfdf5', icon: '\u25A0' },
  http_request: { color: '#06b6d4', bg: '#ecfeff', icon: '\u21C4' },
  loop:         { color: '#f59e0b', bg: '#fffbeb', icon: '\u27F3' },
  code:         { color: '#10b981', bg: '#ecfdf5', icon: '{ }' },
  parallel:     { color: '#8b5cf6', bg: '#f5f3ff', icon: '\u21C9' },
  webhook:      { color: '#3b82f6', bg: '#eff6ff', icon: '\u2693' },
}

/** 类型英文 → 中文名称映射 */
const TYPE_CN_NAME: Record<string, string> = {
  input:        '开始/输入',
  agent:        '智能体',
  knowledge:    '知识库检索',
  tool:         '工具调用',
  condition:    '条件分支',
  output:       '结束/输出',
  http_request: 'HTTP 请求',
  loop:         '循环遍历',
  code:         '代码执行',
  parallel:     '并行分支',
  webhook:      'Webhook',
}

/** 领域类型（从 data.kind 读取，避免与 Vue Flow 的渲染 type 混淆） */
const kind = computed(() => (props.data?.kind as string) || props.type || 'agent')
const cfg = computed(() => TYPE_CONFIG[kind.value] || TYPE_CONFIG.agent)

/** 来自画布的编辑 / 删除回调（provide 注入） */
const actions = inject<{ edit: (id: string) => void; remove: (id: string) => void }>(
  'wfNodeActions',
  { edit: () => {}, remove: () => {} },
)

/** 来自画布的查看输出值回调 */
const viewOutput = inject<(nodeId: string) => void>('wfViewOutput', () => {})

const statusColor: Record<WorkflowRunStatus, string> = {
  idle: 'transparent',
  running: '#3b82f6',
  success: '#10b981',
  error: '#ef4444',
  skipped: '#9ca3af',
}
</script>

<template>
  <div
    class="wf-node"
    :class="{
      'wf-node--running': data.runStatus === 'running',
      'wf-node--success': data.runStatus === 'success',
      'wf-node--error': data.runStatus === 'error',
      'wf-node--skipped': data.runStatus === 'skipped',
    }"
    :style="{
      borderColor: cfg.color,
      backgroundColor: 'var(--wf-node-bg, #fff)',
      ...(data.runStatus === 'running' ? { boxShadow: `0 0 0 2px #7C3AED40, 0 8px 24px #7C3AED20` } : {}),
    }"
  >
    <!-- ═══ 状态角标 ═══ -->
    <span v-if="data.runStatus === 'success'" class="wf-node__badge wf-node__badge--success" title="执行成功">&#10003;</span>
    <span v-else-if="data.runStatus === 'error'" class="wf-node__badge wf-node__badge--error" title="执行失败">&#10007;</span>
    <span v-else-if="data.runStatus === 'skipped'" class="wf-node__badge wf-node__badge--skipped" title="已跳过">&#8680;</span>

    <!-- 错误摘要（error 状态时在节点描述下方显示） -->
    <div v-if="data.runStatus === 'error' && data.errorMessage" class="wf-node__error-summary">
      {{ (data.errorMessage as string).length > 60 ? (data.errorMessage as string).slice(0, 60) + '...' : data.errorMessage }}
    </div>

    <!-- ═══ 上方 Handle（入口连接点） ═══ -->
    <Handle
      v-if="kind !== 'input'"
      type="target"
      :position="Position.Top"
      :id="'t-' + id"
      class="wf-handle wf-handle--target"
    />

    <!-- 节点头部 -->
    <div class="wf-node__header" :style="{ borderTopColor: cfg.color }">
      <!-- 左侧色条 -->
      <span class="wf-node__color-stripe" :style="{ background: cfg.color }"></span>
      <span class="wf-node__icon" :class="{ 'wf-node__icon--spin': data.runStatus === 'running' }">{{ cfg.icon }}</span>
      <el-tooltip
        v-if="data.description"
        :content="data.description"
        placement="top"
        :show-after="500"
      >
        <span class="wf-node__label">{{ data.displayName || data.label || TYPE_CN_NAME[kind] || kind }}</span>
      </el-tooltip>
      <span v-else class="wf-node__label">{{ data.displayName || data.label || TYPE_CN_NAME[kind] || kind }}</span>
      <!-- 运行状态指示点（running / idle 时显示，success/error 由 badge 代替） -->
      <span
        v-if="data.runStatus && (data.runStatus === 'running' || data.runStatus === 'idle')"
        class="wf-node__status-dot"
        :style="{ background: statusColor[data.runStatus] }"
      />
      <!-- 卡片操作：编辑 / 删除 / 查看数据 -->
      <div class="wf-node__actions">
        <button
          v-if="data.runStatus === 'success' || data.runStatus === 'error'"
          class="wf-node__action nodrag nopan"
          type="button"
          title="查看输出数据"
          @click.stop="viewOutput(id)"
        >&#9432;</button>
        <button
          class="wf-node__action nodrag nopan"
          type="button"
          title="编辑节点信息"
          @click.stop="actions.edit(id)"
        >&#9998;</button>
        <button
          class="wf-node__action wf-node__action--danger nodrag nopan"
          type="button"
          title="删除节点"
          @click.stop="actions.remove(id)"
        >&#10005;</button>
      </div>
    </div>

    <!-- 节点内容 -->
    <div class="wf-node__body">
      <!-- agent: 显示关联的智能体信息 -->
      <template v-if="kind === 'agent'">
        <span v-if="data.description" class="wf-node__desc">{{ data.description }}</span>
        <span v-else class="wf-node__hint">点击配置关联智能体</span>
      </template>

      <!-- knowledge: 显示知识库数量 -->
      <template v-else-if="kind === 'knowledge'">
        <span v-if="data.knowledgeBaseIds?.length" class="wf-node__desc">
          {{ data.knowledgeBaseIds.length }} 个知识库 · TopK={{ data.topK ?? 5 }}
        </span>
        <span v-else class="wf-node__hint">点击选择知识库</span>
      </template>

      <!-- condition: 显示表达式 -->
      <template v-else-if="kind === 'condition'">
        <span v-if="data.expression" class="wf-node__desc mono">{{ data.expression }}</span>
        <span v-else class="wf-node__hint">设置判断条件</span>
      </template>

      <!-- input: 显示变量名 -->
      <template v-else-if="kind === 'input'">
        <span v-if="data.variableName" class="wf-node__desc">变量: {{ data.variableName }}</span>
        <span v-else class="wf-node__hint">输入参数</span>
      </template>

      <!-- output -->
      <template v-else-if="kind === 'output'">
        <span class="wf-node__desc">输出结果</span>
      </template>

      <!-- tool -->
      <template v-else-if="kind === 'tool'">
        <span v-if="data.description" class="wf-node__desc">{{ data.description }}</span>
        <span v-else class="wf-node__hint">工具调用 (预留)</span>
      </template>

      <!-- http_request -->
      <template v-else-if="kind === 'http_request'">
        <span v-if="data.url" class="wf-node__desc mono">{{ data.method || 'GET' }} {{ data.url }}</span>
        <span v-else class="wf-node__hint">配置 HTTP 请求</span>
      </template>

      <!-- loop: 循环遍历 -->
      <template v-else-if="kind === 'loop'">
        <span v-if="data.loopConfig?.type" class="wf-node__desc">
          {{ { array: '遍历数组', condition: '条件循环', count: '计数循环' }[data.loopConfig.type] }}
          <template v-if="data.loopConfig.type === 'count'">
            {{ data.loopConfig.startValue ?? 1 }}→{{ data.loopConfig.endValue ?? 10 }}
          </template>
        </span>
        <span v-else class="wf-node__hint">配置循环参数</span>
      </template>

      <!-- code: 代码执行 -->
      <template v-else-if="kind === 'code'">
        <span v-if="data.codeConfig?.language" class="wf-node__desc mono">
          {{ data.codeConfig.language === 'javascript' ? 'JS' : 'Python' }}
          {{ data.codeConfig.code ? ': ' + data.codeConfig.code.slice(0, 50) + (data.codeConfig.code.length > 50 ? '...' : '') : '' }}
        </span>
        <span v-else class="wf-node__hint">编写执行代码</span>
      </template>

      <!-- parallel: 并行分支 -->
      <template v-else-if="kind === 'parallel'">
        <span v-if="data.parallelConfig?.branches?.length" class="wf-node__desc">
          {{ data.parallelConfig.branches.length }} 个分支 ·
          {{ { all: '全部完成', any: '任一完成', first_n: `前${data.parallelConfig.firstN ?? 1}个完成` }[data.parallelConfig.waitStrategy] }}
        </span>
        <span v-else class="wf-node__hint">配置并行分支</span>
      </template>

      <!-- webhook: Webhook 触发 -->
      <template v-else-if="kind === 'webhook'">
        <span v-if="data.webhookConfig?.method" class="wf-node__desc mono">
          {{ data.webhookConfig.method }} · {{ data.webhookConfig.url ? '自定义 URL' : '自动生成 URL' }}
        </span>
        <span v-else class="wf-node__hint">配置 Webhook 触发</span>
      </template>
    </div>

    <!-- ═══ 下方 Handle（出口连接点） ═══ -->
    <Handle
      v-if="kind !== 'output'"
      type="source"
      :position="Position.Bottom"
      :id="'s-' + id"
      class="wf-handle wf-handle--source"
    />
  </div>
</template>

<style lang="scss">
/* ─────────────────────────────────────
 * ⚠️ Handle 样式不能用 scoped！
 * Vue Flow 的 Handle 是通过 Portal 渲染到外层的，
 * scoped 的 data-v 属性不会打到它上面。
 * ───────────────────────────────────── */
.wf-handle {
  width: 13px !important;
  height: 13px !important;
  border-radius: 50% !important;
  border: 2px solid #fff !important;
  background: var(--handle-color, #94a3b8) !important;
  box-shadow:
    0 0 0 2px currentColor,
    0 2px 6px rgba(0,0,0,0.18) !important;
  cursor: crosshair !important;
  transition: width 0.12s ease, height 0.12s ease, box-shadow 0.12s ease !important;

  &:hover {
    width: 20px !important;
    height: 20px !important;
    box-shadow:
      0 0 0 4px currentColor,
      0 4px 12px rgba(0,0,0,0.3) !important;
  }

  // 入口 / 出口 共用配色（颜色由父节点 --handle-color 提供）
  &--target { background: var(--handle-color, #94a3b8) !important; }
  &--source { background: var(--handle-color, #94a3b8) !important; }
}
</style>

<style lang="scss" scoped>
.wf-node {
  position: relative;
  min-width: 180px;
  max-width: 240px;
  border: 2px solid var(--wf-node-border, #e2e8f0);
  border-radius: 10px;
  font-size: 13px;
  cursor: grab;
  overflow: visible;
  background: var(--wf-node-bg, #ffffff);
  box-shadow: var(--wf-node-shadow);
  transition: box-shadow 0.2s ease;

  /* 通过 CSS 变量把节点颜色传给 Handle */
  --handle-color: v-bind('cfg.color');

  &:hover {
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  }

  &:active {
    cursor: grabbing;
  }

  /* Vue Flow 选中态 */
  &.selected {
    box-shadow: 0 0 0 2px var(--el-color-primary, #6366f1) !important;
  }

  &__color-stripe {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 4px;
    border-radius: 8px 0 0 8px;
  }

  &__header {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 9px 56px 9px 16px;
    border-top: 3.5px solid transparent;
    border-bottom: 1px solid rgba(0, 0, 0, 0.05);
  }

  &__icon {
    font-size: 15px;
    line-height: 1;
    flex-shrink: 0;
  }

  &__label {
    flex: 1;
    font-weight: 600;
    font-size: 12.5px;
    color: var(--wf-text-primary, #1e293b);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;

    &[style*="running"] {
      animation: pulse 1s infinite;
    }
  }

  // 卡片右上角的编辑 / 删除按钮 — 始终可见
  &__actions {
    position: absolute;
    top: 6px;
    right: 6px;
    display: flex;
    gap: 4px;
    opacity: 1;
    transition: opacity 0.14s ease;
  }

  &__action {
    width: 22px;
    height: 22px;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px solid var(--wf-node-border, rgba(15, 23, 42, 0.1));
    border-radius: 6px;
    background: var(--wf-node-bg, #fff);
    color: var(--wf-text-secondary, #64748b);
    cursor: pointer;
    font-size: 11px;
    line-height: 1;
    padding: 0;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
    transition: all 0.12s ease;

    &:hover {
      background: var(--color-primary, #6366f1);
      border-color: var(--color-primary, #6366f1);
      color: #fff;
    }

    &--danger:hover {
      background: #ef4444;
      border-color: #ef4444;
    }
  }

  &__body {
    padding: 8px 12px 11px;
  }

  &__desc {
    display: block;
    color: var(--wf-text-secondary, #555);
    font-size: 11.5px;
    line-height: 1.55;
    word-break: break-all;
  }

  &__hint {
    display: block;
    color: var(--wf-text-secondary, #aaa);
    font-size: 11.5px;
    font-style: italic;
  }
}

@keyframes pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.35; transform: scale(0.85); }
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  background: rgba(0, 0, 0, 0.04);
  padding: 2px 6px;
  border-radius: 4px;
}

// ══ 执行状态视觉效果 ══

// running — 紫色边框 + 脉冲动画
.wf-node--running {
  border-color: #7C3AED !important;
  animation: node-pulse 1.5s ease-in-out infinite;
}

// success — 绿色边框 + 淡绿背景
.wf-node--success {
  border-color: #10B981 !important;
  background: rgba(16, 185, 129, 0.08) !important;
}

// error — 红色边框 + 淡红背景
.wf-node--error {
  border-color: #EF4444 !important;
  background: rgba(239, 68, 68, 0.08) !important;
}

// skipped — 整体变灰
.wf-node--skipped {
  opacity: 0.5;
  filter: grayscale(0.6);
}

// 错误摘要文字
.wf-node__error-summary {
  position: absolute;
  bottom: -22px;
  left: 4px;
  right: 4px;
  padding: 3px 8px;
  background: #FEF2F2;
  border: 1px solid #FECACA;
  border-radius: 4px;
  font-size: 10.5px;
  color: #DC2626;
  line-height: 1.35;
  word-break: break-all;
  z-index: 3;
  box-shadow: 0 1px 3px rgba(239, 68, 68, 0.12);
  white-space: normal;
}

// 状态角标
.wf-node__badge {
  position: absolute;
  top: -8px;
  right: -8px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
  color: #fff;
  z-index: 5;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.18);

  &--success {
    background: #10B981;
  }

  &--error {
    background: #EF4444;
  }

  &--skipped {
    background: #6B7280;
  }
}

// 图标旋转动画（running 状态）
.wf-node__icon--spin {
  animation: icon-spin 1s linear infinite;
}

@keyframes node-pulse {
  0%, 100% {
    box-shadow: 0 0 0 2px rgba(124, 58, 237, 0.25), 0 4px 16px rgba(124, 58, 237, 0.08);
  }
  50% {
    box-shadow: 0 0 0 4px rgba(124, 58, 237, 0.45), 0 8px 28px rgba(124, 58, 237, 0.18);
  }
}

@keyframes icon-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
</style>
