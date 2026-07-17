<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useKnowledgeStore } from '@/stores/useKnowledgeStore'
import { useConfirm } from '@/hooks/useConfirm'
import { useMessage } from '@/hooks/useMessage'
import AppLoading from '@common/AppLoading.vue'
import AppEmpty from '@common/AppEmpty.vue'
import KnowledgeUpload from '@/components/business/knowledge/KnowledgeUpload.vue'
import KnowledgeDetailDrawer from '@/components/business/knowledge/KnowledgeDetailDrawer.vue'
import type { KnowledgeDocument } from '@/types/knowledge'

const route = useRoute()
const router = useRouter()
const store = useKnowledgeStore()
const { confirm } = useConfirm()
const { success } = useMessage()

const uploadVisible = ref(false)
const selectedDoc = ref<KnowledgeDocument | null>(null)
const drawerVisible = ref(false)

onMounted(async () => {
  await store.fetchById(route.params.id as string)
})

function handleFiles(files: File[]) {
  // TODO: 文件上传到知识库
  success(`已选择 ${files.length} 个文件（文件处理待接入）`)
  uploadVisible.value = false
}

function openDoc(doc: KnowledgeDocument) {
  selectedDoc.value = doc
  drawerVisible.value = true
}

async function handleDeleteKnowledge() {
  if (!store.current) return
  const ok = await confirm(`确定要删除「${store.current.name}」吗？`, '删除知识库', { type: 'error' })
  if (!ok) return
  await store.remove(store.current.id)
  success('已删除')
  router.push('/knowledge/list')
}
</script>

<template>
  <AppLoading v-if="store.loading" type="skeleton" :rows="4" />
  <div v-else-if="store.current" class="knowledge-detail-page">
    <div class="knowledge-detail-page__header">
      <div>
        <el-button text :icon="'ArrowLeft'" @click="router.push('/knowledge/list')">返回</el-button>
        <h2>{{ store.current.name }}</h2>
      </div>
      <div class="knowledge-detail-page__actions">
        <el-button :icon="'Upload'" @click="uploadVisible = !uploadVisible">上传文档</el-button>
        <el-button type="danger" plain :icon="'Delete'" @click="handleDeleteKnowledge">删除</el-button>
      </div>
    </div>

    <p class="knowledge-detail-page__desc">{{ store.current.description || '暂无描述' }}</p>

    <div class="knowledge-detail-page__meta">
      文档数：{{ store.current.documentCount }} · 创建于 {{ store.current.createdAt }}
    </div>

    <!-- 上传区域 -->
    <KnowledgeUpload
      v-if="uploadVisible"
      @file-change="handleFiles"
    />

    <!-- 文档列表占位 -->
    <div class="knowledge-detail-page__docs">
      <h3>文档列表</h3>
      <AppEmpty description="暂无文档，上传第一个吧" :image-size="60" />
    </div>

    <!-- 文档详情抽屉 -->
    <KnowledgeDetailDrawer
      v-model:visible="drawerVisible"
      :document="selectedDoc"
    />
  </div>
</template>

<style lang="scss" scoped>
.knowledge-detail-page {
  &__header {
    @include flex-between;
    margin-bottom: $spacing-lg;
    flex-wrap: wrap;
    gap: $spacing-sm;

    h2 {
      font-size: $font-size-xl;
      font-weight: $font-weight-semibold;
    }
  }

  &__actions {
    display: flex;
    gap: $spacing-sm;
  }

  &__desc {
    color: var(--color-text-secondary);
    margin-bottom: $spacing-md;
  }

  &__meta {
    font-size: $font-size-sm;
    color: var(--color-text-tertiary);
    margin-bottom: $spacing-xl;
    padding-bottom: $spacing-lg;
    border-bottom: 1px solid var(--color-border);
  }

  &__docs {
    h3 {
      font-size: $font-size-md;
      font-weight: $font-weight-semibold;
      margin-bottom: $spacing-md;
    }
  }
}
</style>
