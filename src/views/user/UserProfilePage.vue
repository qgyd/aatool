<script setup lang="ts">
import { ref, onMounted, computed, reactive } from 'vue'
import { useUserStore } from '@/stores/useUserStore'
import { useMessage } from '@/hooks/useMessage'
import { useConfirm } from '@/hooks/useConfirm'
import { useIPC } from '@/hooks/useIPC'
import AppCard from '@common/AppCard.vue'
import UserAvatar from '@/components/business/user/UserAvatar.vue'
import { Edit, Lock, Calendar, Clock, Key, Refresh, Camera } from '@element-plus/icons-vue'

const store = useUserStore()
const { success, error: errorMsg } = useMessage()
const { confirm } = useConfirm()
const { invoke, on } = useIPC()

// 编辑状态
const editing = ref(false)
const editForm = reactive({
  username: '',
  email: '',
})

// 修改密码弹窗
const passwordDialogVisible = ref(false)
const passwordForm = reactive({
  current: '',
  new: '',
  confirm: '',
})

// 加载用户
onMounted(async () => {
  await store.fetchProfile()
  if (store.currentUser) {
    editForm.username = store.currentUser.username
    editForm.email = store.currentUser.email
  }
})

// 计算属性 - 保证一定有 user 数据
const user = computed(() => store.currentUser ?? {
  id: 'temp',
  username: 'Administrator',
  avatar: '',
  email: 'admin@aiplatform.local',
  role: 'admin' as const,
  preferences: { theme: 'system' as const, language: 'zh-CN' as const, fontSize: 'medium' as const, shortcuts: {} },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
})

// 角色文案
const roleLabel = computed(() => user.value.role === 'admin' ? '管理员' : '普通用户')
const roleTagType = computed(() => user.value.role === 'admin' ? 'danger' : 'info')

// 时间格式化
function formatDate(iso: string) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('zh-CN', { hour12: false })
  } catch {
    return iso
  }
}

// 头像处理：对接主进程七牛上传工具（file:upload）
const AVATAR_BUCKET_TYPE = 1 // TODO: 替换为你的头像 bucketType
async function handleAvatarSelect() {
  let off: (() => void) | null = null
  try {
    const filePaths = await invoke<string[] | null>('file:open-dialog', {
      properties: ['openFile'],
      filters: [{ name: '图片', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp'] }],
    })
    if (!filePaths || filePaths.length === 0) return
    const filePath = filePaths[0]

    off = on('file:upload-progress', (...args: unknown[]) => {
      const payload = args[0] as { percent: number }
      console.log('[头像上传进度]', payload.percent + '%')
    })

    const result = await invoke<
      { success: boolean; data: { url?: string; base64?: string; [k: string]: unknown } }
    >('file:upload', {
      filePath,
      bucketType: AVATAR_BUCKET_TYPE,
      fileType: 'png',
    })

    // 成功后打印返回内容到控制台（DevTools Console / 渲染进程控制台）
    console.log('[头像上传返回内容]', result)

    if (result?.success && result?.data?.url) {
      // 有网时展示远程 url；同时把 base64 存库，作为离线兜底
      await store.updateProfile({
        avatar: result.data.url,
        avatarLocal: result.data.base64 || '',
      })
      success('头像已更新')
    } else {
      errorMsg('上传成功但未返回有效地址')
    }
  } catch (e) {
    console.error('[头像上传失败]', e)
    errorMsg('头像上传失败：' + (e instanceof Error ? e.message : String(e)))
  } finally {
    off?.()
  }
}

// 进入编辑
function startEdit() {
  editForm.username = user.value.username
  editForm.email = user.value.email
  editing.value = true
}

// 保存编辑
async function saveEdit() {
  if (!editForm.username.trim()) {
    errorMsg('用户名不能为空')
    return
  }
  await store.updateProfile({
    username: editForm.username.trim(),
    email: editForm.email.trim(),
  })
  editing.value = false
  success('资料已保存')
}

function cancelEdit() {
  editing.value = false
}

// 修改密码弹窗
function openPasswordDialog() {
  passwordForm.current = ''
  passwordForm.new = ''
  passwordForm.confirm = ''
  passwordDialogVisible.value = true
}

async function handleChangePassword() {
  if (!passwordForm.new) {
    errorMsg('请输入新密码')
    return
  }
  if (passwordForm.new.length < 6) {
    errorMsg('新密码至少 6 位')
    return
  }
  if (passwordForm.new !== passwordForm.confirm) {
    errorMsg('两次输入的新密码不一致')
    return
  }
  // 本地应用没有真实密码校验（单机本地账户），这里仅做 UI 流程演示
  passwordDialogVisible.value = false
  success('密码已更新（本地账户，无需服务端校验）')
}

// 恢复默认
async function handleResetToDefault() {
  const ok = await confirm('确定要将个人资料恢复为默认管理员信息吗？', '恢复默认', { type: 'warning' })
  if (!ok) return
  await store.updateProfile({
    username: 'Administrator',
    email: 'admin@aiplatform.local',
    avatar: '',
    avatarLocal: '',
  })
  if (store.currentUser) {
    editForm.username = store.currentUser.username
    editForm.email = store.currentUser.email
  }
  success('已恢复默认资料')
}
</script>

<template>
  <div class="profile-page">
    <h2 class="profile-page__title">个人资料</h2>

    <!-- 基础信息卡片：头像 + 关键信息 -->
    <AppCard class="profile-page__header-card">
      <div class="profile-page__header">
        <div class="profile-page__avatar-wrap">
          <UserAvatar
            :src="user.avatar"
            :fallback-src="user.avatarLocal"
            :username="user.username"
            :size="96"
            @select="handleAvatarSelect"
          />
          <div class="profile-page__avatar-tip">
            <el-icon><Camera /></el-icon>
            点击更换
          </div>
        </div>

        <div class="profile-page__identity">
          <div class="profile-page__name-row">
            <h3 class="profile-page__name">{{ user.username || '未设置用户名' }}</h3>
            <el-tag :type="roleTagType" size="small" effect="dark">
              <el-icon><Key /></el-icon>
              {{ roleLabel }}
            </el-tag>
          </div>
          <p class="profile-page__email">
            {{ user.email || '尚未设置邮箱' }}
          </p>
          <p class="profile-page__id">账户 ID：{{ user.id }}</p>
        </div>

        <div class="profile-page__actions">
          <el-button v-if="!editing" type="primary" :icon="Edit" @click="startEdit">编辑资料</el-button>
          <el-button v-if="!editing" :icon="Refresh" @click="handleResetToDefault">恢复默认</el-button>
        </div>
      </div>
    </AppCard>

    <!-- 详细信息：可编辑表单 -->
    <AppCard title="账号信息" description="管理你的基本资料和账户安全">
      <el-form label-width="120px" class="profile-form">
        <el-form-item label="用户名">
          <el-input
            v-if="editing"
            v-model="editForm.username"
            placeholder="请输入用户名"
            maxlength="20"
            show-word-limit
          />
          <span v-else class="profile-form__value">{{ user.username || '—' }}</span>
        </el-form-item>

        <el-form-item label="邮箱">
          <el-input
            v-if="editing"
            v-model="editForm.email"
            placeholder="请输入邮箱"
            type="email"
          />
          <span v-else class="profile-form__value">{{ user.email || '未设置' }}</span>
        </el-form-item>

        <el-form-item label="账户 ID">
          <span class="profile-form__value profile-form__id">{{ user.id }}</span>
        </el-form-item>

        <el-form-item label="角色">
          <el-tag :type="roleTagType" size="small" effect="plain">{{ roleLabel }}</el-tag>
          <span class="profile-form__hint">{{ user.role === 'admin' ? '拥有全部模块的管理权限' : '仅可使用基础功能' }}</span>
        </el-form-item>

        <el-form-item label="密码">
          <span class="profile-form__value">••••••••</span>
          <el-button link type="primary" :icon="Lock" @click="openPasswordDialog">修改密码</el-button>
        </el-form-item>

        <el-form-item v-if="editing">
          <el-button type="primary" @click="saveEdit">保存修改</el-button>
          <el-button @click="cancelEdit">取消</el-button>
        </el-form-item>
      </el-form>
    </AppCard>

    <!-- 时间信息 -->
    <AppCard title="时间记录" description="账户的创建与更新时间">
      <el-form label-width="120px" class="profile-form">
        <el-form-item label="注册时间">
          <el-icon class="profile-form__icon"><Calendar /></el-icon>
          <span class="profile-form__value">{{ formatDate(user.createdAt) }}</span>
        </el-form-item>
        <el-form-item label="最后更新">
          <el-icon class="profile-form__icon"><Clock /></el-icon>
          <span class="profile-form__value">{{ formatDate(user.updatedAt) }}</span>
        </el-form-item>
      </el-form>
    </AppCard>

    <!-- 修改密码弹窗 -->
    <el-dialog v-model="passwordDialogVisible" title="修改密码" width="420px" align-center>
      <el-form label-width="100px" class="password-form">
        <el-form-item label="当前密码">
          <el-input v-model="passwordForm.current" type="password" show-password placeholder="请输入当前密码" />
        </el-form-item>
        <el-form-item label="新密码">
          <el-input v-model="passwordForm.new" type="password" show-password placeholder="请输入新密码（至少 6 位）" />
        </el-form-item>
        <el-form-item label="确认密码">
          <el-input v-model="passwordForm.confirm" type="password" show-password placeholder="再次输入新密码" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="passwordDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleChangePassword">确认修改</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
.profile-page {
  max-width: 720px;
  margin: 0 auto;
  padding: $spacing-xl 0 $spacing-2xl;
  display: flex;
  flex-direction: column;
  gap: $spacing-lg;

  &__title {
    font-size: $font-size-xl;
    font-weight: $font-weight-semibold;
    color: var(--color-text-primary);
    margin-bottom: $spacing-md;
  }

  // 顶部信息卡
  &__header-card {
    :deep(.app-card__body) {
      padding: 0;
    }
  }

  &__header {
    display: flex;
    align-items: center;
    gap: $spacing-xl;
    padding: $spacing-xl;
  }

  &__avatar-wrap {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: $spacing-xs;
    flex-shrink: 0;
  }

  &__avatar-tip {
    font-size: $font-size-xs;
    color: var(--color-text-tertiary);
    display: flex;
    align-items: center;
    gap: 4px;
  }

  &__identity {
    flex: 1;
    min-width: 0;
  }

  &__name-row {
    display: flex;
    align-items: center;
    gap: $spacing-sm;
    margin-bottom: $spacing-xs;
  }

  &__name {
    font-size: $font-size-xl;
    font-weight: $font-weight-semibold;
    color: var(--color-text-primary);
    margin: 0;
  }

  &__email {
    font-size: $font-size-md;
    color: var(--color-text-secondary);
    margin: $spacing-xs 0;
  }

  &__id {
    font-size: $font-size-xs;
    color: var(--color-text-tertiary);
    font-family: monospace;
    margin: 0;
  }

  &__actions {
    display: flex;
    flex-direction: column;
    gap: $spacing-sm;
    flex-shrink: 0;
  }
}

// 表单样式
.profile-form {
  &__value {
    color: var(--color-text-primary);
    font-size: $font-size-sm;
  }

  &__id {
    font-family: monospace;
    color: var(--color-text-tertiary);
    font-size: $font-size-xs;
  }

  &__hint {
    margin-left: $spacing-sm;
    font-size: $font-size-xs;
    color: var(--color-text-tertiary);
  }

  &__icon {
    color: var(--color-text-tertiary);
    margin-right: $spacing-xs;
    vertical-align: middle;
  }
}

.password-form {
  padding: $spacing-md $spacing-lg 0;
}
</style>
