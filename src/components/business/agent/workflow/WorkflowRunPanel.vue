<script setup lang="ts">
/**
 * WorkflowRunPanel — 工作流运行时面板（右下角浮窗）。
 *
 * 展示：
 * - 运行状态（运行中/已完成）
 * - 实时日志流（按时间顺序）
 * - 节点执行状态概览
 * - 最终输出文本
 */
import { computed, ref, nextTick, watch } from 'vue'
import type { RunnerLog } from '@/composables/useWorkflowRunner'
import type { WorkflowRunStatus, WorkflowNodeRunState } from '@/types/workflow'

const props = defineProps<{
  running: boolean
  logs: RunnerLog[]
  outputText: string
  nodeStates: Map<string, WorkflowNodeRunState>
}>()

defineEmits<{
  close: []
}>()

const logContainer = ref<HTMLElement | null>(null)

/** 自动滚动到底部 */
watch(() => props.logs.length, async () => {
  await nextTick()
  if (logContainer.value) {
    logContainer.value.scrollTop = logContainer.value.scrollHeight
  }
})

/** 按节点 ID 分组的最新状态（用于展示节点列表） */
const nodeList = computed(() => {
  const list: Array<{ id: string; status: WorkflowRunStatus; output?: string }> = []
  for (const [id, state] of props.nodeStates) {
    list.push({ id, ...state })
  }
  return list
})

/** 状态标签颜色映射 */
function statusType(status: WorkflowRunStatus): '' | 'success' | 'warning' | 'danger' | 'info' {
  switch (status) {
    case 'running': return 'primary'
    case 'success': return 'success'
    case 'error':   return 'danger'
    case 'skipped': return 'info'
    default:        return 'info'
  }
}

/** 状态中文 */
function statusLabel(status: WorkflowRunStatus): string {
  const map: Record<WorkflowRunStatus, string> = {
    idle: '等待', running: '执行中', success: '完成', error: '失败', skipped: '跳过',
  }
  return map[status] || status
}
</script>

<template>
  <div class="wf-run-panel">
    <!-- 面板头部 -->
    <div class="wf-run-panel__header">
      <div class="wf-run-panel__title">
        <span v-if="running" class="pulse-dot">●</span>
        {{ running ? '工作流运行中...' : '运行结果' }}
      </div>
      <button class="wf-run-panel__close" @click="$emit('close')">✕</button>
    </div>

    <div class="wf-run-panel__body">
      <!-- ═══ 日志区域 ═══ -->
      <section class="wf-run-panel__section">
        <div class="wf-run-panel__section-title">📋 运行日志</div>
        <div ref="logContainer" class="wf-run-panel__logs">
          <template v-if="logs.length === 0">
            <div class="wf-run-panel__empty">暂无日志，点击「运行」开始</div>
          </template>
          <div
            v-for="(log, i) in logs"
            :key="i"
            class="wf-run-panel__log-row"
            :class="[`wf-run-panel__log--${log.type}`]"
          >
            <span class="wf-run-panel__log-time">
              {{ new Date(log.timestamp).toLocaleTimeString() }}
            </span>
            <span v-if="log.nodeId !== '__system__'" class="wf-run-panel__log-node">
              [{{ log.nodeName }}]
            </span>
            <span class="wf-run-panel__log-text">{{ log.text }}</span>
          </div>
        </div>
      </section>

      <!-- ═══ 节点状态概览 ═══ -->
      <section v-if="nodeList.length > 0" class="wf-run-panel__section">
        <div class="wf-run-panel__section-title">⚡ 节点状态</div>
        <div class="wf-run-panel__nodes">
          <div
            v-for="n in nodeList"
            :key="n.id"
            class="wf-run-panel__node-item"
          >
            <el-tag size="small" :type="statusType(n.status)" effect="light">
              {{ statusLabel(n.status) }}
            </el-tag>
            <span class="wf-run-panel__node-id">{{ n.id.replace('node_', '') }}</span>
            <span v-if="n.output" class="wf-run-panel__node-output">
              ({{ n.output.length }} 字符)
            </span>
          </div>
        </div>
      </section>

      <!-- ═══ 输出文本 ═══ -->
      <section v-if="outputText" class="wf-run-panel__section">
        <div class="wf-run-panel__section-title">📤 最终输出</div>
        <pre class="wf-run-panel__output">{{ outputText }}</pre>
      </section>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.wf-run-panel {
  position: fixed;
  bottom: 20px;
  right: 20px;
  width: 440px;
  max-height: 520px;
  background: #fff;
  border: 1px solid var(--color-border, #e5e7eb);
  border-radius: $radius-lg;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.15);
  display: flex;
  flex-direction: column;
  z-index: 999;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 16px;
    border-bottom: 1px solid var(--color-border, #eee);
    flex-shrink: 0;
  }

  &__title {
    font-size: 13px;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  &__close {
    border: none;
    background: none;
    font-size: 16px;
    cursor: pointer;
    color: var(--color-text-tertiary);
    padding: 2px 6px;
    line-height: 1;

    &:hover { color: var(--color-text-primary); }
  }

  &__body {
    flex: 1;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px;
  }

  &__section-title {
    font-size: 11.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--color-text-tertiary);
    margin-bottom: 6px;
  }

  // 日志区
  &__logs {
    max-height: 220px;
    overflow-y: auto;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 11.5px;
    line-height: 1.7;
    background: #fafbfc;
    border: 1px solid #eee;
    border-radius: $radius-sm;
    padding: 8px 10px;
  }

  &__empty {
    color: #bbb;
    text-align: center;
    padding: 24px 0;
  }

  &__log-row {
    white-space: pre-wrap;
    word-break: break-all;

    &--info    { color: #607d8b; }
    &--content { color: #333; }
    &--error   { color: #ef4444; }
    &--done    { color: #10b981; font-weight: 600; }
  }

  &__log-time {
    color: #c0c0c0;
    margin-right: 6px;
  }

  &__log-node {
    color: #8b5cf6;
    font-weight: 500;
    margin-right: 4px;
  }

  // 节点状态
  &__nodes {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  &__node-item {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 11.5px;
  }

  &__node-id {
    color: var(--color-text-secondary);
    font-family: monospace;
  }

  &__node-output {
    color: var(--color-text-tertiary);
  }

  // 输出
  &__output {
    font-family: inherit;
    font-size: 12px;
    line-height: 1.65;
    white-space: pre-wrap;
    word-break: break-word;
    max-height: 160px;
    overflow-y: auto;
    padding: 10px 12px;
    background: #f8fafc;
    border: 1px solid #eee;
    border-radius: $radius-sm;
    margin: 0;
  }
}

.pulse-dot {
  color: #3b82f6;
  animation: pulse-dot 1s infinite;
}

@keyframes pulse-dot {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.25; }
}
</style>
