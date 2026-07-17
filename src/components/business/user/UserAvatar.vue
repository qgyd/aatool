<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useNetwork } from '@/hooks/useNetwork'

const props = defineProps<{
  src?: string
  fallbackSrc?: string
  size?: number
  username?: string
}>()

const emit = defineEmits<{
  select: []
}>()

const { online } = useNetwork()
const imgError = ref(false)

// 网络切换或地址变化时，重置图片错误态，重新尝试展示
watch(
  () => [online.value, props.src, props.fallbackSrc],
  () => {
    imgError.value = false
  },
)

// 显示优先级：
// 1) 有网 && 远程 url 可用 && 未加载失败 → 用远程 url
// 2) 否则 → 用本地 base64 兜底
// 3) 都没有 → 返回空，由 el-avatar 显示默认图标
const displaySrc = computed(() => {
  if (online.value && props.src && !imgError.value) return props.src
  if (props.fallbackSrc) return props.fallbackSrc
  return ''
})

function handleUpload() {
  emit('select')
}
</script>

<template>
  <div
    class="user-avatar"
    :style="{ width: `${size || 80}px`, height: `${size || 80}px` }"
    @click="handleUpload"
  >
    <img
      v-if="displaySrc"
      :src="displaySrc"
      class="user-avatar__img"
      :alt="username"
      @error="imgError = true"
    />
    <el-avatar v-else :size="size || 80" :icon="'UserFilled'" />

    <div class="user-avatar__overlay">
      <el-icon :size="16"><Camera /></el-icon>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.user-avatar {
  position: relative;
  cursor: pointer;
  border-radius: 50%;
  overflow: hidden;
  display: inline-block;

  &__img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  &:hover &__overlay {
    opacity: 1;
  }

  &__overlay {
    position: absolute;
    inset: 0;
    background-color: rgba(0, 0, 0, 0.4);
    @include flex-center;
    color: white;
    opacity: 0;
    transition: opacity 0.2s;
    border-radius: 50%;
  }
}
</style>
