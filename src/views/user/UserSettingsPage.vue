<script setup lang="ts">
import { onMounted, computed } from 'vue'
import { useSettingsStore } from '@/stores/useSettingsStore'
import { useTheme, type Theme } from '@/hooks/useTheme'
import { useMessage } from '@/hooks/useMessage'
import { useConfirm } from '@/hooks/useConfirm'
import AppCard from '@common/AppCard.vue'
import type { FontSize, Language } from '@/types/theme'
import { Delete, Download, WarningFilled } from '@element-plus/icons-vue'

const store = useSettingsStore()
const { setTheme } = useTheme()
const { success, warning, info } = useMessage()
const { confirm } = useConfirm()

// 快捷键配置列表
const shortcutList = [
  { key: 'newChat', label: '新建对话', default: 'Ctrl+N' },
  { key: 'search', label: '搜索', default: 'Ctrl+F' },
  { key: 'toggleSidebar', label: '折叠侧边栏', default: 'Ctrl+B' },
  { key: 'settings', label: '打开设置', default: 'Ctrl+,' },
]

const appVersion = computed(() => '1.0.0')

onMounted(async () => {
  await store.loadSettings()
  // 同步主题到 useTheme hook
  setTheme(store.theme)
})

// ── 外观偏好 ──
async function handleThemeChange(val: Theme) {
  setTheme(val)
  await store.setTheme(val)
  success('主题已切换')
}

async function handleFontSizeChange(val: FontSize) {
  await store.setFontSize(val)
  // 动态调整根字号
  const sizeMap = { small: '14px', medium: '16px', large: '18px' }
  document.documentElement.style.fontSize = sizeMap[val]
  success('字体大小已更新')
}

async function handleLanguageChange(val: Language) {
  await store.setLanguage(val)
  info('语言设置已保存')
}

// ── 通用设置 ──
async function handleAutoStartChange(val: boolean) {
  await store.setAutoStart(val)
  success(val ? '已开启开机自启' : '已关闭开机自启')
}

async function handleMinimizeToTrayChange(val: boolean) {
  await store.setMinimizeToTray(val)
  success(val ? '已开启最小化到托盘' : '已关闭最小化到托盘')
}

// ── 快捷键 ──
function handleShortcutEdit(item: { key: string; label: string; default: string }) {
  info(`${item.label} 快捷键设置功能开发中，当前默认：${item.default}`)
}

// ── 数据管理 ──
async function handleClearCache() {
  const ok = await confirm('确定要清除所有本地缓存吗？这将清除 localStorage 中的临时数据，但不影响数据库中的知识库、智能体等数据。', '清除缓存', { type: 'warning' })
  if (ok) {
    localStorage.clear()
    success('缓存已清除，建议刷新页面')
  }
}

async function handleExportData() {
  success('数据导出功能开发中')
}

async function handleResetData() {
  const ok = await confirm('确定要重置所有数据吗？此操作不可撤销！', '重置数据', { type: 'error' })
  if (!ok) return
  const doubleConfirm = await confirm(
    '再次确认：所有知识库、智能体、对话记录将被永久删除。',
    '最终确认',
    { type: 'error', confirmText: '我确定要删除' }
  )
  if (doubleConfirm) {
    try {
      // 清除数据库 settings 表
      const { settingsAPI } = await import('@/api/modules/settings.api')
      await settingsAPI.clear()
    } catch { /* 降级 */ }
    localStorage.clear()
    success('数据已重置，请重启应用')
  }
}
</script>

<template>
  <div class="settings-page">
    <h2 class="settings-page__title">设置</h2>

    <!-- 外观偏好 -->
    <AppCard class="settings-page__section" title="外观偏好" description="自定义界面外观和显示方式">
      <el-form label-width="120px" class="settings-form">
        <el-form-item label="主题模式">
          <el-radio-group :model-value="store.theme" @change="handleThemeChange">
            <el-radio-button value="light">☀️ 浅色</el-radio-button>
            <el-radio-button value="dark">🌙 深色</el-radio-button>
            <el-radio-button value="system">💻 跟随系统</el-radio-button>
          </el-radio-group>
        </el-form-item>

        <el-form-item label="界面字体">
          <el-radio-group :model-value="store.fontSize" @change="handleFontSizeChange">
            <el-radio-button value="small">小号</el-radio-button>
            <el-radio-button value="medium">标准</el-radio-button>
            <el-radio-button value="large">大号</el-radio-button>
          </el-radio-group>
        </el-form-item>

        <el-form-item label="语言">
          <el-select :model-value="store.language" @change="handleLanguageChange" style="width: 200px">
            <el-option value="zh-CN" label="简体中文" />
            <el-option value="en" label="English" disabled />
          </el-select>
        </el-form-item>
      </el-form>
    </AppCard>

    <!-- 通用设置 -->
    <AppCard class="settings-page__section" title="通用设置" description="应用行为与系统集成">
      <el-form label-width="120px" class="settings-form">
        <el-form-item label="开机自启动">
          <el-switch :model-value="store.autoStart" @change="handleAutoStartChange" />
          <span class="settings-page__hint">系统登录时自动启动应用</span>
        </el-form-item>

        <el-form-item label="关闭最小化">
          <el-switch :model-value="store.minimizeToTray" @change="handleMinimizeToTrayChange" />
          <span class="settings-page__hint">点击关闭按钮时最小化到系统托盘而非退出</span>
        </el-form-item>
      </el-form>
    </AppCard>

    <!-- 快捷键管理 -->
    <AppCard class="settings-page__section" title="快捷键" description="自定义操作快捷键">
      <div class="settings-page__shortcuts">
        <div
          v-for="item in shortcutList"
          :key="item.key"
          class="settings-page__shortcut-item"
        >
          <span class="settings-page__shortcut-label">{{ item.label }}</span>
          <el-tag size="small" type="info" effect="plain">{{ item.default }}</el-tag>
          <el-button text size="small" @click="handleShortcutEdit(item)">修改</el-button>
        </div>
      </div>
    </AppCard>

    <!-- 数据管理 -->
    <AppCard class="settings-page__section" title="数据管理" description="缓存、导出与重置">
      <div class="settings-page__data-actions">
        <el-button @click="handleClearCache">
          <el-icon><Delete /></el-icon>
          清除缓存
        </el-button>
        <el-button @click="handleExportData">
          <el-icon><Download /></el-icon>
          导出数据
        </el-button>
        <el-button type="danger" plain @click="handleResetData">
          <el-icon><WarningFilled /></el-icon>
          重置所有数据
        </el-button>
      </div>
    </AppCard>

    <!-- 关于 -->
    <AppCard class="settings-page__section" title="关于" description="应用信息">
      <div class="settings-page__about">
        <div class="settings-page__about-row">
          <span class="settings-page__about-label">应用名称</span>
          <span>AI 智能平台</span>
        </div>
        <div class="settings-page__about-row">
          <span class="settings-page__about-label">版本号</span>
          <span>v{{ appVersion }}</span>
        </div>
        <div class="settings-page__about-row">
          <span class="settings-page__about-label">技术栈</span>
          <span>Electron + Vue3 + TypeScript + Element Plus</span>
        </div>
        <div class="settings-page__about-row">
          <span class="settings-page__about-label">数据存储</span>
          <span>本地优先 · SQLite3 · 隐私安全</span>
        </div>
      </div>
    </AppCard>
  </div>
</template>

<style lang="scss" scoped>
.settings-page {
  max-width: 640px;
  margin: 0 auto;
  padding: $spacing-xl 0 $spacing-2xl;

  &__title {
    font-size: $font-size-xl;
    font-weight: $font-weight-semibold;
    margin-bottom: $spacing-xl;
    color: var(--color-text-primary);
  }

  &__section {
    margin-bottom: $spacing-lg;
  }

  &__hint {
    margin-left: $spacing-md;
    font-size: $font-size-xs;
    color: var(--color-text-tertiary);
  }

  // 快捷键列表
  &__shortcuts {
    display: flex;
    flex-direction: column;
    gap: $spacing-sm;
  }

  &__shortcut-item {
    display: flex;
    align-items: center;
    gap: $spacing-md;
    padding: $spacing-sm $spacing-md;
    border-radius: $radius-sm;
    transition: background 0.15s;

    &:hover {
      background: var(--color-fill-light);
    }
  }

  &__shortcut-label {
    flex: 1;
    font-size: $font-size-sm;
    color: var(--color-text-primary);
  }

  // 数据管理按钮组
  &__data-actions {
    display: flex;
    gap: $spacing-sm;
    flex-wrap: wrap;
  }

  // 关于信息
  &__about {
    display: flex;
    flex-direction: column;
    gap: $spacing-md;
  }

  &__about-row {
    display: flex;
    align-items: center;
    font-size: $font-size-sm;

    span:first-child {
      width: 80px;
      color: var(--color-text-tertiary);
    }

    span:last-child {
      color: var(--color-text-primary);
    }
  }
}
</style>
