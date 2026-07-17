<script setup lang="ts">
/**
 * WorkflowChatSidebar — 聊天式测试对话侧边栏。
 * 替代原来的输入侧边栏：点击"测试运行"后立刻弹出，
 * 用户发送消息后触发工作流执行，结果回显在气泡中。
 */
import { ref, watch, nextTick } from 'vue'

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
}

const props = defineProps<{
  visible: boolean
  messages: ChatMessage[]
  loading: boolean
  running: boolean
}>()

const emit = defineEmits<{
  send: [text: string]
  stop: []
  close: []
}>()

const inputText = ref('')
const textareaRef = ref<HTMLTextAreaElement>()
const messagesWrap = ref<HTMLElement>()

// 打开时聚焦输入框，关闭时清空输入
watch(() => props.visible, (val) => {
  if (val) {
    inputText.value = ''
    nextTick(() => textareaRef.value?.focus())
  }
})

// 新消息到达时滚动到底部
watch(
  () => props.messages.length,
  () => nextTick(() => {
    if (messagesWrap.value) {
      messagesWrap.value.scrollTop = messagesWrap.value.scrollHeight
    }
  }),
)

function handleSend() {
  const text = inputText.value.trim()
  if (!text || props.loading || props.running) return
  emit('send', text)
  inputText.value = ''
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    handleSend()
  }
}
</script>

<template>
  <Transition name="slide-in-right">
    <aside v-if="visible" class="wf-chat-sidebar">
      <!-- 头部 -->
      <div class="wf-chat-sidebar__header">
        <h3>测试对话</h3>
        <button
          class="wf-chat-sidebar__close"
          title="关闭"
          @click="emit('close')"
        >&times;</button>
      </div>

      <!-- 消息区域 -->
      <div ref="messagesWrap" class="wf-chat-sidebar__messages">
        <!-- 空状态 -->
        <div v-if="messages.length === 0 && !loading" class="wf-chat-sidebar__empty">
          <p>输入消息并发送，启动工作流测试</p>
        </div>

        <!-- 消息气泡 -->
        <div
          v-for="(msg, idx) in messages"
          :key="idx"
          class="wf-chat-sidebar__msg"
          :class="`wf-chat-sidebar__msg--${msg.role}`"
        >
          <div class="wf-chat-sidebar__bubble">
            <pre v-if="msg.role === 'assistant'" class="wf-chat-sidebar__content">{{ msg.content }}</pre>
            <span v-else class="wf-chat-sidebar__content">{{ msg.content }}</span>
          </div>
        </div>

        <!-- loading 状态 -->
        <div v-if="loading" class="wf-chat-sidebar__msg wf-chat-sidebar__msg--assistant">
          <div class="wf-chat-sidebar__bubble">
            <span class="wf-chat-sidebar__thinking">执行中...</span>
          </div>
        </div>
      </div>

      <!-- 底部输入区 -->
      <div class="wf-chat-sidebar__footer">
        <textarea
          ref="textareaRef"
          v-model="inputText"
          class="wf-chat-sidebar__input"
          placeholder="输入消息，例如「深圳今天天气如何」..."
          :disabled="loading || running"
          @keydown="handleKeydown"
        ></textarea>
        <div class="wf-chat-sidebar__actions">
          <el-button
            v-if="running"
            size="small"
            type="danger"
            plain
            @click="emit('stop')"
          >
            ⏹ 停止
          </el-button>
          <el-button
            size="small"
            type="primary"
            :disabled="!inputText.trim() || loading || running"
            :loading="loading"
            @click="handleSend"
          >
            发送
          </el-button>
        </div>
      </div>
    </aside>
  </Transition>
</template>

<style lang="scss" scoped>
.wf-chat-sidebar {
  position: absolute;
  top: 0;
  right: 0;
  width: 440px;
  max-width: 44vw;
  height: 100%;
  background: #fff;
  border-left: 1px solid #e2e8f0;
  box-shadow: -4px 0 24px rgba(0, 0, 0, 0.08);
  z-index: 50;
  display: flex;
  flex-direction: column;

  // ── 头部 ──
  &__header {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px 12px;
    border-bottom: 1px solid #f1f5f9;

    h3 {
      margin: 0;
      font-size: 15px;
      font-weight: 600;
      color: #1e293b;
    }
  }

  &__close {
    width: 28px;
    height: 28px;
    border: none;
    border-radius: 6px;
    background: transparent;
    font-size: 20px;
    color: #94a3b8;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.12s;

    &:hover {
      background: #f1f5f9;
      color: #475569;
    }
  }

  // ── 消息区域 ──
  &__messages {
    flex: 1;
    overflow-y: auto;
    padding: 16px 20px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  &__empty {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;

    p {
      color: #94a3b8;
      font-size: 13px;
    }
  }

  // ── 消息气泡 ──
  &__msg {
    display: flex;
    max-width: 88%;

    &--user {
      align-self: flex-end;

      .wf-chat-sidebar__bubble {
        background: #7c3aed;
        color: #fff;
        border-radius: 14px 14px 4px 14px;
      }
    }

    &--assistant {
      align-self: flex-start;

      .wf-chat-sidebar__bubble {
        background: #f1f5f9;
        color: #1e293b;
        border-radius: 14px 14px 14px 4px;
      }
    }

    &--system {
      align-self: center;
      max-width: 100%;

      .wf-chat-sidebar__bubble {
        background: #fef3c7;
        color: #92400e;
        border-radius: 8px;
        font-size: 12px;
      }
    }
  }

  &__bubble {
    padding: 10px 14px;
    font-size: 13.5px;
    line-height: 1.55;
    word-break: break-word;
  }

  &__content {
    white-space: pre-wrap;
    margin: 0;

    &pre {
      font-family: inherit;
      font-size: 13.5px;
      line-height: 1.55;
    }
  }

  &__thinking {
    color: #94a3b8;
    font-style: italic;
    animation: pulse 1.2s ease-in-out infinite;
  }

  // ── 底部输入区 ──
  &__footer {
    flex-shrink: 0;
    padding: 12px 20px 16px;
    border-top: 1px solid #f1f5f9;
  }

  &__input {
    width: 100%;
    min-height: 44px;
    max-height: 100px;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 10px 12px;
    font-size: 13.5px;
    font-family: inherit;
    resize: none;
    outline: none;
    transition: border-color 0.15s;

    &:focus {
      border-color: #7c3aed;
    }

    &:disabled {
      background: #f8fafc;
      color: #94a3b8;
    }
  }

  &__actions {
    display: flex;
    gap: 8px;
    justify-content: flex-end;
    margin-top: 10px;
  }
}

// ── 滑入动画 ──
.slide-in-right-enter-active,
.slide-in-right-leave-active {
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}
.slide-in-right-enter-from,
.slide-in-right-leave-to {
  transform: translateX(100%);
}

@keyframes pulse {
  0%, 100% { opacity: 0.4; }
  50% { opacity: 1; }
}
</style>
