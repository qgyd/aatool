<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import type { UploadFile } from 'element-plus'
import type { Agent } from '@/types/agent'
import { useAgentStore } from '@/stores/useAgentStore'
import { useConfirm } from '@/hooks/useConfirm'
import { useMessage } from '@/hooks/useMessage'
import { useModelLibrary } from '@/composables/useModelLibrary'
import AppDialog from '@common/AppDialog.vue'
import AgentCard from '@/components/business/agent/AgentCard.vue'

const router = useRouter()
const store = useAgentStore()
const { confirm } = useConfirm()
const { success, error } = useMessage()
const { options } = useModelLibrary()

// ========== 搜索 / 排序 / 视图 ==========
const searchQuery = ref('')
const sortBy = ref<'createdAt' | 'updatedAt' | 'name'>('createdAt')
const viewMode = ref<'grid' | 'list'>('grid')

const filteredList = computed<Agent[]>(() => {
  let result = store.list
  if (searchQuery.value.trim()) {
    const q = searchQuery.value.trim().toLowerCase()
    result = result.filter((a) => a.name.toLowerCase().includes(q))
  }
  return [...result].sort((a, b) => {
    switch (sortBy.value) {
      case 'name':
        return a.name.localeCompare(b.name, 'zh')
      case 'updatedAt':
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      case 'createdAt':
      default:
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    }
  })
})

// ========== 创建 ==========
const createVisible = ref(false)
const createLoading = ref(false)
const createForm = reactive({
  name: '',
  description: '',
  model: '',
  avatar: '',
})

onMounted(() => {
  store.fetchList()
})

function onAvatarChange(uploadFile: UploadFile) {
  const raw = uploadFile.raw
  if (!raw) return
  const reader = new FileReader()
  reader.onload = () => {
    createForm.avatar = reader.result as string
  }
  reader.readAsDataURL(raw)
}

function resetForm() {
  createForm.name = ''
  createForm.description = ''
  createForm.model = ''
  createForm.avatar = ''
}

async function handleCreate() {
  if (!createForm.name.trim()) {
    error('请输入智能体名称')
    return
  }
  if (!createForm.model) {
    error('请选择模型')
    return
  }
  createLoading.value = true
  try {
    await store.create({
      name: createForm.name.trim(),
      description: createForm.description,
      model: createForm.model,
      avatar: createForm.avatar,
    })
    createVisible.value = false
    resetForm()
    success('创建成功')
    await store.fetchList()
  } finally {
    createLoading.value = false
  }
}

// ========== 卡片操作 ==========
function handleEdit(item: Agent) {
  router.push(`/agent/${item.id}`)
}

async function handleDelete(item: Agent) {
  const ok = await confirm(`确定要删除智能体「${item.name}」吗？`, '删除智能体', { type: 'error' })
  if (!ok) return
  await store.remove(item.id)
  success('已删除')
}
</script>

<template>
  <div class="agent-list-page">
    <!-- ========== 顶部工具栏 ========== -->
    <div class="agent-list-page__header">
      <h2>智能体</h2>
      <div class="agent-list-page__header-actions">
        <el-input
          v-model="searchQuery"
          placeholder="搜索智能体名称"
          :prefix-icon="'Search'"
          clearable
          class="agent-list-page__search"
        />
        <el-select v-model="sortBy" class="agent-list-page__sort">
          <el-option label="创建时间（最新）" value="createdAt" />
          <el-option label="更新时间（最近）" value="updatedAt" />
          <el-option label="名称（A-Z）" value="name" />
        </el-select>
        <el-button-group class="agent-list-page__view-toggle">
          <el-button
            :type="viewMode === 'grid' ? 'primary' : 'default'"
            size="small"
            @click="viewMode = 'grid'"
          >卡片</el-button>
          <el-button
            :type="viewMode === 'list' ? 'primary' : 'default'"
            size="small"
            @click="viewMode = 'list'"
          >列表</el-button>
        </el-button-group>
        <el-button type="primary" :icon="'Plus'" @click="createVisible = true">创建智能体</el-button>
      </div>
    </div>

    <!-- ========== 空状态：完全没有智能体 ========== -->
    <div v-if="!store.loading && store.list.length === 0" class="agent-list-page__empty">
      <div class="agent-list-page__empty-icon">🤖</div>
      <p class="agent-list-page__empty-title">还没有智能体</p>
      <p class="agent-list-page__empty-desc">点击右上角「创建智能体」开始</p>
      <el-button type="primary" @click="createVisible = true">创建第一个智能体</el-button>
    </div>

    <!-- ========== 空状态：有智能体但搜索结果为空 ========== -->
    <div v-else-if="!store.loading && store.list.length > 0 && filteredList.length === 0" class="agent-list-page__empty">
      <el-empty :description="`没有匹配「${searchQuery}」的智能体`" :image-size="120" />
    </div>

    <!-- ========== 卡片/列表区域 ========== -->
    <div
      v-else
      v-loading="store.loading"
      class="agent-list-page__grid"
      :class="{ 'agent-list-page__grid--list': viewMode === 'list' }"
    >
      <AgentCard
        v-for="item in filteredList"
        :key="item.id"
        :item="item"
        @click="router.push(`/agent/${item.id}`)"
        @edit="handleEdit"
        @delete="handleDelete"
      />
    </div>

    <!-- ========== 创建智能体弹窗 ========== -->
    <AppDialog
      v-model:visible="createVisible"
      title="创建智能体"
      :confirm-loading="createLoading"
      @confirm="handleCreate"
      @cancel="createVisible = false"
    >
      <el-form label-width="72px">
        <el-form-item label="头像">
          <div class="agent-create__avatar">
            <el-upload
              class="agent-create__uploader"
              accept="image/*"
              :auto-upload="false"
              :show-file-list="false"
              :on-change="onAvatarChange"
            >
              <img v-if="createForm.avatar" :src="createForm.avatar" class="agent-create__avatar-img" />
              <div v-else class="agent-create__avatar-ph">
                {{ createForm.name ? createForm.name.charAt(0).toUpperCase() : '+' }}
              </div>
            </el-upload>
            <el-button
              v-if="createForm.avatar"
              text
              size="small"
              type="danger"
              @click="createForm.avatar = ''"
            >移除</el-button>
          </div>
        </el-form-item>

        <el-form-item label="名称" required>
          <el-input v-model="createForm.name" placeholder="智能体名称" />
        </el-form-item>

        <el-form-item label="简介">
          <el-input
            v-model="createForm.description"
            type="textarea"
            :rows="3"
            placeholder="描述智能体的功能"
          />
        </el-form-item>

        <el-form-item label="模型" required>
          <el-select v-model="createForm.model" placeholder="从模型库中选择" style="width:100%">
            <el-option
              v-for="opt in options"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            >
              <span class="agent-create__opt-label">{{ opt.label }}</span>
              <span class="agent-create__opt-raw">{{ opt.raw }}</span>
            </el-option>
          </el-select>
          <p v-if="options.length === 0" class="agent-create__hint">
            模型库为空，请先在「设置 → 模型」中添加模型。
          </p>
        </el-form-item>
      </el-form>
    </AppDialog>
  </div>
</template>

<style lang="scss" scoped>
.agent-list-page {
  &__header {
    @include flex-between;
    flex-wrap: wrap;
    gap: $spacing-sm;
    margin-bottom: $spacing-lg;
    h2 {
      font-size: $font-size-xl;
      font-weight: $font-weight-semibold;
      white-space: nowrap;
    }
  }

  &__header-actions {
    display: flex;
    align-items: center;
    gap: $spacing-sm;
    flex-wrap: wrap;
  }

  &__search {
    width: 200px;
  }

  &__sort {
    width: 180px;
  }

  &__view-toggle {
    flex-shrink: 0;
  }

  // ========== 空状态 ==========
  &__empty {
    @include flex-center;
    flex-direction: column;
    padding: $spacing-3xl 0;
  }

  &__empty-icon {
    font-size: 80px;
    line-height: 1;
    margin-bottom: $spacing-md;
  }

  &__empty-title {
    font-size: $font-size-lg;
    font-weight: $font-weight-medium;
    color: var(--color-text-primary);
    margin: 0 0 $spacing-xs;
  }

  &__empty-desc {
    font-size: $font-size-sm;
    color: var(--color-text-tertiary);
    margin: 0 0 $spacing-lg;
  }

  // ========== 网格 / 列表 ==========
  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: $spacing-md;
    min-height: 200px;

    &--list {
      grid-template-columns: 1fr;
    }
  }
}

.agent-create {
  &__avatar {
    display: flex;
    align-items: center;
    gap: $spacing-sm;
  }

  &__uploader :deep(.el-upload) {
    border: 1px dashed var(--color-border);
    border-radius: 50%;
    overflow: hidden;
    cursor: pointer;
    transition: border-color 0.2s;
    &:hover { border-color: $color-primary; }
  }

  &__avatar-img,
  &__avatar-ph {
    width: 56px;
    height: 56px;
    border-radius: 50%;
    display: block;
    object-fit: cover;
  }

  &__avatar-ph {
    @include flex-center;
    background: var(--color-bg-tertiary);
    color: var(--color-text-tertiary);
    font-size: 22px;
    font-weight: $font-weight-semibold;
  }

  &__opt-label { margin-right: $spacing-sm; }
  &__opt-raw { color: var(--color-text-tertiary); font-size: $font-size-xs; }

  &__hint {
    margin: $spacing-xs 0 0;
    color: #f56c6c;
    font-size: $font-size-sm;
  }
}
</style>
