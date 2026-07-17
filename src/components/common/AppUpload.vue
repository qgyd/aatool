<script setup lang="ts">
import { ref } from 'vue'
import type { UploadFile, UploadRawFile } from 'element-plus'

const props = withDefaults(defineProps<{
  accept?: string
  multiple?: boolean
  maxSize?: number // MB
  drag?: boolean
  disabled?: boolean
}>(), {
  accept: '*',
  multiple: false,
  maxSize: 50,
  drag: false,
})

const emit = defineEmits<{
  'file-change': [files: File[]]
}>()

const fileList = ref<UploadFile[]>([])

function beforeUpload(rawFile: UploadRawFile) {
  const maxBytes = props.maxSize * 1024 * 1024
  if (rawFile.size > maxBytes) {
    ElMessage.warning(`文件大小不能超过 ${props.maxSize}MB`)
    return false
  }
  return true
}

function handleChange(_file: UploadFile, files: UploadFile[]) {
  fileList.value = files
  emit('file-change', files.map(f => f.raw as File).filter(Boolean))
}
</script>

<template>
  <el-upload
    v-model:file-list="fileList"
    :accept="accept"
    :multiple="multiple"
    :drag="drag"
    :disabled="disabled"
    :before-upload="beforeUpload"
    :auto-upload="false"
    :show-file-list="true"
    @change="handleChange"
  >
    <slot>
      <el-button :disabled="disabled" :icon="'Upload'">
        {{ drag ? '拖拽文件到此处或点击上传' : '选择文件' }}
      </el-button>
    </slot>
    <template v-if="drag" #trigger>
      <div class="app-upload__drag">
        <el-icon :size="40" color="#94a3b8"><UploadFilled /></el-icon>
        <p>拖拽文件到此处或 <em>点击上传</em></p>
        <p class="app-upload__hint">支持 {{ accept }}，单个文件不超过 {{ maxSize }}MB</p>
      </div>
    </template>
  </el-upload>
</template>

<style lang="scss" scoped>
.app-upload__drag {
  padding: $spacing-2xl;
  text-align: center;
  color: var(--color-text-tertiary);

  em {
    color: $color-primary;
    font-style: normal;
  }

  p {
    margin-top: $spacing-sm;
    font-size: $font-size-sm;
  }
}

.app-upload__hint {
  color: var(--color-text-disabled);
}
</style>
