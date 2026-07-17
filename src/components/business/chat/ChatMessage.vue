<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import type { ChatMessage as ChatMessageType } from '@/types/chat'
import { isUserMessage } from '@/types/chat'
import AppMarkdown from '@common/AppMarkdown.vue'
import { useClipboard } from '@/hooks/useClipboard'
import { useMessage } from '@/hooks/useMessage'
import { CopyDocument, Check, Refresh, Link as LinkIcon } from '@element-plus/icons-vue'

const props = defineProps<{
  message: ChatMessageType
}>()

const emit = defineEmits<{
  regenerate: [messageId: string]
}>()

const { copy, copied } = useClipboard()
const { success, info } = useMessage()
const thinkingOpen = ref(true)
const showReferences = ref(false)
const hasThinking = computed(() => !!(props.message as any).thinkingContent)
const hasReferences = computed(() => !!(props.message.metadata?.references && props.message.metadata.references.length > 0))
const hasAttachments = computed(() => !!(props.message.attachments && props.message.attachments.length > 0))

watch(() => props.message.content, (val) => {
  if (val && val.length > 0) thinkingOpen.value = false
})

async function handleCopy() {
  await copy(props.message.content)
  success('已复制')
}

function handleRegenerateClick() {
  info('正在重新生成...')
  emit('regenerate', props.message.id)
}
</script>

<template>
  <div class="chat-message" :class="`chat-message--${message.role}`">
    <!-- 消息附件（图片） -->
    <div v-if="hasAttachments && isUserMessage(message)" class="chat-message__attachments">
      <img
        v-for="(att, index) in message.attachments"
        :key="index"
        :src="`data:${att.mimeType};base64,${att.base64}`"
        :alt="att.name || 'image'"
        class="chat-message__attachment-img"
        @click="() => {}"
      />
    </div>

    <!-- 思考链 -->
    <div
      v-if="!isUserMessage(message) && (message as any).thinkingEnabled && hasThinking"
      class="chat-message__thinking"
      :class="{ 'chat-message__thinking--open': thinkingOpen }"
    >
      <div class="chat-message__thinking-header" @click="thinkingOpen = !thinkingOpen">
        <span class="chat-message__thinking-dot" />
        <span>思考过程</span>
        <span class="chat-message__thinking-arrow" :class="{ 'is-open': thinkingOpen }">▾</span>
      </div>
      <div v-if="thinkingOpen" class="chat-message__thinking-body">
        {{ (message as any).thinkingContent }}
      </div>
    </div>

    <!-- 正文 -->
    <div class="chat-message__bubble">
      <AppMarkdown v-if="!isUserMessage(message)" :source="message.content" />
      <span v-else>{{ message.content }}</span>
    </div>

    <!-- 引用来源 -->
    <div v-if="hasReferences" class="chat-message__references">
      <div class="chat-message__references-header" @click="showReferences = !showReferences">
        <el-icon :size="12"><LinkIcon /></el-icon>
        <span>引用来源 ({{ message.metadata!.references!.length }})</span>
        <span class="chat-message__references-arrow" :class="{ 'is-open': showReferences }">▾</span>
      </div>
      <div v-if="showReferences" class="chat-message__references-list">
        <div
          v-for="(ref, index) in message.metadata!.references"
          :key="index"
          class="chat-message__reference-item"
        >
          <div class="chat-message__reference-title">
            <span class="chat-message__reference-index">{{ index + 1 }}</span>
            {{ ref.documentTitle }}
          </div>
          <div class="chat-message__reference-content">{{ ref.content }}</div>
          <div class="chat-message__reference-score">相关度: {{ (ref.score * 100).toFixed(1) }}%</div>
        </div>
      </div>
    </div>

    <!-- 消息操作按钮 -->
    <div v-if="message.content" class="chat-message__actions">
      <el-tooltip content="复制" placement="bottom">
        <button class="chat-message__action-btn" @click="handleCopy">
          <el-icon :size="14"><component :is="copied ? Check : CopyDocument" /></el-icon>
        </button>
      </el-tooltip>
      <el-tooltip v-if="!isUserMessage(message)" content="重新生成" placement="bottom">
        <button class="chat-message__action-btn" @click="handleRegenerateClick()">
          <el-icon :size="14"><Refresh /></el-icon>
        </button>
      </el-tooltip>
    </div>

    <div class="chat-message__meta">
      <span>{{ message.content.length }} 字</span>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.chat-message {
  display: flex;
  flex-direction: column;
  margin-bottom: $spacing-md;

  &--user {
    align-items: flex-end;
    .chat-message__bubble {
      background-color: $color-primary;
      color: white;
      border-radius: $radius-md $radius-md 4px $radius-md;
    }
  }

  &--assistant {
    align-items: flex-start;
    .chat-message__bubble {
      background-color: var(--color-bg-tertiary);
      border-radius: $radius-md $radius-md $radius-md 4px;
    }
  }

  &__attachments {
    display: flex;
    gap: $spacing-sm;
    margin-bottom: $spacing-sm;
    flex-wrap: wrap;
    justify-content: flex-end;
    max-width: 75%;
  }

  &__attachment-img {
    max-width: 200px;
    max-height: 200px;
    border-radius: $radius-base;
    border: 1px solid var(--color-border);
    cursor: pointer;
    transition: transform 0.15s;
    &:hover { transform: scale(1.02); }
  }

  &__thinking {
    max-width: 80%;
    margin-bottom: 6px;
    border-radius: $radius-base;
    background-color: var(--color-bg-tertiary);
    border: 1px solid var(--color-border-light);
    overflow: hidden;
    transition: all 0.2s;
    font-size: $font-size-xs;

    &--open { border-color: var(--color-border); }

    &-header {
      @include flex-center;
      justify-content: flex-start;
      gap: 6px;
      padding: 5px 10px;
      color: var(--color-text-tertiary);
      cursor: pointer;
      user-select: none;
      &:hover { color: var(--color-text-secondary); }
    }

    &-dot {
      width: 6px; height: 6px;
      border-radius: 50%;
      background-color: var(--color-text-tertiary);
      animation: think-pulse 1.2s infinite;
      flex-shrink: 0;
    }

    &-arrow {
      margin-left: auto;
      font-size: 10px;
      transition: transform 0.2s;
      &.is-open { transform: rotate(180deg); }
    }

    &-body {
      padding: 6px 10px 10px;
      color: var(--color-text-tertiary);
      line-height: $line-height-relaxed;
      white-space: pre-wrap;
      border-top: 1px solid var(--color-border-light);
      max-height: 240px;
      overflow-y: auto;
      @include custom-scrollbar(4px, transparent, var(--color-border-light));
    }
  }

  &__bubble {
    max-width: 75%;
    padding: $spacing-sm $spacing-md;
    line-height: $line-height-relaxed;
  }

  &__references {
    max-width: 75%;
    margin-top: 6px;
    border-radius: $radius-base;
    border: 1px solid var(--color-border-light);
    overflow: hidden;
    font-size: $font-size-xs;

    &-header {
      @include flex-center;
      justify-content: flex-start;
      gap: 4px;
      padding: 4px 8px;
      color: var(--color-text-tertiary);
      cursor: pointer;
      user-select: none;
      background-color: var(--color-bg-secondary);
      &:hover { color: var(--color-text-secondary); }
    }

    &-arrow {
      margin-left: auto;
      transition: transform 0.2s;
      &.is-open { transform: rotate(180deg); }
    }

    &-list {
      max-height: 200px;
      overflow-y: auto;
      @include custom-scrollbar(4px, transparent, var(--color-border-light));
    }
  }

  &__reference-item {
    padding: 6px 8px;
    border-bottom: 1px solid var(--color-border-light);
    &:last-child { border-bottom: none; }
  }

  &__reference-title {
    @include flex-center;
    justify-content: flex-start;
    gap: 4px;
    font-weight: $font-weight-medium;
    color: var(--color-text-secondary);
    margin-bottom: 2px;
  }

  &__reference-index {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: rgba($color-primary, 0.1);
    color: $color-primary;
    font-size: 10px;
    flex-shrink: 0;
  }

  &__reference-content {
    color: var(--color-text-tertiary);
    line-height: 1.5;
    margin-bottom: 2px;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  &__reference-score {
    color: var(--color-text-tertiary);
    font-size: 10px;
  }

  &__actions {
    display: inline-flex;
    gap: 0;
    margin-top: 4px;
    border: 1px solid var(--color-border-light);
    border-radius: 6px;
    overflow: hidden;
    background: var(--color-bg-base);
  }

  &__action-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 26px;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--color-text-tertiary);
    cursor: pointer;
    transition: color 0.15s, background 0.15s;

    &:hover {
      color: $color-primary;
      background: rgba($color-primary, 0.08);
    }

    &:active {
      background: rgba($color-primary, 0.14);
    }

    & + & {
      border-left: 1px solid var(--color-border-light);
    }
  }

  &__meta {
    font-size: $font-size-xs;
    color: var(--color-text-tertiary);
    margin-top: 2px;
    padding: 0 $spacing-sm;
  }
}

@keyframes think-pulse {
  0%, 100% { opacity: 0.3; }
  50% { opacity: 1; }
}
</style>
