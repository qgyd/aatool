<script setup lang="ts">
/**
 * WorkflowExecutionPanel — 执行日志侧面板。
 *
 * 从画布右侧滑入，展示每个节点的实时执行状态：
 * - 左侧状态图标（⏳/✅/❌/⏭）
 * - 中间节点名 + 耗时
 * - 右侧"查看详情"（error 节点）
 * - 日志自动滚动到底部
 */
import { ref, watch, nextTick } from 'vue'
import type { NodeExecutionStatus } from '@/types/workflow'

const props = defineProps<{
  visible: boolean
  nodeStates: Record<string, NodeExecutionStatus>
  nodeErrors: Record<string, string>
  logs: Array<{ nodeId: string; nodeName: string; type: string; text: string; timestamp: number }>
  running: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', v: boolean): void
  (e: 'focus-node', nodeId: string): void
}>()

// ──── 每个节点的执行耗时追踪 ────
const nodeTimings = ref<Record<string, { start: number; end?: number }>>({})

// 日志出现时更新计时
watch(
  () => props.logs.length,
  () => {
    if (!props.logs || !Array.isArray(props.logs)) return
    for (const log of props.logs) {
      if (log.nodeId === '__system__') continue
      if (!nodeTimings.value[log.nodeId]) {
        nodeTimings.value[log.nodeId] = { start: log.timestamp }
      }
      if (log.type === 'done' || log.type === 'error') {
        nodeTimings.value[log.nodeId] = {
          ...nodeTimings.value[log.nodeId],
          end: log.timestamp,
        }
      }
    }
    // 自动滚动
    nextTick(() => scrollToBottom())
  },
)

// 运行开始时重置计时
watch(
  () => props.running,
  (val) => {
    if (val) nodeTimings.value = {}
  },
)

const listRef = ref<HTMLElement>()

function scrollToBottom() {
  if (listRef.value) {
    listRef.value.scrollTop = listRef.value.scrollHeight
  }
}

/** 计算节点耗时（秒） */
function duration(nodeId: string): string {
  const t = nodeTimings.value[nodeId]
  if (!t) return ''
  const end = t.end ?? Date.now()
  const ms = end - t.start
  if (ms < 1000) return `${ms}ms`
  return `${(ms / 1000).toFixed(2)}s`
}

/** 从 logs 中提取每个节点的最新状态行 */
function buildNodeLogList(): Array<{
  nodeId: string
  nodeName: string
  status: NodeExecutionStatus
  error?: string
  ts: number
}> {
  const seen = new Map<string, { nodeName: string; status: NodeExecutionStatus; error?: string; ts: number }>()
  if (!props.logs || !Array.isArray(props.logs)) return []
  for (const log of props.logs) {
    if (log.nodeId === '__system__') continue
    const s = props.nodeStates[log.nodeId] || 'pending'
    seen.set(log.nodeId, {
      nodeName: log.nodeName,
      status: s,
      error: props.nodeErrors[log.nodeId],
      ts: log.timestamp,
    })
  }
  return [...seen.values()]
}

const STATUS_ICON: Record<string, string> = {
  running: '\u23F3', // ⏳
  success: '\u2705', // ✅
  error: '\u274C',   // ❌
  skipped: '\u23ED', // ⏭
  pending: '\u25CB', // ○
}

const STATUS_LABEL: Record<string, string> = {
  running: '运行中',
  success: '成功',
  error: '失败',
  skipped: '跳过',
  pending: '等待中',
}

function handleClose() {
  emit('update:visible', false)
}
</script>

<template>
  <Transition name="panel-slide">
    <aside v-if="visible" class="exec-panel">
      <!-- 标题栏 -->
      <div class="exec-panel__header">
        <span class="exec-panel__title">执行日志</span>
        <button class="exec-panel__close" @click="handleClose">&times;</button>
      </div>

      <!-- 日志列表 -->
      <div ref="listRef" class="exec-panel__list">
        <div
          v-for="item in buildNodeLogList()"
          :key="item.nodeId"
          class="exec-panel__item"
          :class="{ 'exec-panel__item--error': item.status === 'error' }"
        >
          <!-- 左侧状态图标 -->
          <span class="exec-panel__status-icon" :title="STATUS_LABEL[item.status] || item.status">
            {{ STATUS_ICON[item.status] || '○' }}
          </span>

          <!-- 中间节点名 + 耗时 -->
          <span class="exec-panel__node-name">{{ item.nodeName }}</span>
          <span v-if="duration(item.nodeId)" class="exec-panel__duration">{{ duration(item.nodeId) }}</span>

          <!-- 右侧：错误时"查看详情" -->
          <button
            v-if="item.status === 'error'"
            class="exec-panel__detail-btn"
            :title="item.error"
            @click="emit('focus-node', item.nodeId)"
          >
            查看详情
          </button>
        </div>

        <!-- 空状态 -->
        <div v-if="buildNodeLogList().length === 0" class="exec-panel__empty">
          暂无执行日志
        </div>
      </div>

      <!-- 底部状态栏 -->
      <div class="exec-panel__footer">
        <span v-if="running" class="exec-panel__footer-running">● 运行中</span>
        <span v-else class="exec-panel__footer-idle">执行完毕</span>
      </div>
    </aside>
  </Transition>
</template>

<style lang="scss" scoped>
.exec-panel {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 380px;
  background: #fff;
  border-left: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  z-index: 20;
  box-shadow: -4px 0 20px rgba(0, 0, 0, 0.06);
  overflow: hidden;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 16px;
    background: linear-gradient(135deg, #7C3AED, #8B5CF6);
    color: #fff;
    flex-shrink: 0;
  }

  &__title {
    font-size: 14px;
    font-weight: 700;
    letter-spacing: 0.02em;
  }

  &__close {
    width: 26px;
    height: 26px;
    border: none;
    background: rgba(255, 255, 255, 0.18);
    color: #fff;
    border-radius: 6px;
    cursor: pointer;
    font-size: 16px;
    line-height: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background 0.15s;

    &:hover {
      background: rgba(255, 255, 255, 0.3);
    }
  }

  &__list {
    flex: 1;
    overflow-y: auto;
    padding: 8px 0;
  }

  &__item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 16px;
    font-size: 12.5px;
    color: #1e293b;
    transition: background 0.12s;

    &:hover {
      background: #f8fafc;
    }

    &--error {
      background: #fef2f2;

      &:hover {
        background: #fee2e2;
      }
    }
  }

  &__status-icon {
    flex-shrink: 0;
    font-size: 16px;
    width: 20px;
    text-align: center;
  }

  &__node-name {
    flex: 1;
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }

  &__duration {
    flex-shrink: 0;
    font-size: 11px;
    color: #94a3b8;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  }

  &__detail-btn {
    flex-shrink: 0;
    padding: 3px 8px;
    border: 1px solid #EF4444;
    border-radius: 4px;
    background: transparent;
    color: #EF4444;
    cursor: pointer;
    font-size: 11px;
    transition: all 0.12s;

    &:hover {
      background: #EF4444;
      color: #fff;
    }
  }

  &__empty {
    padding: 40px 16px;
    text-align: center;
    color: #94a3b8;
    font-size: 13px;
  }

  &__footer {
    padding: 8px 16px;
    border-top: 1px solid #e2e8f0;
    background: #f8fafc;
    font-size: 11px;
    flex-shrink: 0;
  }

  &__footer-running {
    color: #7C3AED;
    font-weight: 600;
  }

  &__footer-idle {
    color: #94a3b8;
  }
}

// ── 右侧滑入动画 ──
.panel-slide-enter-active,
.panel-slide-leave-active {
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease;
}
.panel-slide-enter-from,
.panel-slide-leave-to {
  transform: translateX(100%);
  opacity: 0;
}
</style>
