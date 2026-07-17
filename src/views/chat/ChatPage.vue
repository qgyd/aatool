<script setup lang="ts">
import { ref, computed, onMounted, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useChatStore } from '@/stores/useChatStore'
import { useModelStore } from '@/stores/useModelStore'
import { useChatStream } from '@/composables/useChatStream'
import { useConfirm } from '@/hooks/useConfirm'
import { useMessage } from '@/hooks/useMessage'
import { generateUUID } from '@/utils/uuid'
import AppEmpty from '@common/AppEmpty.vue'
import ChatSessionList from '@/components/business/chat/ChatSessionList.vue'
import ChatInput from '@/components/business/chat/ChatInput.vue'
import ChatMessage from '@/components/business/chat/ChatMessage.vue'
import ChatThinking from '@/components/business/chat/ChatThinking.vue'
import ChatToolbar from '@/components/business/chat/ChatToolbar.vue'
import type { ChatMessage as ChatMessageType, ChatAttachment } from '@/types/chat'
import type { MessageReference } from '@/types/chat'

const route = useRoute()
const router = useRouter()
const store = useChatStore()
const modelStore = useModelStore()
const { confirm } = useConfirm()
const { success, error } = useMessage()
const { isStreaming, streamGenerate, stop } = useChatStream()

const messagesContainerRef = ref<HTMLElement | null>(null)
const sending = ref(false)
const selectedModelId = ref<string | null>(null)
const showThinking = ref(false)

const currentMessages = computed(() => {
  if (!store.activeSessionId) return []
  return store.messages.get(store.activeSessionId) || []
})

const activeModelName = computed(() => {
  if (selectedModelId.value) {
    const m = modelStore.list.find(item => item.id === selectedModelId.value)
    return m?.name || '未选择'
  }
  const def = modelStore.list.find(m => m.isDefault)
  return def?.name || '未配置模型'
})

onMounted(async () => {
  try { await Promise.all([store.fetchSessions(), modelStore.fetchList()]) }
  catch (e) { console.warn('[ChatPage] 数据加载失败:', e) }
  const sessionId = route.params.sessionId as string | undefined
  if (sessionId) { store.setActiveSession(sessionId); try { await store.fetchMessages(sessionId); scrollToBottom(false) } catch {} }
})

watch(() => route.params.sessionId, async (newId) => {
  if (newId && typeof newId === 'string') {
    store.setActiveSession(newId); await store.fetchMessages(newId); scrollToBottom(false)
  }
})

function scrollToBottom(smooth = true) {
  nextTick(() => { const el = messagesContainerRef.value; if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'instant' }) })
}

async function handleSelectSession(id: string) { store.setActiveSession(id); await store.fetchMessages(id); router.push(`/chat/${id}`); scrollToBottom(false) }
async function handleNewChat() { const id = generateUUID(); const session = await store.createSession(id); if (session) router.push(`/chat/${session.id}`) }
async function handleRename(id: string) {
  const s = store.sessions.find(s => s.id === id); if (!s) return
  const t = prompt('新名称', s.title); if (t && t.trim() && t !== s.title) { await store.renameSession(id, t.trim()); success('已重命名') }
}
async function handleDeleteSession(id: string) {
  const s = store.sessions.find(s => s.id === id); if (!s) return
  const ok = await confirm(`删除「${s.title}」？`, '删除对话', { type: 'error' }); if (!ok) return
  await store.deleteSession(id)
  if (store.activeSessionId === id) { store.setActiveSession(null); router.push('/chat') }
  success('已删除')
}
async function handleTogglePin(id: string) { store.togglePin(id); const s = store.sessions.find(s => s.id === id); success(s?.isPinned ? '已置顶' : '已取消置顶') }

/** 搜索结果点击：跳转到对应会话 */
async function handleSearchSelect(result: { sessionId: string }) {
  store.setActiveSession(result.sessionId)
  await store.fetchMessages(result.sessionId)
  router.push(`/chat/${result.sessionId}`)
  scrollToBottom(false)
}

/** 添加用户消息和 AI 占位消息 */
function addMessages(sessionId: string, userContent: string, attachments: ChatAttachment[]): ChatMessageType {
  const userMsg: ChatMessageType = { id: generateUUID(), sessionId, role: 'user', content: userContent, tokensUsed: 0, metadata: {}, attachments: attachments.length > 0 ? attachments : undefined, createdAt: new Date().toISOString() }
  const msgs = store.messages.get(sessionId) || []; msgs.push(userMsg); store.messages.set(sessionId, [...msgs])

  let modelName = 'AI'
  if (selectedModelId.value) { const m = modelStore.list.find(x => x.id === selectedModelId.value); if (m) modelName = m.name }
  else { const d = modelStore.list.find(x => x.isDefault); if (d) modelName = d.name }

  const aiMsg: ChatMessageType = { id: generateUUID(), sessionId, role: 'assistant', content: '', thinkingContent: '', tokensUsed: 0, metadata: { model: modelName }, createdAt: new Date().toISOString() }
  ;(aiMsg as ChatMessageType & { thinkingEnabled?: boolean }).thinkingEnabled = showThinking.value
  const updated = store.messages.get(sessionId) || []; updated.push(aiMsg); store.messages.set(sessionId, [...updated])
  return aiMsg
}

/** 更新 AI 消息内容 */
function updateAiMessage(sessionId: string, aiMsgId: string, content: string, thinking?: string) {
  const msgs = store.messages.get(sessionId); const aiMsg = msgs?.find(m => m.id === aiMsgId)
  if (aiMsg) { aiMsg.content = content; if (thinking !== undefined) (aiMsg as ChatMessageType & { thinkingContent?: string }).thinkingContent = thinking }
  scrollToBottom()
}

/** 设置 AI 消息的引用来源 */
function setMessageReferences(sessionId: string, aiMsgId: string, references: MessageReference[]) {
  const msgs = store.messages.get(sessionId); const aiMsg = msgs?.find(m => m.id === aiMsgId)
  if (aiMsg && references.length > 0) { aiMsg.metadata = { ...aiMsg.metadata, references } }
}

async function handleSend(content: string, attachments: ChatAttachment[] = []) {
  const isNewSession = !store.activeSessionId
  let sessionId = store.activeSessionId
  if (isNewSession) { sessionId = generateUUID(); if (!store.messages.has(sessionId)) store.messages.set(sessionId, []); store.setActiveSession(sessionId) }
  sessionId = sessionId!

  const aiMsg = addMessages(sessionId, content, attachments)
  const aiMsgId = aiMsg.id

  sending.value = true
  scrollToBottom()

  const history = (store.messages.get(sessionId) || []).slice(0, -2)
    .map(m => ({ role: m.role as 'user' | 'assistant', content: m.content }))

  let requestFailed = false
  await streamGenerate(sessionId, content, {
    selectedModelId: selectedModelId.value,
    attachments,
    enableReasoning: showThinking.value,
    history,
    onChunk: (chunk) => {
      if (chunk.type === 'content') {
        const msgs = store.messages.get(sessionId!)
        const aiMsgRef = msgs?.find(m => m.id === aiMsgId)
        if (aiMsgRef) aiMsgRef.content = (aiMsgRef.content || '') + chunk.text
        scrollToBottom()
      } else if (chunk.type === 'thinking') {
        const msgs = store.messages.get(sessionId!)
        const aiMsgRef = msgs?.find(m => m.id === aiMsgId)
        if (aiMsgRef) (aiMsgRef as ChatMessageType & { thinkingContent?: string }).thinkingContent = ((aiMsgRef as ChatMessageType & { thinkingContent?: string }).thinkingContent || '') + chunk.text
      } else if (chunk.type === 'error') { requestFailed = true; updateAiMessage(sessionId!, aiMsgId, `❌ ${chunk.text}`) }
    },
    onDone: (fullContent, fullThinking, references) => {
      if (!requestFailed) { updateAiMessage(sessionId!, aiMsgId, fullContent, fullThinking); setMessageReferences(sessionId!, aiMsgId, references) }
    },
  })

  sending.value = false
  scrollToBottom()

  if (!requestFailed) {
    if (isNewSession) { const session = await store.createSession(sessionId, content.slice(0, 20)); if (session) router.push(`/chat/${session.id}`) }
    await store.persistMessages(sessionId, store.messages.get(sessionId) || [])
  } else if (isNewSession) { error('请求失败，消息仅保留在本地') }
}

function handleStop() { stop(); sending.value = false }

async function handleClear() {
  const ok = await confirm('清空当前对话？', '清空对话', { type: 'warning' })
  if (ok && store.activeSessionId) { store.messages.set(store.activeSessionId, []); success('已清空') }
}

async function handleRegenerate(aiMsgId: string) {
  const sessionId = store.activeSessionId; if (!sessionId) return
  const msgs = store.messages.get(sessionId) || []
  const aiIdx = msgs.findIndex(m => m.id === aiMsgId); if (aiIdx <= 0) return
  const userMsg = msgs[aiIdx - 1]; if (userMsg?.role !== 'user') return

  msgs.splice(aiIdx, 1); store.messages.set(sessionId, [...msgs])
  const userContent = userMsg.content
  const userAttachments = userMsg.attachments || []
  const aiMsg = addMessages(sessionId, userContent, userAttachments)
  const newAiMsgId = aiMsg.id

  sending.value = true; scrollToBottom()

  const history = (store.messages.get(sessionId) || []).slice(0, -2)
    .map(m => ({ role: m.role as 'user' | 'assistant', content: m.content }))

  await streamGenerate(sessionId, userContent, {
    selectedModelId: selectedModelId.value,
    attachments: userAttachments,
    enableReasoning: showThinking.value,
    history,
    onChunk: (chunk) => {
      if (chunk.type === 'content') {
        const msgs = store.messages.get(sessionId)
        const aiMsgRef = msgs?.find(m => m.id === newAiMsgId)
        if (aiMsgRef) aiMsgRef.content = (aiMsgRef.content || '') + chunk.text
        scrollToBottom()
      } else if (chunk.type === 'thinking') {
        const msgs = store.messages.get(sessionId)
        const aiMsgRef = msgs?.find(m => m.id === newAiMsgId)
        if (aiMsgRef) (aiMsgRef as ChatMessageType & { thinkingContent?: string }).thinkingContent = ((aiMsgRef as ChatMessageType & { thinkingContent?: string }).thinkingContent || '') + chunk.text
      } else if (chunk.type === 'error') { const m = store.messages.get(sessionId)?.find(x => x.id === newAiMsgId); if (m) m.content = `❌ ${chunk.text}` }
    },
    onDone: (fullContent, fullThinking, references) => {
      updateAiMessage(sessionId, newAiMsgId, fullContent, fullThinking)
      setMessageReferences(sessionId, newAiMsgId, references)
    },
  })

  sending.value = false; scrollToBottom()
  await store.persistMessages(sessionId, store.messages.get(sessionId) || [])
}

function handleExport() {
  const msgs = currentMessages.value
  if (!msgs.length) { error('没有可导出的内容'); return }
  const text = msgs.map(m => `[${m.role === 'user' ? '用户' : 'AI'}]: ${m.content}`).join('\n\n')
  const blob = new Blob([text], { type: 'text/plain' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a'); a.href = url; a.download = `chat-${store.activeSessionId?.slice(0, 8)}.txt`; a.click()
  URL.revokeObjectURL(url); success('已导出')
}
</script>

<template>
  <div class="chat-page">
    <aside class="chat-page__sidebar">
      <div class="chat-page__sidebar-header">
        <span>对话列表</span>
        <el-button size="small" :icon="'Plus'" circle @click="handleNewChat" />
      </div>
      <ChatSessionList :sessions="store.sessions" :active-id="store.activeSessionId" :loading="false"
        @select="handleSelectSession" @rename="handleRename" @delete="handleDeleteSession" @toggle-pin="handleTogglePin" @search-select="handleSearchSelect" />
    </aside>

    <main class="chat-page__main">
      <ChatToolbar v-if="store.activeSessionId" show-clear show-export show-new-chat
        @clear="handleClear" @export="handleExport" @new-chat="handleNewChat">
        <el-select v-model="selectedModelId" placeholder="选择模型" size="small" style="width:180px" clearable>
          <el-option v-for="m in modelStore.list" :key="m.id" :label="m.name" :value="m.id">
            <span>{{ m.name }}</span>
            <el-tag v-if="m.isDefault" size="small" type="success" style="margin-left:8px">默认</el-tag>
          </el-option>
        </el-select>
      </ChatToolbar>

      <div ref="messagesContainerRef" class="chat-page__messages" @scroll.passive>
        <AppEmpty v-if="!store.activeSessionId" description="输入消息开始新对话" :image-size="60" />
        <ChatMessage v-for="msg in currentMessages" :key="msg.id" :message="msg" @regenerate="handleRegenerate" />
        <ChatThinking v-if="isStreaming" />
      </div>

      <ChatInput :disabled="sending" :is-streaming="isStreaming"
        placeholder="输入消息，Enter 发送，Shift+Enter 换行..."
        @send="(content: string, attachments?: ChatAttachment[]) => handleSend(content, attachments || [])"
        @stop="handleStop" />

      <div class="chat-page__model-bar">
        <el-icon :size="14" color="#6366F1"><Cpu /></el-icon>
        <span class="chat-page__model-bar-name">{{ activeModelName }}</span>
        <el-select v-model="selectedModelId" placeholder="切换" size="small" style="width:140px" clearable>
          <el-option v-for="m in modelStore.activeModels" :key="m.id" :label="m.name" :value="m.id">
            <span>{{ m.name }}</span>
            <el-tag v-if="m.isDefault" size="small" type="success" style="margin-left:8px">默认</el-tag>
          </el-option>
        </el-select>
        <el-divider direction="vertical" />
        <el-tooltip content="开启后 AI 进行深度思考并展示推理链，关闭则为简洁快速回复" placement="top">
          <el-switch v-model="showThinking" size="small" active-text="🧠" inactive-text="🧠" inline-prompt />
        </el-tooltip>
      </div>
    </main>
  </div>
</template>

<style lang="scss" scoped>
.chat-page {
  display: flex; height: 100%; border: 1px solid var(--color-border); border-radius: $radius-md; overflow: hidden; background-color: var(--color-bg-base);
  &__sidebar { width: 260px; flex-shrink: 0; border-right: 1px solid var(--color-border); background-color: var(--color-bg-secondary); display: flex; flex-direction: column;
    &-header { @include flex-between; padding: $spacing-md; border-bottom: 1px solid var(--color-border); font-weight: $font-weight-semibold; font-size: $font-size-sm; }
  }
  &__main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
  &__messages { flex: 1; overflow-y: auto; padding: $spacing-lg; @include custom-scrollbar; }
  &__model-bar { @include flex-center; gap: $spacing-sm; padding: $spacing-sm $spacing-md; border-top: 1px solid var(--color-border-light); background-color: var(--color-bg-secondary); font-size: $font-size-sm;
    &-name { color: var(--color-text-primary); font-weight: $font-weight-medium; min-width: 60px; @include text-ellipsis; }
  }
}
</style>
