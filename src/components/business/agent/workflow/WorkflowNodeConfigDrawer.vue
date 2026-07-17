<script setup lang="ts">
/**
 * WorkflowNodeConfigDrawer — 选中节点后的配置表单。
 *
 * 根据节点类型动态渲染不同的配置字段：
 * - agent:    选择关联的智能体
 * - knowledge: 选择知识库 + TopK
 * - condition: 多分支条件 + 优先级
 * - input:     变量名 + 输入文本
 * - output:    变量名
 * - tool:      名称/描述（预留）
 * - http_request: URL / 方法 / 请求头 / 缓存
 */
import { computed, ref, watch, nextTick } from 'vue'
import type { WorkflowNode, WorkflowNodeData, WorkflowNodeType, ConditionBranch, Agent, LoopConfig, CodeConfig, ParallelConfig, ParallelBranch, WebhookConfig, NodeAdvancedConfig } from '@/types/workflow'

const props = defineProps<{
  nodeId: string
  node: WorkflowNode
  agents: Agent[]
  labelFn: (modelId?: string) => string
}>()

const emit = defineEmits<{
  update: [data: Partial<WorkflowNodeData>]
  delete: [nodeId: string]
}>()

/** 高级设置折叠状态 */
const advancedCollapse = ref<string[]>([])

/** 领域类型（优先取 data.kind，兼容 node.type） */
const kind = computed(() => props.node.data.kind || 'agent')

/** 本地表单数据 */
const form = computed({
  get: () => ({ ...props.node.data }),
  set: (val) => emit('update', val),
})

function updateField<K extends keyof WorkflowNodeData>(key: K, value: WorkflowNodeData[K]) {
  emit('update', { [key]: value })
}

/** agent 节点可选的智能体列表 */
const agentOptions = computed(() =>
  props.agents.map(a => ({
    value: a.id,
    label: `${a.name} (${props.labelFn(a.model)})`,
  })),
)

/** 根据 agentId 查找当前选中的 agent 对象 */
const selectedAgent = computed(() =>
  props.agents.find(a => a.id === form.value.agentId) ?? null,
)

/**
 * 当选中 agent 时，将 agent 的模型/提示词/温度写入 node.data，
 * 实现配置持久化到 graph JSON。
 * 仅在没有已持久化配置时才从 agent 填充（避免覆盖用户手动修改的值）。
 */
watch(
  () => form.value.agentId,
  (newId, oldId) => {
    if (!newId) return
    const agent = props.agents.find(a => a.id === newId)
    if (!agent) return
    // 切换 agent 时，用新 agent 的配置覆盖（用户需要的是新 agent 的配置）
    if (oldId && oldId !== newId) {
      emit('update', {
        agentId: newId,
        model: agent.model,
        systemPrompt: agent.systemPrompt,
        temperature: agent.temperature,
        maxTokens: agent.maxTokens,
      })
      return
    }
    // 首次选中：只在字段为空时才填充
    const patch: Partial<WorkflowNodeData> = { agentId: newId }
    if (form.value.model === undefined || form.value.model === '') patch.model = agent.model
    if (form.value.systemPrompt === undefined || form.value.systemPrompt === '') patch.systemPrompt = agent.systemPrompt
    if (form.value.temperature === undefined) patch.temperature = agent.temperature
    if (form.value.maxTokens === undefined) patch.maxTokens = agent.maxTokens
    if (Object.keys(patch).length > 1) emit('update', patch)
  },
)

// ──── Condition 分支管理 ─────────────────────────────────

/** 当前分支列表（从 data.branches 获取，兼容旧 expression） */
const localBranches = ref<ConditionBranch[]>([])

watch(
  () => props.node.data,
  (data) => {
    if (data.branches && data.branches.length > 0) {
      localBranches.value = JSON.parse(JSON.stringify(data.branches))
    } else if (data.expression) {
      // 兼容旧的 expression 字段：生成两个分支并立即回写
      localBranches.value = [
        { name: '匹配', expression: data.expression, priority: 1 },
        { name: '默认', expression: '', priority: Number.MAX_SAFE_INTEGER },
      ]
      nextTick(() => emitBranches())
    } else {
      localBranches.value = []
    }
  },
  { immediate: true, deep: true },
)

function emitBranches() {
  // 同步 branches 到节点数据，同时清除旧 expression
  emit('update', { branches: JSON.parse(JSON.stringify(localBranches.value)), expression: undefined })
}

function addBranch() {
  const lastPrio = localBranches.value
    .filter(b => b.priority !== Number.MAX_SAFE_INTEGER)
    .map(b => b.priority)
    .sort((a, b) => b - a)[0] ?? 0
  localBranches.value.push({
    name: `分支${localBranches.value.length + 1}`,
    expression: 'contains:',
    priority: lastPrio + 1,
  })
  emitBranches()
}

function removeBranch(index: number) {
  const b = localBranches.value[index]
  if (b.priority === Number.MAX_SAFE_INTEGER) return // 不允许删除默认分支
  localBranches.value.splice(index, 1)
  emitBranches()
}

function moveBranchUp(index: number) {
  if (index <= 0) return
  const b = localBranches.value[index]
  if (b.priority === Number.MAX_SAFE_INTEGER) return // 默认分支始终最后
  const prev = localBranches.value[index - 1]
  if (prev.priority === Number.MAX_SAFE_INTEGER) return
  // 交换优先级
  ;[b.priority, prev.priority] = [prev.priority, b.priority]
  localBranches.value.sort((a, b) => a.priority - b.priority)
  emitBranches()
}

function moveBranchDown(index: number) {
  if (index >= localBranches.value.length - 1) return
  const next = localBranches.value[index + 1]
  if (next.priority === Number.MAX_SAFE_INTEGER) return
  const b = localBranches.value[index]
  // 交换优先级
  ;[b.priority, next.priority] = [next.priority, b.priority]
  localBranches.value.sort((a, b) => a.priority - b.priority)
  emitBranches()
}

function updateBranchPriority(index: number, newPriority: number) {
  const b = localBranches.value[index]
  if (b.priority === Number.MAX_SAFE_INTEGER) return
  b.priority = newPriority
  // 排序（默认分支始终保持最后）
  const defaults = localBranches.value.filter(b => b.priority === Number.MAX_SAFE_INTEGER)
  const normals = localBranches.value.filter(b => b.priority !== Number.MAX_SAFE_INTEGER)
  normals.sort((a, b) => a.priority - b.priority)
  localBranches.value = [...normals, ...defaults]
  emitBranches()
}

function onBranchFieldChange() {
  emitBranches()
}

// ──── HTTP Request 缓存 ─────────────────────────────────

function toggleCache(enabled: boolean) {
  const current = form.value.cache
  emit('update', {
    cache: {
      enabled,
      ttl: current?.ttl ?? 300,
    },
  })
}

function updateCacheTTL(ttl: number) {
  const current = form.value.cache
  emit('update', {
    cache: {
      enabled: current?.enabled ?? false,
      ttl: ttl < 1 ? 1 : ttl,
    },
  })
}

// ──── Loop 循环配置 ─────────────────────────────────

function initLoopConfig(): LoopConfig {
  return form.value.loopConfig ?? { type: 'array', maxIterations: 100 }
}

function updateLoopConfig(partial: Partial<LoopConfig>) {
  const current = initLoopConfig()
  emit('update', { loopConfig: { ...current, ...partial } })
}

// ──── Code 代码配置 ─────────────────────────────────

function initCodeConfig(): CodeConfig {
  return form.value.codeConfig ?? { language: 'javascript', code: '', timeout: 10 }
}

function updateCodeConfig(partial: Partial<CodeConfig>) {
  const current = initCodeConfig()
  emit('update', { codeConfig: { ...current, ...partial } })
}

// ──── Parallel 并行分支配置 ─────────────────────────────────

function initParallelConfig(): ParallelConfig {
  return form.value.parallelConfig ?? {
    branches: [
      { name: '分支A', timeout: 30 },
      { name: '分支B', timeout: 30 },
    ],
    waitStrategy: 'all',
    failStrategy: 'ignore',
  }
}

function updateParallelConfig(partial: Partial<ParallelConfig>) {
  const current = initParallelConfig()
  emit('update', { parallelConfig: { ...current, ...partial } })
}

function addParallelBranch() {
  const current = initParallelConfig()
  const branches = [...current.branches, { name: `分支${String.fromCharCode(65 + current.branches.length)}`, timeout: 30 }]
  updateParallelConfig({ branches })
}

function removeParallelBranch(index: number) {
  const current = initParallelConfig()
  if (current.branches.length <= 1) return
  const branches = current.branches.filter((_, i) => i !== index)
  updateParallelConfig({ branches })
}

function updateParallelBranch(index: number, partial: Partial<ParallelBranch>) {
  const current = initParallelConfig()
  const branches = current.branches.map((b, i) => (i === index ? { ...b, ...partial } : b))
  updateParallelConfig({ branches })
}

// ──── Webhook 触发配置 ─────────────────────────────────

function initWebhookConfig(): WebhookConfig {
  return form.value.webhookConfig ?? {
    method: 'POST',
    authType: 'none',
    timeout: 30,
    timeoutAction: 'timeout_port',
    responseTemplate: '{\n  "code": 0,\n  "message": "ok"\n}',
  }
}

function updateWebhookConfig(partial: Partial<WebhookConfig>) {
  const current = initWebhookConfig()
  emit('update', { webhookConfig: { ...current, ...partial } })
}

// ──── 通用高级配置（所有节点） ─────────────────────────────────

function initAdvanced(): NodeAdvancedConfig {
  return form.value.advanced ?? {}
}

function updateAdvanced(partial: Partial<NodeAdvancedConfig>) {
  const current = initAdvanced()
  emit('update', { advanced: { ...current, ...partial } })
}

// 执行前置条件
function updatePrecondition(partial: Partial<NonNullable<NodeAdvancedConfig['precondition']>>) {
  const current = initAdvanced().precondition ?? { expression: '', onFail: 'skip', addSkipPort: false }
  updateAdvanced({ precondition: { ...current, ...partial } })
}

// 脚本模式
function updateScriptMode(partial: Partial<NonNullable<NodeAdvancedConfig['scriptMode']>>) {
  const current = initAdvanced().scriptMode ?? { enabled: false, language: 'javascript', code: '' }
  updateAdvanced({ scriptMode: { ...current, ...partial } })
}

// 结果缓存
function updateCache(partial: Partial<NonNullable<NodeAdvancedConfig['cache']>>) {
  const current = initAdvanced().cache ?? { enabled: false, ttl: 300 }
  updateAdvanced({ cache: { ...current, ...partial } })
}
</script>

<template>
  <div class="wf-config">
    <!-- 节点类型标签 -->
    <div class="wf-config__type-badge">{{ kind }}</div>

    <!-- 基础字段：自定义名称 -->
    <el-form-item label="节点名称">
      <el-input
        :model-value="form.displayName"
        placeholder="例如：GPT 推理"
        @update:model-value="(v: string) => updateField('displayName', v || undefined)"
      />
    </el-form-item>

    <!-- 备注 -->
    <el-form-item label="备注">
      <el-input
        :model-value="form.description"
        type="textarea"
        :rows="2"
        placeholder="这个节点用来做什么"
        @update:model-value="(v: string) => updateField('description', v || undefined)"
      />
    </el-form-item>

    <!-- ── 智能体节点：选择 Agent ── -->
    <template v-if="kind === 'agent'">
      <el-divider content-position="left">智能体设置</el-divider>
      <el-form-item label="关联智能体">
        <el-select
          :model-value="form.agentId"
          placeholder="选择要调用的智能体"
          style="width:100%"
          @update:model-value="(v: string) => updateField('agentId', v)"
        >
          <el-option
            v-for="opt in agentOptions"
            :key="opt.value"
            :label="opt.label"
            :value="opt.value"
          />
        </el-select>
      </el-form-item>
      <p v-if="agents.length === 0" class="wf-config__hint">
        ⚠️ 当前没有可用的智能体，请先创建。
      </p>

      <!-- 选中 agent 后展示模型/提示词/温度（可直接修改，持久化到 graph） -->
      <template v-if="form.agentId">
        <el-form-item label="模型">
          <el-input
            :model-value="props.labelFn(form.model || '') || '未设置'"
            disabled
          >
            <template #suffix>
              <span class="wf-config__inherited" v-if="selectedAgent && form.model === selectedAgent.model">
                (继承自智能体)
              </span>
            </template>
          </el-input>
        </el-form-item>

        <el-form-item label="System Prompt">
          <el-input
            :model-value="form.systemPrompt || ''"
            type="textarea"
            :rows="5"
            placeholder="输入系统提示词，留空则使用关联智能体的默认提示词"
            @update:model-value="(v: string) => updateField('systemPrompt', v || undefined)"
          />
          <div v-if="!form.systemPrompt && selectedAgent?.systemPrompt" class="wf-config__inherited-hint">
            当前使用智能体默认提示词：{{ selectedAgent.systemPrompt.slice(0, 80) }}{{ selectedAgent.systemPrompt.length > 80 ? '...' : '' }}
          </div>
        </el-form-item>

        <el-form-item label="Temperature">
          <div class="wf-config__slider-row">
            <el-slider
              :model-value="form.temperature ?? selectedAgent?.temperature ?? 0.7"
              :min="0"
              :max="2"
              :step="0.1"
              style="flex:1"
              @update:model-value="(v: number) => updateField('temperature', v)"
            />
            <span class="wf-config__slider-value">{{ form.temperature ?? selectedAgent?.temperature ?? 0.7 }}</span>
          </div>
          <div v-if="form.temperature === undefined && selectedAgent" class="wf-config__inherited-hint">
            当前使用智能体默认温度：{{ selectedAgent.temperature }}
          </div>
        </el-form-item>

        <el-form-item label="Max Tokens">
          <el-input-number
            :model-value="form.maxTokens ?? selectedAgent?.maxTokens ?? 4096"
            :min="1"
            :max="131072"
            :step="256"
            style="width:100%"
            @update:model-value="(v: number | undefined) => updateField('maxTokens', v)"
          />
        </el-form-item>
      </template>
    </template>

    <!-- ── 知识库节点：选择 KB + TopK ── -->
    <template v-else-if="kind === 'knowledge'">
      <el-divider content-position="left">检索设置</el-divider>
      <p class="wf-config__hint">
        知识库选择将在后续版本支持多选。当前请填写要检索的知识库 ID。
      </p>
      <el-form-item label="Top-K 数量">
        <el-input-number
          :model-value="form.topK ?? 5"
          :min="1"
          :max="20"
          style="width:100%"
          @update:model-value="(v: number | undefined) => updateField('topK', v)"
        />
      </el-form-item>
    </template>

    <!-- ── 条件分支：多分支 + 优先级 ── -->
    <template v-else-if="kind === 'condition'">
      <el-divider content-position="left">条件分支设置</el-divider>

      <div class="wf-config__branch-list">
        <div
          v-for="(branch, index) in localBranches"
          :key="index"
          class="wf-config__branch-item"
          :class="{ 'is-default': branch.priority === Number.MAX_SAFE_INTEGER }"
        >
          <!-- 拖拽排序按钮 -->
          <div class="wf-config__branch-sort">
            <button
              class="wf-config__sort-btn"
              title="上移"
              :disabled="index === 0 || branch.priority === Number.MAX_SAFE_INTEGER"
              @click="moveBranchUp(index)"
            >&#9650;</button>
            <button
              class="wf-config__sort-btn"
              title="下移"
              :disabled="index >= localBranches.length - 1 || localBranches[index + 1]?.priority === Number.MAX_SAFE_INTEGER"
              @click="moveBranchDown(index)"
            >&#9660;</button>
          </div>

          <!-- 分支名称（可编辑） -->
          <div class="wf-config__branch-fields">
            <el-input
              v-if="branch.priority !== Number.MAX_SAFE_INTEGER"
              :model-value="branch.name"
              size="small"
              placeholder="分支名称"
              style="width:90px;flex-shrink:0"
              @update:model-value="(v: string) => { branch.name = v; onBranchFieldChange() }"
            />
            <span v-else class="wf-config__branch-default-label">默认</span>

            <!-- 表达式类型 -->
            <el-select
              v-if="branch.priority !== Number.MAX_SAFE_INTEGER"
              :model-value="(branch.expression?.startsWith('contains:') || branch.expression?.startsWith('equals:') || branch.expression === 'empty')
                ? branch.expression
                : '__custom__'"
              size="small"
              style="width:130px;flex-shrink:0"
              @update:model-value="(v: string) => { if (v !== '__custom__') { branch.expression = v; onBranchFieldChange() } }"
            >
              <el-option label="包含关键词" value="contains:" />
              <el-option label="完全匹配" value="equals:" />
              <el-option label="是否为空" value="empty" />
            </el-select>

            <!-- 关键词输入 -->
            <el-input
              v-if="(branch.expression?.startsWith('contains:') || branch.expression?.startsWith('equals:'))"
              :model-value="branch.expression.split(':')[1] || ''"
              :placeholder="branch.expression.startsWith('contains:') ? '关键词' : '匹配文本'"
              size="small"
              style="flex:1;min-width:80px"
              @update:model-value="(v: string) => { branch.expression = branch.expression.split(':')[0] + ':' + v; onBranchFieldChange() }"
            />

            <!-- 优先级 -->
            <el-input-number
              v-if="branch.priority !== Number.MAX_SAFE_INTEGER"
              :model-value="branch.priority"
              :min="1"
              :max="9999"
              size="small"
              style="width:70px;flex-shrink:0"
              controls-position="right"
              @update:model-value="(v: number | undefined) => { if (v != null) updateBranchPriority(index, v) }"
            />
          </div>

          <!-- 删除分支 -->
          <button
            v-if="branch.priority !== Number.MAX_SAFE_INTEGER"
            class="wf-config__branch-remove"
            title="删除分支"
            @click="removeBranch(index)"
          >&#10005;</button>
        </div>
      </div>

      <el-button size="small" style="margin-top:8px" @click="addBranch">+ 添加分支</el-button>

      <div class="wf-config__help">
        分支按优先级从高到低依次判断（数字越小越优先）。默认分支始终最后执行，永远命中。
      </div>
    </template>

    <!-- ── 输入节点：变量名 + 默认文本 ── -->
    <template v-else-if="kind === 'input'">
      <el-divider content-position="left">输入设置</el-divider>
      <el-form-item label="变量名">
        <el-input
          :model-value="form.variableName"
          placeholder="user_input"
          @update:model-value="(v: string) => updateField('variableName', v)"
        />
      </el-form-item>
      <el-form-item label="默认输入文本">
        <el-input
          :model-value="form.inputText"
          type="textarea"
          :rows="3"
          placeholder="运行时的默认输入内容（也可在运行面板中临时修改）"
          @update:model-value="(v: string) => updateField('inputText', v)"
        />
      </el-form-item>
    </template>

    <!-- ── 输出节点：变量名 ── -->
    <template v-else-if="kind === 'output'">
      <el-divider content-position="left">输出设置</el-divider>
      <el-form-item label="输出变量名">
        <el-input
          :model-value="form.variableName"
          placeholder="output_text"
          @update:model-value="(v: string) => updateField('variableName', v)"
        />
      </el-form-item>
    </template>

    <!-- ── 工具节点（预留） ── -->
    <template v-else-if="kind === 'tool'">
      <el-divider content-position="left">工具设置</el-divider>
      <p class="wf-config__hint">
        🔧 工具调用功能正在开发中，当前仅支持配置名称和描述。
      </p>
    </template>

    <!-- ── HTTP 请求节点 ── -->
    <template v-else-if="kind === 'http_request'">
      <el-divider content-position="left">HTTP 请求设置</el-divider>
      <el-form-item label="请求方法">
        <el-select
          :model-value="form.method || 'GET'"
          style="width:100%"
          @update:model-value="(v: string) => updateField('method', v as any)"
        >
          <el-option label="GET" value="GET" />
          <el-option label="POST" value="POST" />
          <el-option label="PUT" value="PUT" />
          <el-option label="DELETE" value="DELETE" />
        </el-select>
      </el-form-item>
      <el-form-item label="请求 URL">
        <el-input
          :model-value="form.url"
          placeholder="https://api.example.com/endpoint"
          @update:model-value="(v: string) => updateField('url', v || undefined)"
        />
      </el-form-item>
      <el-form-item label="请求头 (JSON)">
        <el-input
          :model-value="form.headers ? JSON.stringify(form.headers, null, 2) : ''"
          type="textarea"
          :rows="4"
          placeholder='{"Content-Type": "application/json", "Authorization": "Bearer xxx"}'
          @update:model-value="(v: string) => {
            try {
              updateField('headers', v ? JSON.parse(v) : undefined)
            } catch { /* 不完整 JSON 暂不更新 */ }
          }"
        />
      </el-form-item>
      <el-form-item label="请求体">
        <el-input
          :model-value="form.body"
          type="textarea"
          :rows="3"
          placeholder='{"key": "value"} (POST/PUT 时有效)'
          @update:model-value="(v: string) => updateField('body', v || undefined)"
        />
      </el-form-item>
    </template>

    <!-- ── 循环遍历节点 ── -->
    <template v-else-if="kind === 'loop'">
      <el-divider content-position="left">循环设置</el-divider>

      <el-form-item label="循环类型">
        <el-select
          :model-value="initLoopConfig().type"
          style="width:100%"
          @update:model-value="(v: string) => updateLoopConfig({ type: v as LoopConfig['type'] })"
        >
          <el-option label="遍历数组" value="array" />
          <el-option label="条件循环" value="condition" />
          <el-option label="计数循环" value="count" />
        </el-select>
      </el-form-item>

      <!-- 遍历数组模式 -->
      <template v-if="initLoopConfig().type === 'array'">
        <el-form-item label="数组来源">
          <el-input
            :model-value="initLoopConfig().arraySource"
            placeholder="表达式，如 {{node_id.output}}"
            @update:model-value="(v: string) => updateLoopConfig({ arraySource: v || undefined })"
          />
        </el-form-item>
      </template>

      <!-- 条件循环模式 -->
      <template v-else-if="initLoopConfig().type === 'condition'">
        <el-form-item label="循环条件">
          <el-input
            :model-value="initLoopConfig().condition"
            placeholder="表达式，如 {{count}} < 10"
            @update:model-value="(v: string) => updateLoopConfig({ condition: v || undefined })"
          />
        </el-form-item>
      </template>

      <!-- 计数循环模式 -->
      <template v-else-if="initLoopConfig().type === 'count'">
        <el-form-item label="起始值">
          <el-input-number
            :model-value="initLoopConfig().startValue ?? 1"
            style="width:100%"
            @update:model-value="(v: number | undefined) => updateLoopConfig({ startValue: v })"
          />
        </el-form-item>
        <el-form-item label="结束值">
          <el-input-number
            :model-value="initLoopConfig().endValue ?? 10"
            style="width:100%"
            @update:model-value="(v: number | undefined) => updateLoopConfig({ endValue: v })"
          />
        </el-form-item>
        <el-form-item label="步长">
          <el-input-number
            :model-value="initLoopConfig().step ?? 1"
            :min="1"
            style="width:100%"
            @update:model-value="(v: number | undefined) => updateLoopConfig({ step: v })"
          />
        </el-form-item>
      </template>

      <el-form-item label="最大迭代次数">
        <el-input-number
          :model-value="initLoopConfig().maxIterations"
          :min="1"
          :max="10000"
          style="width:100%"
          @update:model-value="(v: number | undefined) => updateLoopConfig({ maxIterations: v ?? 100 })"
        />
      </el-form-item>

      <el-form-item label="并发模式">
        <el-select
          :model-value="initLoopConfig().concurrency ?? 'serial'"
          style="width:100%"
          @update:model-value="(v: string) => updateLoopConfig({ concurrency: v as LoopConfig['concurrency'] })"
        >
          <el-option label="串行" value="serial" />
          <el-option label="并行" value="parallel" />
        </el-select>
      </el-form-item>

      <el-form-item v-if="initLoopConfig().concurrency === 'parallel'" label="并发上限">
        <el-input-number
          :model-value="initLoopConfig().maxConcurrency ?? 5"
          :min="1"
          :max="100"
          style="width:100%"
          @update:model-value="(v: number | undefined) => updateLoopConfig({ maxConcurrency: v })"
        />
      </el-form-item>

      <div class="wf-config__help">
        输入端口 <b>items</b> 接收数组，输出端口 <b>item</b> 每次 emit 一个元素，<b>done</b> 循环结束后触发，<b>empty</b> 空数组时触发。
      </div>
    </template>

    <!-- ── 代码执行节点 ── -->
    <template v-else-if="kind === 'code'">
      <el-divider content-position="left">代码设置</el-divider>

      <el-form-item label="语言">
        <el-select
          :model-value="initCodeConfig().language"
          style="width:100%"
          @update:model-value="(v: string) => updateCodeConfig({ language: v as CodeConfig['language'] })"
        >
          <el-option label="JavaScript" value="javascript" />
          <el-option label="Python" value="python" />
        </el-select>
      </el-form-item>

      <el-form-item label="代码">
        <el-input
          :model-value="initCodeConfig().code"
          type="textarea"
          :rows="8"
          placeholder="// 直接使用 $input, $env, $ctx, $logger 等预置变量"
          style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 12px;"
          @update:model-value="(v: string) => updateCodeConfig({ code: v })"
        />
      </el-form-item>

      <el-form-item label="超时时间 (秒)">
        <el-input-number
          :model-value="initCodeConfig().timeout"
          :min="1"
          :max="300"
          style="width:100%"
          @update:model-value="(v: number | undefined) => updateCodeConfig({ timeout: v ?? 10 })"
        />
      </el-form-item>

      <div class="wf-config__help">
        预置变量：<b>$input</b> — 上游输出数据，<b>$env</b> — 环境变量，<b>$ctx</b> — 流程上下文，<b>$logger</b> — 日志 (.info/.warn/.error)。返回值作为 result 输出，异常走 error 输出。
      </div>
    </template>

    <!-- ── 并行分支节点 ── -->
    <template v-else-if="kind === 'parallel'">
      <el-divider content-position="left">并行分支设置</el-divider>

      <!-- 分支列表 -->
      <div class="wf-config__branch-list">
        <div
          v-for="(branch, index) in initParallelConfig().branches"
          :key="index"
          class="wf-config__branch-item"
        >
          <div class="wf-config__branch-fields" style="flex:1">
            <el-input
              :model-value="branch.name"
              size="small"
              placeholder="分支名称"
              style="flex:1;min-width:60px"
              @update:model-value="(v: string) => updateParallelBranch(index, { name: v })"
            />
            <span style="font-size:11px;color:var(--color-text-tertiary);white-space:nowrap">超时</span>
            <el-input-number
              :model-value="branch.timeout"
              :min="1"
              :max="3600"
              size="small"
              style="width:72px;flex-shrink:0"
              controls-position="right"
              @update:model-value="(v: number | undefined) => updateParallelBranch(index, { timeout: v ?? 30 })"
            />
            <span style="font-size:11px;color:var(--color-text-tertiary)">秒</span>
          </div>
          <button
            class="wf-config__branch-remove"
            title="删除分支"
            :disabled="initParallelConfig().branches.length <= 1"
            @click="removeParallelBranch(index)"
          >&#10005;</button>
        </div>
      </div>

      <el-button size="small" style="margin-top:8px" @click="addParallelBranch">+ 添加分支</el-button>

      <el-form-item label="等待策略" style="margin-top:12px">
        <el-select
          :model-value="initParallelConfig().waitStrategy"
          style="width:100%"
          @update:model-value="(v: string) => updateParallelConfig({ waitStrategy: v as ParallelConfig['waitStrategy'] })"
        >
          <el-option label="全部完成" value="all" />
          <el-option label="任一完成" value="any" />
          <el-option label="前N个完成" value="first_n" />
        </el-select>
      </el-form-item>

      <el-form-item v-if="initParallelConfig().waitStrategy === 'first_n'" label="前N个数量">
        <el-input-number
          :model-value="initParallelConfig().firstN ?? 1"
          :min="1"
          :max="initParallelConfig().branches.length"
          style="width:100%"
          @update:model-value="(v: number | undefined) => updateParallelConfig({ firstN: v })"
        />
      </el-form-item>

      <el-form-item label="失败策略">
        <el-select
          :model-value="initParallelConfig().failStrategy"
          style="width:100%"
          @update:model-value="(v: string) => updateParallelConfig({ failStrategy: v as ParallelConfig['failStrategy'] })"
        >
          <el-option label="忽略失败" value="ignore" />
          <el-option label="任一失败则中止" value="any_abort" />
          <el-option label="全部失败才中止" value="all_abort" />
        </el-select>
      </el-form-item>

      <div class="wf-config__help">
        输入端口 <b>input</b> 分发给所有分支；输出 <b>merged</b>（全部完成）/<b>any</b>（任一完成）在 UI 上动态生成连接线。
      </div>
    </template>

    <!-- ── Webhook 触发节点 ── -->
    <template v-else-if="kind === 'webhook'">
      <el-divider content-position="left">Webhook 设置</el-divider>

      <el-form-item label="Webhook URL">
        <el-input
          :model-value="initWebhookConfig().url || '(自动生成)'"
          placeholder="留空自动生成：{{base_url}}/webhook/{{workflow_id}}/{{node_id}}"
          disabled
        >
          <template #append>
            <el-button size="small" @click="() => {
              const url = initWebhookConfig().url || '{{base_url}}/webhook/{{workflow_id}}/{{node_id}}'
              navigator.clipboard?.writeText(url)
            }">复制</el-button>
          </template>
        </el-input>
      </el-form-item>

      <el-form-item label="HTTP 方法">
        <el-select
          :model-value="initWebhookConfig().method"
          style="width:100%"
          @update:model-value="(v: string) => updateWebhookConfig({ method: v as WebhookConfig['method'] })"
        >
          <el-option label="POST" value="POST" />
          <el-option label="GET" value="GET" />
        </el-select>
      </el-form-item>

      <el-form-item label="验证方式">
        <el-select
          :model-value="initWebhookConfig().authType"
          style="width:100%"
          @update:model-value="(v: string) => updateWebhookConfig({ authType: v as WebhookConfig['authType'] })"
        >
          <el-option label="无" value="none" />
          <el-option label="签名校验" value="signature" />
          <el-option label="Basic Auth" value="basic" />
        </el-select>
      </el-form-item>

      <template v-if="initWebhookConfig().authType === 'signature'">
        <el-form-item label="签名密钥">
          <el-input
            :model-value="initWebhookConfig().signatureKey"
            placeholder="输入签名密钥"
            @update:model-value="(v: string) => updateWebhookConfig({ signatureKey: v || undefined })"
          />
        </el-form-item>
      </template>

      <template v-if="initWebhookConfig().authType === 'basic'">
        <el-form-item label="用户名">
          <el-input
            :model-value="initWebhookConfig().basicUser"
            placeholder="Basic Auth 用户名"
            @update:model-value="(v: string) => updateWebhookConfig({ basicUser: v || undefined })"
          />
        </el-form-item>
        <el-form-item label="密码">
          <el-input
            :model-value="initWebhookConfig().basicPass"
            type="password"
            placeholder="Basic Auth 密码"
            @update:model-value="(v: string) => updateWebhookConfig({ basicPass: v || undefined })"
          />
        </el-form-item>
      </template>

      <el-form-item label="超时时间 (分钟)">
        <el-input-number
          :model-value="initWebhookConfig().timeout"
          :min="1"
          :max="1440"
          style="width:100%"
          @update:model-value="(v: number | undefined) => updateWebhookConfig({ timeout: v ?? 30 })"
        />
      </el-form-item>

      <el-form-item label="超时后">
        <el-select
          :model-value="initWebhookConfig().timeoutAction"
          style="width:100%"
          @update:model-value="(v: string) => updateWebhookConfig({ timeoutAction: v as WebhookConfig['timeoutAction'] })"
        >
          <el-option label="走 timeout 端口" value="timeout_port" />
          <el-option label="中止流程" value="abort" />
          <el-option label="重试" value="retry" />
        </el-select>
      </el-form-item>

      <el-form-item label="响应模板">
        <el-input
          :model-value="initWebhookConfig().responseTemplate"
          type="textarea"
          :rows="4"
          placeholder='{"code": 0, "message": "ok"}'
          style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 12px;"
          @update:model-value="(v: string) => updateWebhookConfig({ responseTemplate: v })"
        />
      </el-form-item>

      <div class="wf-config__help">
        输入端口 <b>config</b> 接收请求参数，输出 <b>data</b>（回调数据）/<b>timeout</b>（超时触发）。
      </div>
    </template>

    <!-- ═══ 高级设置（所有节点通用） ═══ -->
    <el-divider content-position="left" style="margin-top:16px">高级设置</el-divider>

    <el-collapse v-model="advancedCollapse">
      <el-collapse-item title="高级设置" name="advanced">
        <!-- 3B: 执行前置条件 -->
        <div class="wf-config__advanced-section">
          <h4 class="wf-config__advanced-title">执行前置条件</h4>
          <el-form-item label="执行条件">
            <el-input
              :model-value="initAdvanced().precondition?.expression"
              placeholder="留空表示始终执行。示例：{{user_input}} != &quot;&quot;"
              @update:model-value="(v: string) => updatePrecondition({ expression: v })"
            />
          </el-form-item>
          <div class="wf-config__help" style="margin-bottom:8px">
            仅在满足条件时执行此节点。支持 <b>&#123;&#123;变量&#125;&#125;</b> 模板语法。
          </div>

          <el-form-item label="条件不满足时">
            <el-select
              :model-value="initAdvanced().precondition?.onFail ?? 'skip'"
              style="width:100%"
              @update:model-value="(v: string) => updatePrecondition({ onFail: v as 'skip' | 'abort' })"
            >
              <el-option label="跳过（走 skip 端口）" value="skip" />
              <el-option label="中止流程" value="abort" />
            </el-select>
          </el-form-item>

          <div class="wf-config__cache-row">
            <el-checkbox
              :model-value="initAdvanced().precondition?.addSkipPort ?? false"
              label="为节点添加 skip 输出端口"
              @update:model-value="(v: boolean) => updatePrecondition({ addSkipPort: v })"
            />
          </div>
        </div>

        <el-divider />

        <!-- 3A: 脚本模式统一化 -->
        <div class="wf-config__advanced-section">
          <h4 class="wf-config__advanced-title">脚本模式</h4>
          <div class="wf-config__cache-row">
            <el-checkbox
              :model-value="initAdvanced().scriptMode?.enabled ?? false"
              label="启用脚本模式"
              @update:model-value="(v: boolean) => updateScriptMode({ enabled: v })"
            />
          </div>

          <template v-if="initAdvanced().scriptMode?.enabled">
            <p class="wf-config__hint" style="margin-top:6px">
              脚本在节点执行前运行，返回值覆盖默认配置。
            </p>

            <el-form-item label="脚本语言">
              <el-select
                :model-value="initAdvanced().scriptMode?.language ?? 'javascript'"
                style="width:100%"
                @update:model-value="(v: string) => updateScriptMode({ language: v as 'javascript' | 'python' })"
              >
                <el-option label="JavaScript" value="javascript" />
                <el-option label="Python" value="python" />
              </el-select>
            </el-form-item>

            <el-form-item label="脚本内容">
              <el-input
                :model-value="initAdvanced().scriptMode?.code ?? ''"
                type="textarea"
                :rows="6"
                placeholder="return { ...$config, temperature: $input.isCreative ? 0.8 : 0.2 }"
                style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 12px;"
                @update:model-value="(v: string) => updateScriptMode({ code: v })"
              />
            </el-form-item>

            <div class="wf-config__help">
              脚本可访问：<b>$config</b>（节点配置）、<b>$input</b>（上游输出）、<b>$ctx</b>（流程上下文）。返回值作为节点实际执行参数。
            </div>
          </template>
        </div>

        <el-divider />

        <!-- 3C: 结果缓存 TTL -->
        <div class="wf-config__advanced-section">
          <h4 class="wf-config__advanced-title">结果缓存</h4>
          <div class="wf-config__cache-row">
            <el-checkbox
              :model-value="initAdvanced().cache?.enabled ?? false"
              label="启用结果缓存"
              @update:model-value="(v: boolean) => updateCache({ enabled: v })"
            />
          </div>

          <el-form-item v-if="initAdvanced().cache?.enabled" label="缓存有效期 (秒)">
            <el-input-number
              :model-value="initAdvanced().cache?.ttl ?? 300"
              :min="1"
              :max="86400"
              style="width:100%"
              @update:model-value="(v: number | undefined) => updateCache({ ttl: v ?? 300 })"
            />
          </el-form-item>

          <div class="wf-config__help">
            缓存 Key = 节点ID + 输入参数哈希。有效期内相同输入直接返回缓存结果，对 agent / knowledge_retrieval / http_request 等节点特别有用。
          </div>
        </div>
      </el-collapse-item>
    </el-collapse>

    <!-- 删除按钮 -->
    <div class="wf-config__danger-zone">
      <el-button type="danger" plain size="small" @click="emit('delete', nodeId)">
        🗑 删除此节点
      </el-button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.wf-config {
  padding: 4px 0;

  &__type-badge {
    display: inline-block;
    padding: 3px 10px;
    border-radius: 12px;
    background: var(--color-bg-tertiary);
    color: var(--color-text-secondary);
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    margin-bottom: $spacing-sm;
  }

  &__hint {
    font-size: 12px;
    color: var(--color-text-tertiary, #999);
    line-height: 1.6;
    margin: 0 0 $spacing-sm;
  }

  &__help {
    font-size: 11.5px;
    color: var(--color-text-tertiary, #999);
    line-height: 1.6;
    padding: 8px;
    background: var(--color-bg-tertiary, #f5f5f5);
    border-radius: $radius-sm;
    margin-top: $spacing-xs;
  }

  &__danger-zone {
    margin-top: $spacing-xl;
    padding-top: $spacing-md;
    border-top: 1px solid var(--color-border, #eee);
    text-align: right;
  }

  // ── 滑块行 ──
  &__slider-row {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
  }

  &__slider-value {
    font-size: 13px;
    font-weight: 600;
    color: var(--color-primary, #6366f1);
    min-width: 28px;
    text-align: right;
  }

  // ── 继承自智能体的提示 ──
  &__inherited {
    font-size: 11px;
    color: var(--color-text-tertiary, #999);
  }

  &__inherited-hint {
    font-size: 11px;
    color: var(--color-text-tertiary, #999);
    line-height: 1.5;
    padding: 4px 0;
    font-style: italic;
  }

  // ── 条件分支列表 ──
  &__branch-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  &__branch-item {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 8px;
    border: 1px solid var(--color-border, #e2e8f0);
    border-radius: $radius-sm;
    background: var(--color-bg-elevated, #fafafa);
    transition: border-color 0.12s;

    &:hover {
      border-color: var(--color-primary, #6366f1);
    }

    &.is-default {
      background: var(--color-bg-tertiary, #f5f5f5);
      border-style: dashed;
    }
  }

  &__branch-sort {
    display: flex;
    flex-direction: column;
    gap: 2px;
    flex-shrink: 0;
  }

  &__sort-btn {
    width: 20px;
    height: 18px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 1px solid var(--color-border, #e2e8f0);
    border-radius: 3px;
    background: var(--color-bg-elevated, #fff);
    cursor: pointer;
    font-size: 9px;
    color: var(--color-text-secondary);
    padding: 0;
    line-height: 1;
    transition: all 0.12s;

    &:hover:not(:disabled) {
      color: var(--color-primary, #6366f1);
      border-color: var(--color-primary, #6366f1);
    }

    &:disabled {
      opacity: 0.3;
      cursor: not-allowed;
    }
  }

  &__branch-fields {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 4px;
    flex-wrap: wrap;
    min-width: 0;
  }

  &__branch-default-label {
    font-size: 12px;
    font-weight: 600;
    color: var(--color-text-secondary);
    width: 90px;
    flex-shrink: 0;
    text-align: center;
  }

  &__branch-remove {
    width: 22px;
    height: 22px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 1px solid var(--color-border, #e2e8f0);
    border-radius: 4px;
    background: transparent;
    cursor: pointer;
    font-size: 11px;
    color: var(--color-text-secondary);
    flex-shrink: 0;
    transition: all 0.12s;

    &:hover {
      background: #ef4444;
      border-color: #ef4444;
      color: #fff;
    }
  }

  // ── 缓存行 ──
  &__cache-row {
    padding: 4px 0;
  }

  // ── 高级设置 ──
  &__advanced-section {
    padding: 4px 0;
  }

  &__advanced-title {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--color-text-secondary);
    margin: 0 0 6px;
  }
}
</style>
