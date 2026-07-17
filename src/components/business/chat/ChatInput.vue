<script setup lang="ts">
import { ref } from 'vue'
import type { ChatAttachment } from '@/types/chat'
import { Picture, Upload, Close } from '@element-plus/icons-vue'

const props = defineProps<{
  disabled?: boolean
  isStreaming?: boolean
  placeholder?: string
}>()

const emit = defineEmits<{
  send: [content: string, attachments?: ChatAttachment[]]
  stop: []
  attach: [files: File[]]
}>()

const inputText = ref('')
const attachments = ref<ChatAttachment[]>([])
const dragOver = ref(false)

/** 处理文件列表，将图片转为 base64 ChatAttachment */
async function processFiles(files: File[]) {
  const imageFiles = files.filter(f => f.type.startsWith('image/'))
  for (const file of imageFiles) {
    const base64 = await fileToBase64(file)
    attachments.value.push({
      type: 'image',
      base64,
      mimeType: file.type,
      size: file.size,
      name: file.name,
    })
  }
}

/** 读取文件为 base64 字符串 */
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result as string
      // 去除 data:image/png;base64, 前缀
      const base64 = result.split(',')[1] || ''
      resolve(base64)
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

function removeAttachment(index: number) {
  attachments.value.splice(index, 1)
}

function handleSend() {
  const text = inputText.value.trim()
  if ((!text && attachments.value.length === 0) || props.disabled) return
  emit('send', text, attachments.value.length > 0 ? attachments.value : undefined)
  inputText.value = ''
  attachments.value = []
}

function handleKeydown(e: Event) {
  const ke = e as KeyboardEvent
  if (ke.key === 'Enter' && !ke.shiftKey) {
    ke.preventDefault()
    handleSend()
  }
}

/** 文件选择 */
function handleFileSelect(event: Event) {
  const target = event.target as HTMLInputElement
  if (target.files && target.files.length > 0) {
    processFiles(Array.from(target.files))
    emit('attach', Array.from(target.files))
    target.value = ''
  }
}

/** 截图粘贴 */
function handlePaste(event: ClipboardEvent) {
  const items = event.clipboardData?.items
  if (!items) return

  const imageFiles: File[] = []
  for (const item of items) {
    if (item.type.startsWith('image/')) {
      const file = item.getAsFile()
      if (file) imageFiles.push(file)
    }
  }

  if (imageFiles.length > 0) {
    processFiles(imageFiles)
    emit('attach', imageFiles)
  }
}

/** 拖拽上传 */
function handleDrop(event: DragEvent) {
  event.preventDefault()
  dragOver.value = false
  const files = event.dataTransfer?.files
  if (files && files.length > 0) {
    processFiles(Array.from(files))
    emit('attach', Array.from(files))
  }
}

function handleDragOver(event: DragEvent) {
  event.preventDefault()
  dragOver.value = true
}

function handleDragLeave() {
  dragOver.value = false
}
</script>

<template>
  <div class="chat-input" :class="{ 'chat-input--dragover': dragOver }" @drop="handleDrop" @dragover="handleDragOver" @dragleave="handleDragLeave">
    <!-- 图片预览区 -->
    <div v-if="attachments.length > 0" class="chat-input__attachments">
      <div v-for="(att, index) in attachments" :key="index" class="chat-input__attachment-item">
        <img :src="`data:${att.mimeType};base64,${att.base64}`" :alt="att.name || 'image'" class="chat-input__attachment-img" />
        <button class="chat-input__attachment-remove" @click="removeAttachment(index)">
          <el-icon :size="12"><Close /></el-icon>
        </button>
      </div>
    </div>

    <el-input
      v-model="inputText"
      type="textarea"
      :rows="3"
      :placeholder="placeholder || '输入消息，Enter 发送，Shift+Enter 换行...'"
      :disabled="disabled"
      resize="none"
      @keydown="handleKeydown"
      @paste="handlePaste"
    />
    <div class="chat-input__actions">
      <div class="chat-input__left">
        <el-tooltip content="上传图片" placement="top">
          <el-button :icon="Picture" circle size="small" :disabled="disabled" @click="($refs.fileInput as HTMLInputElement).click()" />
        </el-tooltip>
        <input ref="fileInput" type="file" accept="image/*" multiple style="display:none" @change="handleFileSelect" />
      </div>
      <div class="chat-input__right">
        <el-button v-if="isStreaming" type="danger" size="small" @click="$emit('stop')">停止生成</el-button>
        <el-button v-else type="primary" size="small" :icon="'Promotion'" :disabled="!inputText.trim() && attachments.length === 0" @click="handleSend">发送</el-button>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.chat-input {
  padding: $spacing-md;
  border-top: 1px solid var(--color-border);
  background-color: var(--color-bg-base);
  transition: background-color 0.2s;

  &--dragover {
    background-color: rgba($color-primary, 0.05);
  }

  &__attachments {
    display: flex;
    gap: $spacing-sm;
    margin-bottom: $spacing-sm;
    flex-wrap: wrap;
  }

  &__attachment-item {
    position: relative;
    width: 60px;
    height: 60px;
    border-radius: $radius-sm;
    overflow: hidden;
    border: 1px solid var(--color-border);
  }

  &__attachment-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  &__attachment-remove {
    position: absolute;
    top: 2px;
    right: 2px;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.6);
    color: white;
    border: none;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    padding: 0;
    transition: background 0.15s;

    &:hover { background: rgba(0, 0, 0, 0.8); }
  }

  &__actions {
    @include flex-between;
    margin-top: $spacing-sm;
  }

  &__left, &__right {
    @include flex-center;
    gap: $spacing-sm;
  }
}
</style>
