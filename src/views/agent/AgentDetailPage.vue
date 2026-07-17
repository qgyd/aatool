<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAgentStore } from '@/stores/useAgentStore'
import { useWorkflowStore } from '@/stores/useWorkflowStore'
import { useConfirm } from '@/hooks/useConfirm'
import { useMessage } from '@/hooks/useMessage'
import { useModelLibrary } from '@/composables/useModelLibrary'
import { ArrowLeft, Edit, Delete } from '@element-plus/icons-vue'
import AppLoading from '@common/AppLoading.vue'
import AgentConfigForm from '@/components/business/agent/AgentConfigForm.vue'
import AgentAvatar from '@/components/business/agent/AgentAvatar.vue'
import WorkflowCanvas from '@/components/business/agent/workflow/WorkflowCanvas.vue'

const route = useRoute()
const router = useRouter()
const store = useAgentStore()
const wfStore = useWorkflowStore()
const { confirm } = useConfirm()
const { success, error } = useMessage()
const { labelOf } = useModelLibrary()

const isEditing = ref(false)
const saving = ref(false)
/** 当前激活的 Tab: detail | workflow */
const activeTab = ref<'detail' | 'workflow'>('detail')
/** 工作流列表中选中的工作流 */
const selectedWfId = ref<string | null>(null)
/** 画布是否已激活（选了工作流或点了新建） */
const canvasActive = ref(false)
/** 是否当前处于工作流 Tab */
const isWorkflowTab = computed(() => activeTab.value === 'workflow')

// ──── 状态开关 ─────────────────────────────────────────────
const statusLoading = ref(false)

async function handleStatusChange(val: boolean) {
  if (!store.current) return
  statusLoading.value = true
  try {
    await store.update(store.current.id, { isActive: val })
    success(val ? '已启用' : '已停用')
  } catch {
    error('状态更新失败')
    // 回滚 UI
    if (store.current) store.current.isActive = !val
  } finally {
    statusLoading.value = false
  }
}

onMounted(async () => {
  const id = route.params.id as string
  await store.fetchById(id)
  await wfStore.fetchList(id)
  // 如果已有已保存的工作流，自动选中第一个（最新的）
  if (wfStore.list.length > 0 && !selectedWfId.value) {
    selectWorkflow(wfStore.list[0].id)
  }
})

async function handleSave(data: Partial<Agent>) {
  saving.value = true
  try {
    await store.update(route.params.id as string, data)
    isEditing.value = false
    success('保存成功')
    await store.fetchById(route.params.id as string)
  } catch (e) {
    error('保存失败')
  } finally {
    saving.value = false
  }
}

async function handleDelete() {
  if (!store.current) return
  const ok = await confirm(`确定要删除「${store.current.name}」吗？`, '删除智能体', { type: 'error' })
  if (!ok) return
  await store.remove(store.current.id)
  success('已删除')
  router.push('/agent/list')
}

// ──── 工作流 Tab 相关 ─────────────────────────────────────

function selectWorkflow(id: string) {
  selectedWfId.value = id
  canvasActive.value = true
  const wf = wfStore.list.find(w => w.id === id)
  if (wf) wfStore.loadWorkflow(wf)
}

async function handleCreateNew() {
  selectedWfId.value = null
  canvasActive.value = true
  wfStore.newWorkflow()
}

async function handleDeleteWf(wfId: string, name: string) {
  const ok = await confirm(`确定要删除工作流「${name}」吗？`, '删除工作流', { type: 'error' })
  if (!ok) return
  await wfStore.remove(wfId)
  if (selectedWfId.value === wfId) {
    selectedWfId.value = null
    canvasActive.value = false
  }
  success('工作流已删除')
}
</script>

<template>
  <AppLoading v-if="store.loading && !store.current" type="skeleton" :rows="4" />
  <div v-else-if="store.current" class="agent-detail-page">
    <!-- ═══ 页面头部（基本信息模式） ═══ -->
    <div v-show="!isWorkflowTab" class="agent-detail-page__header">
      <div class="agent-detail-page__title-row">
        <AgentAvatar :src="store.current.avatar" :name="store.current.name" :size="48" />
        <div class="agent-detail-page__title-info">
          <div class="agent-detail-page__title-line">
            <h2>{{ store.current.name }}</h2>
            <span class="status-badge" :class="{ active: store.current.isActive }">
              {{ store.current.isActive ? '启用' : '停用' }}
            </span>
          </div>
          <p class="agent-detail-page__subtitle">{{ store.current.description || '暂无描述' }}</p>
        </div>
      </div>
      <div class="agent-detail-page__actions">
        <el-button plain @click="router.push('/agent/list')">
          <el-icon><ArrowLeft /></el-icon>返回
        </el-button>
        <el-button v-if="!isEditing" type="primary" @click="isEditing = true">
          <el-icon><Edit /></el-icon>编辑
        </el-button>
        <el-button
          type="danger"
          plain
          title="删除此智能体（不可恢复）"
          @click="handleDelete"
        >
          <el-icon><Delete /></el-icon>删除
        </el-button>
      </div>
    </div>

    <!-- ═══ 紧凑头部（工作流模式） ═══ -->
    <div v-show="isWorkflowTab" class="agent-detail-page__header--compact">
      <div class="agent-detail-page__compact-row">
        <el-button plain size="small" @click="router.push('/agent/list')">
          <el-icon><ArrowLeft /></el-icon>返回
        </el-button>
        <span class="agent-detail-page__compact-name">{{ store.current.name }}</span>
        <div class="agent-detail-page__tabs agent-detail-page__tabs--inline">
          <button class="tab-btn tab-btn--sm" :class="{ active: activeTab === 'detail' }" @click="activeTab = 'detail'">
            <svg class="tab-btn__icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
            基本信息
          </button>
          <button class="tab-btn tab-btn--sm" :class="{ active: activeTab === 'workflow' }" @click="activeTab = 'workflow'">
            <svg class="tab-btn__icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><line x1="10" y1="6.5" x2="14" y2="6.5"/><line x1="6.5" y1="10" x2="6.5" y2="14"/><line x1="17.5" y1="10" x2="17.5" y2="14"/></svg>
            工作流
          </button>
        </div>
      </div>
    </div>

    <!-- Tab 切换（基本信息模式） -->
    <div v-show="!isWorkflowTab" class="agent-detail-page__tabs">
      <button class="tab-btn" :class="{ active: activeTab === 'detail' }" @click="activeTab = 'detail'">
        <svg class="tab-btn__icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
        基本信息
      </button>
      <button class="tab-btn" :class="{ active: activeTab === 'workflow' }" @click="activeTab = 'workflow'">
        <svg class="tab-btn__icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><line x1="10" y1="6.5" x2="14" y2="6.5"/><line x1="6.5" y1="10" x2="6.5" y2="14"/><line x1="17.5" y1="10" x2="17.5" y2="14"/></svg>
        工作流
      </button>
    </div>

    <!-- ═══ Tab: 基本信息 ═══ -->
    <div v-show="activeTab === 'detail'" class="tab-panel tab-panel--detail">
      <AgentConfigForm
        v-if="isEditing"
        :agent="store.current"
        :loading="saving"
        @submit="handleSave"
        @cancel="isEditing = false"
      />
      <template v-else>
        <div class="detail-cards">
          <!-- 左侧：核心配置 -->
          <div class="detail-card detail-card--main">
            <h3 class="detail-card__title">核心配置</h3>
            <div class="detail-field">
              <span class="detail-field__label">模型</span>
              <span class="detail-field__value">{{ labelOf(store.current.model) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-field__label">
                温度
                <span class="detail-field__hint">越高越随机</span>
              </span>
              <span class="detail-field__value">{{ store.current.temperature }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-field__label">
                最大 Token
                <span class="detail-field__hint">单次输出上限</span>
              </span>
              <span class="detail-field__value">{{ store.current.maxTokens }}</span>
            </div>
            <div v-if="store.current.systemPrompt" class="detail-field detail-field--block">
              <span class="detail-field__label">系统提示词</span>
              <pre class="agent-detail-page__prompt">{{ store.current.systemPrompt }}</pre>
            </div>
          </div>
          <!-- 右侧：元信息 -->
          <div class="detail-card detail-card--meta">
            <h3 class="detail-card__title">元信息</h3>
            <div class="detail-field detail-field--switch">
              <span class="detail-field__label">状态</span>
              <el-switch
                :model-value="store.current.isActive"
                active-text="启用"
                inactive-text="停用"
                :loading="statusLoading"
                @change="handleStatusChange"
              />
            </div>
            <div v-if="store.current.createdAt" class="detail-field">
              <span class="detail-field__label">创建时间</span>
              <span class="detail-field__value detail-field__value--muted">{{ store.current.createdAt }}</span>
            </div>
          </div>
        </div>
      </template>
    </div>

    <!-- ═══ Tab: 工作流 ═══ -->
    <div v-show="activeTab === 'workflow'" class="tab-panel tab-panel--workflow">
      <!-- 顶部工具条：已有工作流列表 + 新建按钮 -->
      <div class="wf-toolbar">
        <div class="wf-toolbar__list">
          <span class="wf-toolbar__label">已保存:</span>
          <template v-if="!wfStore.loading && wfStore.list.length > 0">
            <button
              v-for="wf in wfStore.list"
              :key="wf.id"
              class="wf-toolbar__chip"
              :class="{ active: selectedWfId === wf.id }"
              @click="selectWorkflow(wf.id)"
            >
              <span class="wf-toolbar__chip-name">{{ wf.name }}</span>
              <span
                class="wf-toolbar__chip-del"
                title="删除"
                @click.stop="handleDeleteWf(wf.id, wf.name)"
              >✕</span>
            </button>
          </template>
          <span v-else-if="!wfStore.loading" class="wf-toolbar__empty">暂无保存的工作流</span>
        </div>
        <el-button size="small" type="primary" @click="handleCreateNew">
          ＋ 新建工作流
        </el-button>
      </div>

      <!-- 画布区域（占满剩余空间） -->
      <div class="wf-canvas-area">
        <template v-if="canvasActive">
          <WorkflowCanvas
            :agent-id="route.params.id as string"
            @saved="(name) => success(`「${name}」已保存`)"
          />
        </template>
        <div v-else class="wf-canvas-placeholder">
          <div class="wf-placeholder-inner">
            <div class="wf-placeholder-icon">🔗</div>
            <h3>暂无工作流</h3>
            <p>点击上方「新建工作流」创建一个空画布，添加节点并连线</p>
            <el-button type="primary" @click="handleCreateNew">
              ✨ 开始创建
            </el-button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.agent-detail-page {
  max-width: 100%;
  height: calc(100vh - 105px);
  display: flex;
  flex-direction: column;

  &__header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    margin-bottom: $spacing-lg;
    flex-wrap: wrap;
    gap: $spacing-md;
  }

  &__title-row {
    display: flex;
    align-items: flex-start;
    gap: $spacing-md;
    min-width: 0;
  }

  &__title-info {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }

  &__title-line {
    display: flex;
    align-items: center;
    gap: 10px;

    h2 {
      font-size: $font-size-xl;
      font-weight: $font-weight-semibold;
      margin: 0;
      line-height: 1.3;
    }
  }

  &__subtitle {
    font-size: 13px;
    color: var(--color-text-secondary);
    margin: 0;
    line-height: 1.4;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 480px;
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: $spacing-sm;
    flex-shrink: 0;
  }

  &__prompt {
    font-family: $font-family-mono;
    font-size: $font-size-sm;
    white-space: pre-wrap;
    max-height: 200px;
    overflow-y: auto;
    padding: $spacing-sm;
    background: var(--color-bg-tertiary);
    border-radius: $radius-sm;
    margin-top: $spacing-xs;
  }

  // ── Tab 样式 ──
  &__tabs {
    display: flex;
    gap: 0;
    border-bottom: 1px solid var(--color-border, #e5e7eb);
    margin-bottom: 0;
    padding: 0 4px;

    &--inline {
      border-bottom: none;
      margin: 0 0 0 auto;
      padding: 0;
      gap: 2px;
    }
  }

  // ── 紧凑头部（工作流模式） ──
  &__header--compact {
    padding: 10px 20px;
    border-bottom: 1px solid var(--color-border, #e5e7eb);
    background: var(--color-bg-elevated, #fff);
    transition: all 0.25s ease;
  }

  &__compact-row {
    display: flex;
    align-items: center;
    gap: 14px;
    min-width: 0;
  }

  &__compact-name {
    font-size: 15px;
    font-weight: 600;
    color: var(--color-text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    flex-shrink: 1;
    min-width: 0;
  }
}

// ── 状态标识（头部） ──
.status-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.6;
  background: var(--color-bg-tertiary);
  color: var(--color-text-secondary);

  &.active {
    background: rgba(22, 163, 74, 0.12);
    color: #16a34a;
  }
}

// ── 状态标识（卡片内） ──
.status-tag {
  display: inline-flex;
  align-items: center;
  padding: 2px 12px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 500;
  background: var(--color-bg-tertiary);
  color: var(--color-text-tertiary);

  &.active {
    background: rgba(5, 150, 105, 0.12);
    color: #059669;
  }
}

.tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 12px 24px;
  border: none;
  background: transparent;
  cursor: pointer;
  font-size: 14px;
  color: var(--color-text-secondary);
  border-bottom: 3px solid transparent;
  margin-bottom: -1px;
  border-radius: 6px 6px 0 0;
  transition: all 0.18s;

  &:hover {
    color: var(--color-text-primary);
    background: var(--color-surface-hover, rgba(0, 0, 0, 0.03));
  }

  &.active {
    color: var(--el-color-primary, #6366f1);
    border-bottom-color: var(--el-color-primary, #6366f1);
    font-weight: 600;
    background: rgba(99, 102, 241, 0.06);
  }

  &--sm {
    padding: 7px 14px;
    font-size: 13px;
    margin-bottom: 0;
    border-radius: 6px;
    border-bottom: 2px solid transparent;
  }
}

.tab-btn__icon {
  flex-shrink: 0;
  vertical-align: middle;
}

.tab-panel {
  animation: fadeIn 0.2s ease;

  &--detail {
    flex: 1;
    overflow-y: auto;
    padding-top: $spacing-lg;
  }

  &--workflow {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
    overflow: hidden;
  }
}

// ── 双栏卡片布局 ──
.detail-cards {
  display: flex;
  gap: $spacing-lg;
  align-items: flex-start;
}

.detail-card {
  background: var(--color-bg-elevated, #fff);
  border: 1px solid var(--color-border, #e5e7eb);
  border-radius: $radius-lg;
  padding: $spacing-lg;
  box-shadow: var(--shadow-sm, 0 1px 3px rgba(0, 0, 0, 0.04));

  &--main {
    flex: 6;
    min-width: 0;
  }

  &--meta {
    flex: 4;
    min-width: 0;
  }

  &__title {
    font-size: 15px;
    font-weight: 600;
    color: var(--color-text-primary);
    margin: 0 0 $spacing-md;
    padding-bottom: $spacing-sm;
    border-bottom: 1px solid var(--color-border-light, #f0f0f0);
  }
}

.detail-field {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 10px 0;
  border-bottom: 1px solid var(--color-border-light, #f5f5f5);

  &:last-child {
    border-bottom: none;
    padding-bottom: 0;
  }

  &--block {
    flex-direction: column;
    gap: 0;
  }

  &--switch {
    align-items: center;
  }

  &__label {
    font-size: 13px;
    color: var(--color-text-secondary);
    flex-shrink: 0;
    min-width: 100px;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  &__hint {
    font-size: 11px;
    color: var(--color-text-tertiary, #bbb);
    font-weight: 400;
  }

  &__value {
    font-size: 15px;
    font-weight: 500;
    color: var(--color-text-primary);
    text-align: right;
    word-break: break-all;

    &--muted {
      color: var(--color-text-secondary);
      font-weight: 400;
      font-size: 14px;
    }
  }
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(4px); }
  to   { opacity: 1; transform: translateY(0); }
}

// ── 工作流顶部工具条 ──
.wf-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 16px;
  background: var(--color-bg-elevated, #fff);
  border-bottom: 1px solid var(--color-border, #e5e7eb);
  gap: 12px;
  flex-shrink: 0;

  &__list {
    display: flex;
    align-items: center;
    gap: 6px;
    flex: 1;
    overflow-x: auto;
    min-width: 0;
  }

  &__label {
    font-size: 11.5px;
    font-weight: 600;
    color: var(--color-text-tertiary, #94a3b8);
    text-transform: uppercase;
    letter-spacing: 0.04em;
    white-space: nowrap;
    flex-shrink: 0;
  }

  &__empty {
    font-size: 12px;
    color: var(--color-text-tertiary, #c0c0c0);
    font-style: italic;
  }

  &__chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 4px 10px 4px 12px;
    border: 1px solid var(--color-border, #e5e7eb);
    border-radius: 999px;
    background: var(--color-bg-secondary, #fafafa);
    cursor: pointer;
    font-size: 12px;
    color: var(--color-text-secondary, #555);
    transition: all 0.12s;
    white-space: nowrap;

    &:hover {
      border-color: $color-primary;
      background: rgba($color-primary, 0.06);
    }

    &.active {
      border-color: $color-primary;
      background: $color-primary;
      color: #fff;
      box-shadow: 0 1px 4px rgba($color-primary, 0.25);

      .wf-toolbar__chip-del {
        color: rgba(255,255,255,0.8);

        &:hover { color: #fff; background: rgba(255,255,255,0.2); }
      }
    }

    .wf-toolbar__chip-name {
      max-width: 140px;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .wf-toolbar__chip-del {
      width: 16px;
      height: 16px;
      border-radius: 50%;
      border: none;
      background: transparent;
      color: var(--color-text-tertiary, #bbb);
      font-size: 10px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      line-height: 1;
      transition: all 0.1s;

      &:hover { color: #ef4444; background: rgba(239, 68, 68, 0.08); }
    }
  }
}

// ── 画布区域 ──
.wf-canvas-area {
  flex: 1;
  position: relative;
  overflow: hidden;
}

.wf-canvas-placeholder {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-bg-secondary, #f8fafc);
}

.wf-placeholder-inner {
  text-align: center;
  max-width: 360px;

  h3 {
    font-size: 18px;
    font-weight: 700;
    color: var(--color-text-primary, #333);
    margin: 16px 0 6px;
  }

  p {
    font-size: 13.5px;
    color: var(--color-text-secondary, #888);
    line-height: 1.6;
    margin: 0 0 24px;
  }
}

.wf-placeholder-icon {
  font-size: 48px;
  line-height: 1;
}
</style>
