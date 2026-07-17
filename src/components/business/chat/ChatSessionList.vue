<script setup lang="ts">
import { ref } from 'vue'
import type { ChatSession, ChatSearchResult } from '@/types/chat'
import { useChatStore } from '@/stores/useChatStore'
import { Search } from '@element-plus/icons-vue'
import ChatSessionItem from './ChatSessionItem.vue'
import AppEmpty from '@common/AppEmpty.vue'

const props = withDefaults(defineProps<{
  sessions?: ChatSession[]
  activeId?: string | null
  loading?: boolean
}>(), {
  sessions: () => [],
  activeId: null,
  loading: false,
})

const emit = defineEmits<{
  'select': [id: string]
  'rename': [id: string, title: string]
  'delete': [id: string]
  'togglePin': [id: string]
  'searchSelect': [result: ChatSearchResult]
}>()

const store = useChatStore()
const searchKeyword = ref('')

/** 执行搜索 */
async function handleSearch() {
  if (!searchKeyword.value.trim()) {
    store.clearSearch()
    return
  }
  await store.searchMessages({
    keyword: searchKeyword.value.trim(),
    limit: 20,
  })
}

/** 点击搜索结果，跳转到对应会话 */
function handleSearchSelect(result: ChatSearchResult) {
  emit('searchSelect', result)
  store.clearSearch()
  searchKeyword.value = ''
}

/** 清除搜索 */
function clearSearch() {
  searchKeyword.value = ''
  store.clearSearch()
}
</script>

<template>
  <div class="chat-session-list">
    <!-- 搜索输入框 -->
    <div class="chat-session-list__search">
      <el-input
        v-model="searchKeyword"
        placeholder="搜索对话内容..."
        size="small"
        :prefix-icon="Search"
        clearable
        @input="handleSearch"
        @clear="clearSearch"
      />
    </div>

    <!-- 搜索结果 -->
    <div v-if="store.searchResults.length > 0" class="chat-session-list__results">
      <div class="chat-session-list__results-header">
        <span>搜索结果 ({{ store.searchResults.length }})</span>
        <el-button text size="small" @click="clearSearch">关闭</el-button>
      </div>
      <div
        v-for="result in store.searchResults"
        :key="result.messageId"
        class="chat-session-list__result-item"
        @click="handleSearchSelect(result)"
      >
        <div class="chat-session-list__result-title">{{ result.sessionTitle }}</div>
        <div class="chat-session-list__result-snippet" v-html="result.snippet" />
        <div class="chat-session-list__result-meta">
          <el-tag size="small" :type="result.role === 'user' ? 'primary' : 'success'">
            {{ result.role === 'user' ? '用户' : 'AI' }}
          </el-tag>
          <span>{{ result.createdAt.slice(0, 10) }}</span>
        </div>
      </div>
    </div>

    <!-- 会话列表 -->
    <div v-loading="loading" class="chat-session-list__items">
      <AppEmpty v-if="!loading && sessions.length === 0" description="暂无会话" :image-size="60" />
      <ChatSessionItem
        v-for="s in sessions"
        :key="s.id"
        :session="s"
        :active="s.id === activeId"
        @click="$emit('select', s.id)"
        @rename="title => $emit('rename', s.id, title)"
        @delete="$emit('delete', s.id)"
        @toggle-pin="$emit('togglePin', s.id)"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.chat-session-list {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  &__search {
    padding: $spacing-sm;
    border-bottom: 1px solid var(--color-border-light);
  }

  &__results {
    max-height: 300px;
    overflow-y: auto;
    border-bottom: 1px solid var(--color-border-light);
    background-color: var(--color-bg-tertiary);
    @include custom-scrollbar;

    &-header {
      @include flex-between;
      padding: $spacing-xs $spacing-sm;
      font-size: $font-size-xs;
      color: var(--color-text-tertiary);
      border-bottom: 1px solid var(--color-border-light);
    }
  }

  &__result-item {
    padding: $spacing-sm;
    cursor: pointer;
    transition: background-color 0.15s;
    border-bottom: 1px solid var(--color-border-light);

    &:hover {
      background-color: rgba($color-primary, 0.05);
    }
  }

  &__result-title {
    font-size: $font-size-sm;
    font-weight: $font-weight-medium;
    color: var(--color-text-primary);
    margin-bottom: 4px;
    @include text-ellipsis;
  }

  &__result-snippet {
    font-size: $font-size-xs;
    color: var(--color-text-secondary);
    line-height: 1.4;
    margin-bottom: 4px;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;

    :deep(mark) {
      background-color: rgba($color-primary, 0.2);
      color: $color-primary;
      border-radius: 2px;
      padding: 0 2px;
    }
  }

  &__result-meta {
    @include flex-center;
    justify-content: flex-start;
    gap: $spacing-sm;
    font-size: $font-size-xs;
    color: var(--color-text-tertiary);
  }

  &__items {
    flex: 1;
    overflow-y: auto;
    padding: $spacing-sm;
    @include custom-scrollbar;
  }
}
</style>
