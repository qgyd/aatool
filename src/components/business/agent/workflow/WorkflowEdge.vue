<template>
  <BaseEdge :id="id" :path="path" :style="style" :marker-end="markerEnd" />
  <EdgeLabelRenderer>
    <div
      v-if="selected"
      class="edge-delete-btn"
      :style="{
        position: 'absolute',
        transform: 'translate(-50%, -50%)',
        left: labelX + 'px',
        top: labelY + 'px',
        pointerEvents: 'all',
      }"
      @click.stop="handleDelete"
    >
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round">
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    </div>
  </EdgeLabelRenderer>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath } from '@vue-flow/core'
import type { EdgeProps } from '@vue-flow/core'

const props = defineProps<EdgeProps>()

const deleteEdge = inject<(id: string) => void>('deleteEdge', () => {})

const path = computed(() => {
  const [p] = getSmoothStepPath({
    sourceX: props.sourceX,
    sourceY: props.sourceY,
    sourcePosition: props.sourcePosition,
    targetX: props.targetX,
    targetY: props.targetY,
    targetPosition: props.targetPosition,
  })
  return p
})

const labelX = computed(() => (props.sourceX + props.targetX) / 2)
const labelY = computed(() => (props.sourceY + props.targetY) / 2)

function handleDelete() {
  deleteEdge(props.id)
}
</script>

<style scoped>
.edge-delete-btn {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #ef4444;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 10;
  transition: all 0.15s;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.2);
}

.edge-delete-btn:hover {
  background: #dc2626;
  transform: translate(-50%, -50%) scale(1.15) !important;
}

.edge-delete-btn:active {
  transform: translate(-50%, -50%) scale(0.95) !important;
}
</style>
