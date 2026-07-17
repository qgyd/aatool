<script setup lang="ts">
defineProps<{
  title?: string
  description?: string
  clickable?: boolean
  borderless?: boolean
}>()

defineEmits<{
  click: []
}>()
</script>

<template>
  <div
    class="app-card"
    :class="{
      'app-card--clickable': clickable,
      'app-card--borderless': borderless,
    }"
    @click="clickable && $emit('click')"
  >
    <div v-if="$slots.header" class="app-card__header">
      <slot name="header" />
    </div>
    <div class="app-card__body">
      <h4 v-if="title" class="app-card__title">{{ title }}</h4>
      <p v-if="description" class="app-card__desc">{{ description }}</p>
      <slot />
    </div>
    <div v-if="$slots.footer" class="app-card__footer">
      <slot name="footer" />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.app-card {
  padding: $spacing-md ;
  background-color: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  border-radius: $radius-md;
  transition: all 0.2s ease;
  display: flex;
  flex-direction: column;
  justify-content: space-between;

  &--clickable {
    cursor: pointer;
    &:hover {
      box-shadow: var(--shadow-md);
      border-color: $color-primary;
    }
  }

  &--borderless {
    border: none;
  }

  &__title {
    font-size: $font-size-md;
    font-weight: $font-weight-semibold;
    margin-bottom: $spacing-xs;
    color: var(--color-text-primary);
  }

  &__desc {
    font-size: $font-size-sm;
    color: var(--color-text-secondary);
    @include text-ellipsis(2);
  }

  &__footer {
    margin-top: $spacing-md;
    padding-top: $spacing-sm;
    border-top: 1px solid var(--color-border-light);
  }
}
</style>
