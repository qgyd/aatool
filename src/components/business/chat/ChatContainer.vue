<script setup lang="ts">
import type { ChatMessage as ChatMessageType } from '@/types/chat'
import ChatMessage from './ChatMessage.vue'
import ChatThinking from './ChatThinking.vue'
import ChatInput from './ChatInput.vue'
import { useChatScroll } from '@/hooks/useChatScroll'

defineProps<{
  messages: ChatMessageType[]
  isStreaming?: boolean
  disabled?: boolean
}>()

defineEmits<{
  send: [content: string]
  stop: []
}>()

const { containerRef, scrollToBottom } = useChatScroll()
</script>

<template>
  <div class="chat-container">
    <div ref="containerRef" class="chat-container__messages" @scroll="scrollToBottom">
      <ChatMessage v-for="msg in messages" :key="msg.id" :message="msg" />
      <ChatThinking v-if="isStreaming" />
    </div>
    <ChatInput
      :disabled="disabled"
      :is-streaming="isStreaming"
      @send="content => $emit('send', content)"
      @stop="$emit('stop')"
    />
  </div>
</template>

<style lang="scss" scoped>
.chat-container {
  display: flex;
  flex-direction: column;
  height: 100%;

  &__messages {
    flex: 1;
    overflow-y: auto;
    padding: $spacing-lg;
    @include custom-scrollbar;
  }
}
</style>
