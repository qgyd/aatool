<script setup lang="ts">
</script>

<template>
  <div class="chat-thinking">
    <span class="chat-thinking__dot" />
    <span class="chat-thinking__dot" />
    <span class="chat-thinking__dot" />
    <span class="chat-thinking__text">思考中...</span>
  </div>
</template>

<style lang="scss" scoped>
.chat-thinking {
  @include flex-center;
  gap: 4px;
  padding: $spacing-sm $spacing-md;

  &__dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background-color: var(--color-text-tertiary);
    animation: think-bounce 1.2s infinite;

    &:nth-child(2) { animation-delay: 0.2s; }
    &:nth-child(3) { animation-delay: 0.4s; }
  }

  &__text {
    margin-left: $spacing-sm;
    font-size: $font-size-sm;
    color: var(--color-text-tertiary);
  }
}

@keyframes think-bounce {
  0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
  30% { transform: translateY(-4px); opacity: 1; }
}
</style>
