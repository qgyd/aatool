<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  name: string
  size?: number | string
  color?: string
  type?: 'svg' | 'el'
}>(), {
  size: 20,
  color: undefined,
  type: undefined,
})

const iconSize = computed(() =>
  typeof props.size === 'number' ? `${props.size}px` : props.size
)
</script>

<template>
  <el-icon :size="iconSize" :color="color" class="app-icon">
    <component :is="name" />
  </el-icon>
</template>

<style lang="scss" scoped>
.app-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
</style>
