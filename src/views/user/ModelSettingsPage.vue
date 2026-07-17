<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useModelStore } from '@/stores/useModelStore'
import { useConfirm } from '@/hooks/useConfirm'
import { useMessage } from '@/hooks/useMessage'
import AppLoading from '@common/AppLoading.vue'
import AppEmpty from '@common/AppEmpty.vue'
import AppDialog from '@common/AppDialog.vue'
import ModelCard from '@/components/business/user/ModelCard.vue'
import ModelConfigForm from '@/components/business/user/ModelConfigForm.vue'
import type { AIModelConfig } from '@/types/model'

const store = useModelStore()
const { confirm } = useConfirm()
const { success, error } = useMessage()

const dialogVisible = ref(false)
const editingId = ref<string | null>(null)
const saving = ref(false)

const editingModel = ref<AIModelConfig | null>(null)

onMounted(async () => {
  await store.fetchList()
})

function openCreate() {
  editingId.value = null
  editingModel.value = null
  dialogVisible.value = true
}

function openEdit(id: string) {
  const m = store.list.find(item => item.id === id)
  if (!m) return
  editingId.value = id
  editingModel.value = m
  dialogVisible.value = true
}

async function handleSubmit(data: Partial<AIModelConfig>) {
  saving.value = true
  try {
    if (editingId.value) {
      await store.update(editingId.value, data)
      success('模型已更新')
    } else {
      await store.create(data)
      success('模型已添加')
    }
    dialogVisible.value = false
  } catch (e) {
    error('操作失败')
  } finally {
    saving.value = false
  }
}

async function handleDelete(id: string) {
  const m = store.list.find(item => item.id === id)
  if (!m) return
  const ok = await confirm(`确定要删除模型「${m.name}」吗？`, '删除模型', { type: 'error' })
  if (!ok) return
  await store.remove(id)
  success('已删除')
}

async function handleSetDefault(id: string) {
  await store.setDefault(id)
  success('已设为默认模型')
}

async function handleToggleActive(id: string) {
  const m = store.list.find(item => item.id === id)
  if (!m) return
  await store.update(id, { isActive: !m.isActive } as Partial<AIModelConfig>)
  success(m.isActive ? '已停用' : '已启用')
}
</script>

<template>
  <div class="model-settings-page">
    <div class="model-settings-page__header">
      <div>
        <h2>AI 模型配置</h2>
        <p class="model-settings-page__desc">管理 AI 对话使用的模型，支持 DeepSeek、通义千问、OpenAI 等兼容 OpenAI 接口的服务。</p>
      </div>
      <el-button type="primary" :icon="'Plus'" @click="openCreate">添加模型</el-button>
    </div>

    <AppLoading v-if="store.loading" type="skeleton" :rows="3" />

    <AppEmpty
      v-else-if="!store.hasModels"
      description="尚未配置任何 AI 模型，点击上方按钮添加"
    >
      <el-button type="primary" @click="openCreate">添加模型</el-button>
    </AppEmpty>

    <div v-else class="model-settings-page__list">
      <ModelCard
        v-for="m in store.list"
        :key="m.id"
        :model="m"
        @edit="openEdit"
        @delete="handleDelete"
        @set-default="handleSetDefault"
        @toggle-active="store.toggleActive"
      />
    </div>

    <!-- 添加/编辑对话框 -->
    <AppDialog
      v-model:visible="dialogVisible"
      :title="editingId ? '编辑模型' : '添加模型'"
      width="600px"
      :show-footer="false"
    >
      <ModelConfigForm
        :model="editingModel"
        :loading="saving"
        @submit="handleSubmit"
        @cancel="dialogVisible = false"
      />
    </AppDialog>
  </div>
</template>

<style lang="scss" scoped>
.model-settings-page {
  max-width: 800px;

  &__header {
    @include flex-between;
    margin-bottom: $spacing-xl;
    flex-wrap: wrap;
    gap: $spacing-sm;

    h2 { font-size: $font-size-xl; font-weight: $font-weight-semibold; }
  }

  &__desc {
    font-size: $font-size-sm;
    color: var(--color-text-secondary);
    margin-top: 4px;
    max-width: 500px;
  }

  &__list {
    display: flex;
    flex-wrap: wrap;
    gap: $spacing-md;
  }
}
</style>
