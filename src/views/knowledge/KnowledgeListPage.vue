<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useKnowledgeStore } from '@/stores/useKnowledgeStore'
import { useConfirm } from '@/hooks/useConfirm'
import { useMessage } from '@/hooks/useMessage'
import { useKnowledgeSearch } from '@/hooks/useKnowledgeSearch'
import AppCard from '@common/AppCard.vue'
import AppEmpty from '@common/AppEmpty.vue'
import AppDialog from '@common/AppDialog.vue'
import AppPagination from '@common/AppPagination.vue'

const router = useRouter()
const store = useKnowledgeStore()
const { confirm } = useConfirm()
const { success, error } = useMessage()
const { query, results, searching, search } = useKnowledgeSearch()

const createVisible = ref(false)
const createForm = ref({ name: '', description: '' })
const createLoading = ref(false)

onMounted(() => {
  store.fetchList({ page: 1, pageSize: 20 })
})

async function handleCreate() {
  if (!createForm.value.name.trim()) {
    error('请输入知识库名称')
    return
  }
  createLoading.value = true
  try {
    await store.create(createForm.value)
    createVisible.value = false
    createForm.value = { name: '', description: '' }
    success('创建成功')
    await store.fetchList({ page: 1, pageSize: 20 })
  } finally {
    createLoading.value = false
  }
}

async function handleDelete(id: string, name: string) {
  const ok = await confirm(`确定要删除「${name}」吗？其中的所有文档也将被删除。`, '删除知识库', { type: 'error' })
  if (!ok) return
  await store.remove(id)
  success('已删除')
}
</script>

<template>
  <div class="knowledge-list-page">
    <div class="knowledge-list-page__header">
      <h2>知识库</h2>
      <div class="knowledge-list-page__actions">
        <el-input
          v-model="query"
          placeholder="搜索..."
          :prefix-icon="'Search'"
          clearable
          class="knowledge-list-page__search"
          @input="search"
        />
        <el-button type="primary" :icon="'Plus'" @click="createVisible = true">新建知识库</el-button>
      </div>
    </div>

    <div v-if="searching" class="knowledge-list-page__searching">
      搜索中...
    </div>

    <AppEmpty v-if="!store.loading && !store.hasList && !query" description="暂无知识库，创建第一个吧" />

    <div v-loading="store.loading" class="knowledge-list-page__grid">
      <AppCard
        v-for="item in store.list"
        :key="item.id"
        :title="item.name"
        :description="item.description"
        clickable
        @click="router.push(`/knowledge/${item.id}`)"
      >
        <template #footer>
          <div class="knowledge-list-page__card-footer">
            <span>{{ item.documentCount }} 个文档</span>
            <el-button
              size="small"
              text
              type="danger"
              :icon="'Delete'"
              @click.stop="handleDelete(item.id, item.name)"
            />
          </div>
        </template>
      </AppCard>
    </div>

    <AppPagination
      v-if="store.pagination.total > 20"
      :total="store.pagination.total"
      :page="store.pagination.page"
      :page-size="store.pagination.pageSize"
      @change="(p, ps) => store.fetchList({ page: p, pageSize: ps })"
    />

    <!-- 创建对话框 -->
    <AppDialog
      v-model:visible="createVisible"
      title="新建知识库"
      :confirm-loading="createLoading"
      @confirm="handleCreate"
      @cancel="createVisible = false"
    >
      <el-form label-width="80px">
        <el-form-item label="名称" required>
          <el-input v-model="createForm.name" placeholder="知识库名称" />
        </el-form-item>
        <el-form-item label="描述">
          <el-input
            v-model="createForm.description"
            type="textarea"
            :rows="3"
            placeholder="描述这个知识库的用途"
          />
        </el-form-item>
      </el-form>
    </AppDialog>
  </div>
</template>

<style lang="scss" scoped>
.knowledge-list-page {
  &__header {
    @include flex-between;
    margin-bottom: $spacing-lg;
    flex-wrap: wrap;
    gap: $spacing-sm;

    h2 { font-size: $font-size-xl; font-weight: $font-weight-semibold; }
  }

  &__actions {
    display: flex;
    gap: $spacing-sm;
    align-items: center;
  }

  &__search {
    width: 200px;
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: $spacing-md;
    min-height: 200px;
  }

  &__card-footer {
    @include flex-between;
    font-size: $font-size-xs;
    color: var(--color-text-tertiary);
  }
}
</style>
