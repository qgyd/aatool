<script setup lang="ts">
import { ref, computed } from 'vue'

const props = withDefaults(defineProps<{
  src?: string
  name?: string
  size?: number
}>(), {
  size: 48,
})

const imgError = ref(false)

const initials = computed(() => {
  const n = (props.name || '?').trim()
  return n ? n.charAt(0).toUpperCase() : '?'
})

// 根据名称生成稳定的背景色，让首字母兜底更有辨识度
const bg = computed(() => {
  const s = props.name || 'agent'
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360
  return `hsl(${h}, 55%, 55%)`
})
</script>

<template>
  <div class="agent-avatar" :style="{ width: `${size}px`, height: `${size}px` }">
    <img
      v-if="src && !imgError"
      :src="src"
      :alt="name"
      class="agent-avatar__img"
      @error="imgError = true"
    />
    <div
      v-else
      class="agent-avatar__fallback"
      :style="{ background: bg, fontSize: `${size * 0.42}px` }"
    >
      {{ initials }}
    </div>
  </div>
</template>

<style lang="scss" scoped>
.agent-avatar {
  border-radius: 50%;
  overflow: hidden;
  flex-shrink: 0;
  display: inline-block;

  &__img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  &__fallback {
    width: 100%;
    height: 100%;
    @include flex-center;
    color: #fff;
    font-weight: $font-weight-semibold;
    user-select: none;
  }
}
</style>
