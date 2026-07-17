# AI 智能平台 — 项目开发文档

> **技术栈**：Electron 28+ · Vite 5 · Vue 3.4+ · TypeScript 5 · Pinia · Element Plus · Axios · SQLite3 (better-sqlite3) · Sass  
> **项目定位**：桌面端 AI 智能平台，集成知识库管理、智能体配置、AI 对话、用户管理四大核心模块。  
> **文档版本**：v1.1.0  
> **更新日期**：2025-01-14

---

## 目录

- [一、项目目录结构](#一项目目录结构)
- [二、构建与工具配置](#二构建与工具配置)
  - [2.1 Vite 配置](#21-vite-配置)
  - [2.2 TypeScript 配置](#22-typescript-配置)
  - [2.3 Sass/CSS 预处理配置](#23-sasscss-预处理配置)
  - [2.4 Icon 图标方案](#24-icon-图标方案)
  - [2.5 自动导入配置](#25-自动导入配置)
  - [2.6 ESLint + Prettier](#26-eslint--prettier)
- [三、路由设计](#三路由设计)
- [四、组件体系](#四组件体系)
- [五、Hooks 组合式函数体系](#五hooks-组合式函数体系)
- [六、主题系统设计](#六主题系统设计)
- [七、状态管理（Pinia）](#七状态管理pinia)
- [八、API 层与 IPC 通信设计](#八api-层与-ipc-通信设计)
- [九、数据库设计（SQLite3）](#九数据库设计sqlite3)
- [十、Electron 主进程架构](#十electron-主进程架构)
- [十一、应用更新模块](#十一应用更新模块)
- [十二、类型系统](#十二类型系统)
- [十三、命名规范与编码约定](#十三命名规范与编码约定)
- [十四、开发流程与命令](#十四开发流程与命令)
- [十五、可复用设计清单](#十五可复用设计清单)
- [十六、工作流可视化编排画布](#十六工作流可视化编排画布)
  - [16.1 概述](#161-概述)
  - [16.2 文件清单](#162-文件清单)
  - [16.3 聊天式测试对话侧边栏](#163-聊天式测试对话侧边栏)
  - [16.4 连接线执行状态变色](#164-连接线执行状态变色)
  - [16.5 连接线删除](#165-连接线删除)
  - [16.6 关键架构决策](#166-关键架构决策)
  - [16.7 常见坑与解决方案](#167-常见坑与解决方案)

---

## 一、项目目录结构

```
AIagrnt/
├── electron/                        # Electron 主进程
│   ├── main.ts                      # 主进程入口，窗口管理、生命周期
│   ├── preload.ts                   # 预加载脚本，安全暴露 IPC API
│   ├── ipc/                         # IPC 通信处理器（按模块拆分）
│   │   ├── index.ts                 # 统一注册入口
│   │   ├── knowledge.ipc.ts         # 知识库相关 IPC
│   │   ├── agent.ipc.ts             # 智能体相关 IPC
│   │   ├── chat.ipc.ts              # 对话相关 IPC
│   │   ├── user.ipc.ts              # 用户相关 IPC
│   │   └── file.ipc.ts              # 文件操作 IPC
│   ├── database/                    # 数据库连接与初始化
│   │   ├── index.ts                 # 连接管理、WAL 模式
│   │   ├── migrate.ts               # 迁移脚本执行器
│   │   └── migrations/              # 按版本存放迁移文件
│   │       ├── 001_init.sql         # 初始表结构
│   │       ├── 002_seed.sql         # 种子数据（可选）
│   │       └── ...                  # 后续增量迁移
│   ├── services/                    # 主进程业务服务
│   │   ├── knowledge.service.ts
│   │   ├── agent.service.ts
│   │   ├── chat.service.ts
│   │   └── user.service.ts
│   ├── updater/                     # 自动更新模块
│   │   ├── index.ts                 # 更新检查、下载、安装调度
│   │   └── config.ts                # 更新服务器配置
│   └── utils/                       # 主进程工具
│       ├── logger.ts                # 日志
│       └── paths.ts                 # 路径工具
│
├── src/                             # 渲染进程（Vue3）
│   ├── App.vue                      # 根组件
│   ├── main.ts                      # Vue 入口
│   ├── env.d.ts                     # 环境类型声明（含 window.electronAPI 类型）
│   │
│   ├── assets/                      # 静态资源
│   │   ├── images/                  # 图片（SVG/PNG）
│   │   │   ├── logo.svg
│   │   │   ├── icons/               # 自定义 SVG 图标（用于 AppIcon）
│   │   │   │   ├── knowledge.svg
│   │   │   │   ├── agent.svg
│   │   │   │   ├── chat.svg
│   │   │   │   ├── user.svg
│   │   │   │   └── ...
│   │   │   └── backgrounds/         # 背景图
│   │   └── fonts/                   # 本地字体
│   │
│   ├── styles/                      # 全局样式体系
│   │   ├── index.scss               # 入口：汇总所有 SCSS
│   │   ├── reset.scss               # 浏览器重置（modern-normalize 风格）
│   │   ├── global.scss              # 全局样式（html/body/#app 基础）
│   │   ├── variables/               # 设计令牌（Sass 变量 → CSS 变量映射）
│   │   │   ├── _index.scss          # 统一出口
│   │   │   ├── _colors.scss         # 色板（亮色/暗色双套）
│   │   │   ├── _typography.scss     # 字体栈、字号、行高、字重
│   │   │   ├── _spacing.scss        # 间距阶梯
│   │   │   ├── _shadows.scss        # 阴影层级
│   │   │   ├── _radius.scss         # 圆角阶梯
│   │   │   ├── _breakpoints.scss    # 响应式断点
│   │   │   └── _zindex.scss         # z-index 层级管理
│   │   ├── mixins/                  # 可复用 Mixin
│   │   │   ├── _index.scss
│   │   │   ├── _flex.scss           # Flex 布局快捷
│   │   │   ├── _text.scss           # 文本截断、省略
│   │   │   ├── _scrollbar.scss      # 自定义滚动条
│   │   │   ├── _responsive.scss     # 响应式断点查询
│   │   │   └── _button.scss         # 按钮变体
│   │   ├── themes/                  # 主题切换核心
│   │   │   ├── _light.scss          # 亮色主题 CSS 变量
│   │   │   ├── _dark.scss           # 暗色主题 CSS 变量
│   │   │   └── _apply.scss          # 主题应用 @mixin
│   │   ├── element-overrides.scss   # Element Plus CSS 变量覆盖
│   │   └── transitions.scss         # 全局过渡动画
│   │
│   ├── types/                       # TypeScript 类型定义
│   │   ├── index.ts                 # 统一导出
│   │   ├── knowledge.ts             # 知识库类型
│   │   ├── agent.ts                 # 智能体类型
│   │   ├── chat.ts                  # 对话类型
│   │   ├── user.ts                  # 用户类型
│   │   ├── api.ts                   # API 请求/响应泛型
│   │   ├── electron.ts             # IPC 通道枚举与类型映射
│   │   └── theme.ts                # 主题类型
│   │
│   ├── router/                      # 路由
│   │   ├── index.ts                 # 路由实例、守卫
│   │   ├── routes.ts                # 路由清单
│   │   └── modules/                 # 模块路由（懒加载拆分）
│   │       ├── knowledge.ts
│   │       ├── agent.ts
│   │       ├── chat.ts
│   │       └── user.ts
│   │
│   ├── stores/                      # Pinia 状态管理
│   │   ├── index.ts                 # Pinia 实例
│   │   ├── useAppStore.ts           # 全局应用状态（侧栏、主题、locale）
│   │   ├── useUserStore.ts          # 用户状态
│   │   ├── useKnowledgeStore.ts     # 知识库状态
│   │   ├── useAgentStore.ts         # 智能体状态
│   │   ├── useChatStore.ts          # 对话状态
│   │   └── useWorkflowStore.ts       # 工作流状态（画布持久化）
│   │
│   ├── api/                         # API 请求层
│   │   ├── request.ts               # IPC 调用适配器（替代传统 Axios 实例）
│   │   ├── modules/                 # 按模块拆分
│   │   │   ├── knowledge.api.ts
│   │   │   ├── agent.api.ts
│   │   │   ├── chat.api.ts
│   │   │   └── user.api.ts
│   │   └── index.ts                 # 统一导出
│   │
│   ├── hooks/                       # 组合式函数（Composables）
│   │   ├── index.ts                 # 统一导出
│   │   ├── useIPC.ts                # 统一 IPC 调用封装
│   │   ├── useTheme.ts              # 主题切换（亮/暗 + 跟随系统）
│   │   ├── useAsync.ts              # 异步操作封装（loading/error/data）
│   │   ├── usePagination.ts         # 分页状态管理
│   │   ├── useDebounce.ts           # 防抖
│   │   ├── useThrottle.ts           # 节流
│   │   ├── useConfirm.ts            # 确认对话框 Promise 化
│   │   ├── useMessage.ts            # 消息提示封装
│   │   ├── useClipboard.ts          # 剪贴板读写
│   │   ├── useKeyboard.ts           # 键盘快捷键注册
│   │   ├── useContextMenu.ts        # 右键菜单位置计算
│   │   ├── useFileImport.ts         # 文件导入（拖拽/选择）
│   │   ├── useResize.ts             # 窗口/元素尺寸监听
│   │   ├── useStorage.ts            # 本地存储封装（响应式）
│   │   └── useStreaming.ts          # 流式数据处理（SSE/stream）
│   │
│   ├── composables/                  # 组合式函数（业务逻辑复用）
│   │   ├── useWorkflowRunner.ts       # 工作流执行引擎
│   │   └── useModelLibrary.ts         # 模型库管理
│   │
│   ├── utils/                       # 纯工具函数（非响应式）
│   │   ├── index.ts
│   │   ├── format.ts                # 日期/文件大小/数字格式化
│   │   ├── validate.ts              # 校验工具
│   │   ├── uuid.ts                  # UUID 生成
│   │   ├── tree.ts                  # 树形数据处理
│   │   └── download.ts              # 文件下载/导出
│   │
│   ├── directives/                  # 自定义指令
│   │   ├── index.ts                 # 统一注册
│   │   ├── vLoading.ts              # 加载指令
│   │   ├── vTooltip.ts              # 悬浮提示
│   │   └── vClickOutside.ts         # 点击外部
│   │
│   ├── layout/                      # 布局组件
│   │   ├── AppLayout.vue            # 主布局壳（侧栏+顶栏+内容）
│   │   ├── AppSidebar.vue           # 侧边导航栏
│   │   ├── AppHeader.vue            # 顶部栏（含用户头像、主题切换）
│   │   └── AppContent.vue           # 内容区域壳（<router-view> + 过渡动画）
│   │
│   ├── components/                  # 组件
│   │   ├── common/                  # 【通用组件】跨项目复用
│   │   │   ├── AppIcon.vue          # 统一图标（SVG/Element Icon 代理）
│   │   │   ├── AppCard.vue          # 卡片容器
│   │   │   ├── AppDialog.vue        # 对话框（对 el-dialog 二次封装）
│   │   │   ├── AppDrawer.vue        # 抽屉
│   │   │   ├── AppTable.vue         # 表格（对 el-table 二次封装）
│   │   │   ├── AppForm.vue          # 表单容器
│   │   │   ├── AppEmpty.vue         # 空状态
│   │   │   ├── AppLoading.vue       # 加载骨架屏/旋转
│   │   │   ├── AppPagination.vue    # 分页
│   │   │   ├── AppContextMenu.vue   # 右键菜单
│   │   │   ├── AppUpload.vue        # 文件上传
│   │   │   ├── AppMarkdown.vue      # Markdown 渲染
│   │   │   └── AppLogo.vue          # Logo 组件
│   │   │
│   │   └── business/                # 【业务组件】本项目专用
│   │       ├── knowledge/
│   │       │   ├── KnowledgeCard.vue
│   │       │   ├── KnowledgeList.vue
│   │       │   ├── KnowledgeUpload.vue
│   │       │   ├── KnowledgeSearch.vue
│   │       │   └── KnowledgeDetailDrawer.vue
│   │       │
│   │       ├── agent/
│   │       │   ├── AgentCard.vue
│   │       │   ├── AgentList.vue
│   │       │   ├── AgentConfigForm.vue
│   │       │   └── AgentSelector.vue
│   │       │
│   │       ├── chat/
│   │       │   ├── ChatContainer.vue
│   │       │   ├── ChatMessage.vue
│   │       │   ├── ChatInput.vue
│   │       │   ├── ChatSessionList.vue
│   │       │   ├── ChatSessionItem.vue
│   │       │   ├── ChatThinking.vue
│   │       │   └── ChatToolbar.vue
│   │       │
│   │       ├── agent/
│   │       │   └── workflow/
│   │       │       ├── WorkflowCanvas.vue         # 主画布（节点、连线、工具按钮）
│   │       │       ├── WorkflowNode.vue           # 自定义节点卡片
│   │       │       ├── WorkflowEdge.vue           # 自定义连线（带删除按钮）
│   │       │       ├── WorkflowChatSidebar.vue    # 聊天式测试对话侧边栏
│   │       │       ├── WorkflowNodeConfigDrawer.vue # 节点配置抽屉
│   │       │       ├── WorkflowExecutionPanel.vue # 执行状态面板
│   │       │       └── WorkflowRunPanel.vue       # 运行日志面板
│   │       │
│   │       └── user/
│   │           ├── UserAvatar.vue
│   │           ├── UserInfoCard.vue
│   │           └── UserSettingsForm.vue
│   │
│   └── views/                       # 页面视图
│       ├── HomeView.vue
│       ├── knowledge/
│       │   ├── KnowledgePage.vue
│       │   ├── KnowledgeListPage.vue
│       │   └── KnowledgeDetailPage.vue
│       ├── agent/
│       │   ├── AgentPage.vue
│       │   ├── AgentListPage.vue
│       │   └── AgentDetailPage.vue
│       ├── chat/
│       │   ├── ChatPage.vue
│       │   └── ChatEmptyPage.vue
│       └── user/
│           ├── UserProfilePage.vue
│           └── UserSettingsPage.vue
│
├── public/                          # 直接复制到打包目录
│   └── favicon.ico
│
├── electron-builder.yml             # Electron Builder 打包配置
├── vite.config.ts                   # Vite 配置
├── tsconfig.json                    # TypeScript 总配置
├── tsconfig.node.json               # 主进程 TS 配置（Node 环境）
├── tsconfig.web.json                # 渲染进程 TS 配置（DOM 环境）
├── package.json
├── .eslintrc.cjs
├── .prettierrc
└── README.md
```

---

## 二、构建与工具配置

### 2.1 Vite 配置

```ts
// vite.config.ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'
import electron from 'vite-plugin-electron'
import renderer from 'vite-plugin-electron-renderer'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import Icons from 'unplugin-icons/vite'
import IconsResolver from 'unplugin-icons/resolver'

export default defineConfig(({ mode }) => {
  const isDev = mode === 'development'

  return {
    plugins: [
      vue(),

      // Electron 主进程 + preload
      electron([
        {
          entry: 'electron/main.ts',
          vite: {
            build: {
              outDir: 'dist-electron',
              rollupOptions: {
                external: ['better-sqlite3', 'electron', 'electron-updater'],
              },
            },
          },
        },
        {
          entry: 'electron/preload.ts',
          onstart(options) {
            options.reload()
          },
          vite: {
            build: {
              outDir: 'dist-electron',
            },
          },
        },
      ]),
      renderer(),

      // 自动导入 Vue/Element Plus API
      AutoImport({
        imports: ['vue', 'vue-router', 'pinia'],
        resolvers: [ElementPlusResolver()],
        dts: 'src/auto-imports.d.ts',
      }),

      // 自动注册 Element Plus 组件
      Components({
        resolvers: [
          ElementPlusResolver({ importStyle: 'sass' }),
          IconsResolver({ prefix: 'icon' }),
        ],
        dts: 'src/components.d.ts',
      }),

      // Icon 自动导入
      Icons({
        autoInstall: true,
        compiler: 'vue3',
      }),
    ],

    resolve: {
      alias: {
        '@': resolve(__dirname, 'src'),
        '@common': resolve(__dirname, 'src/components/common'),
        '@business': resolve(__dirname, 'src/components/business'),
        '@hooks': resolve(__dirname, 'src/hooks'),
        '@assets': resolve(__dirname, 'src/assets'),
        '@styles': resolve(__dirname, 'src/styles'),
      },
    },

    css: {
      preprocessorOptions: {
        scss: {
          // 全局注入 Sass 变量和 Mixin，无需手动 @import
          additionalData: `
            @use "@/styles/variables/_index.scss" as *;
            @use "@/styles/mixins/_index.scss" as *;
          `,
          api: 'modern-compiler', // 使用现代 Sass API（更快）
        },
      },
    },

    build: {
      outDir: 'dist',
      emptyOutDir: true,
    },

    server: {
      port: 5173,
      strictPort: true,
    },
  }
})
```

### 2.2 TypeScript 配置

#### `tsconfig.json`（总配置）

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "isolatedModules": true
  },
  "references": [
    { "path": "./tsconfig.web.json" },
    { "path": "./tsconfig.node.json" }
  ],
  "exclude": ["node_modules", "dist", "dist-electron"]
}
```

#### `tsconfig.web.json`（渲染进程）

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "outDir": "dist",
    "paths": {
      "@/*": ["./src/*"],
      "@common/*": ["./src/components/common/*"],
      "@business/*": ["./src/components/business/*"],
      "@hooks/*": ["./src/hooks/*"],
      "@assets/*": ["./src/assets/*"],
      "@styles/*": ["./src/styles/*"]
    },
    "types": ["unplugin-icons/types/vue"]
  },
  "include": ["src/**/*.ts", "src/**/*.vue", "src/**/*.d.ts"]
}
```

#### `tsconfig.node.json`（主进程）

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "lib": ["ES2022"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "outDir": "dist-electron",
    "types": ["node"]
  },
  "include": ["electron/**/*.ts"]
}
```

### 2.3 Sass/CSS 预处理配置

#### 2.3.1 为什么要 `additionalData` 全局注入

传统写法每个 `.vue` 文件都要手动 `@import` 变量和 mixin：

```scss
// ❌ 每个组件都要写，繁琐且易遗漏
<style lang="scss" scoped>
@use '@/styles/variables/_index.scss' as *;
@use '@/styles/mixins/_index.scss' as *;

.my-class {
  color: $color-primary;
  @include flex-center;
}
</style>
```

通过 `vite.config.ts` 中的 `additionalData` 全局注入后，直接使用：

```scss
// ✅ 无需 import，直接使用变量和 mixin
<style lang="scss" scoped>
.my-class {
  color: $color-primary;
  @include flex-center;
}
</style>
```

#### 2.3.2 变量文件结构

```scss
// src/styles/variables/_index.scss — 统一出口
@forward 'colors';
@forward 'typography';
@forward 'spacing';
@forward 'shadows';
@forward 'radius';
@forward 'breakpoints';
@forward 'zindex';
```

```scss
// src/styles/variables/_colors.scss
// ⚠️ Sass 变量仅用于编译时；运行时主题切换用 CSS 变量
$color-primary:        #6366F1;
$color-primary-light:  #818CF8;
$color-primary-dark:   #4F46E5;

$color-success: #22C55E;
$color-warning: #F59E0B;
$color-danger:  #EF4444;
$color-info:    #3B82F6;

// 中性色（亮色模式）
$color-bg-base:        #FFFFFF;
$color-bg-secondary:   #F8FAFC;
$color-bg-tertiary:    #F1F5F9;
$color-text-primary:   #0F172A;
$color-text-secondary: #475569;
$color-text-disabled:  #94A3B8;
$color-border:         #E2E8F0;

// 暗色模式
$dark-bg-base:         #0F172A;
$dark-bg-secondary:    #1E293B;
$dark-bg-tertiary:     #334155;
$dark-text-primary:    #F1F5F9;
$dark-text-secondary:  #94A3B8;
$dark-border:          #334155;
```

```scss
// src/styles/variables/_typography.scss
$font-family-base:    'Inter', 'PingFang SC', 'Microsoft YaHei', sans-serif;
$font-family-mono:    'JetBrains Mono', 'Fira Code', 'Consolas', monospace;

$font-size-xs:   12px;
$font-size-sm:   13px;
$font-size-base: 14px;
$font-size-md:   16px;
$font-size-lg:   18px;
$font-size-xl:   20px;
$font-size-2xl:  24px;
$font-size-3xl:  30px;

$line-height-tight:  1.25;
$line-height-base:   1.5;
$line-height-relaxed: 1.75;

$font-weight-normal:  400;
$font-weight-medium:  500;
$font-weight-semibold: 600;
$font-weight-bold:    700;
```

```scss
// src/styles/variables/_spacing.scss
$spacing-xs:  4px;
$spacing-sm:  8px;
$spacing-md:  16px;
$spacing-lg:  24px;
$spacing-xl:  32px;
$spacing-2xl: 48px;
$spacing-3xl: 64px;
```

```scss
// src/styles/variables/_radius.scss
$radius-sm:   4px;
$radius-base: 8px;
$radius-md:   12px;
$radius-lg:   16px;
$radius-xl:   24px;
$radius-full: 9999px;
```

```scss
// src/styles/variables/_shadows.scss
$shadow-sm:   '0 1px 2px 0 rgba(0, 0, 0, 0.05)';
$shadow-base: '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px -1px rgba(0, 0, 0, 0.1)';
$shadow-md:   '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1)';
$shadow-lg:   '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -4px rgba(0, 0, 0, 0.1)';
$shadow-xl:   '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)';
```

```scss
// src/styles/variables/_zindex.scss
$z-sidebar:     100;
$z-header:      200;
$z-dialog:      1000;
$z-drawer:      1000;
$z-dropdown:    1100;
$z-tooltip:     1200;
$z-contextmenu: 1300;
$z-notification: 1400;
$z-loading:     2000;
```

#### 2.3.3 Mixin 文件结构

```scss
// src/styles/mixins/_index.scss — 统一出口
@forward 'flex';
@forward 'text';
@forward 'scrollbar';
@forward 'responsive';
@forward 'button';
```

```scss
// src/styles/mixins/_flex.scss
@mixin flex-center {
  display: flex;
  align-items: center;
  justify-content: center;
}

@mixin flex-between {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

@mixin flex-column {
  display: flex;
  flex-direction: column;
}

@mixin inline-flex-center {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
```

```scss
// src/styles/mixins/_text.scss
@mixin text-ellipsis($lines: 1) {
  @if $lines == 1 {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  } @else {
    display: -webkit-box;
    -webkit-line-clamp: $lines;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
}

@mixin text-xs { font-size: $font-size-xs; line-height: $line-height-base; }
@mixin text-sm { font-size: $font-size-sm; line-height: $line-height-base; }
@mixin text-base { font-size: $font-size-base; line-height: $line-height-base; }
@mixin text-md { font-size: $font-size-md; line-height: $line-height-base; }
@mixin text-lg { font-size: $font-size-lg; line-height: $line-height-tight; }
```

```scss
// src/styles/mixins/_scrollbar.scss
@mixin custom-scrollbar($width: 6px, $track: transparent, $thumb: #cbd5e1) {
  &::-webkit-scrollbar { width: $width; height: $width; }
  &::-webkit-scrollbar-track { background: $track; }
  &::-webkit-scrollbar-thumb {
    background: $thumb;
    border-radius: 3px;
    &:hover { background: darken($thumb, 10%); }
  }
}
```

```scss
// src/styles/mixins/_responsive.scss
@mixin mobile  { @media (max-width: #{$breakpoint-sm - 1px}) { @content; } }
@mixin tablet  { @media (min-width: $breakpoint-sm) and (max-width: #{$breakpoint-lg - 1px}) { @content; } }
@mixin desktop { @media (min-width: $breakpoint-lg) { @content; } }
```

### 2.4 Icon 图标方案

采用**双轨制**：Element Plus Icons 用于通用 UI 图标，自定义 SVG 用于业务/品牌图标。

#### 2.4.1 安装依赖

```bash
npm install @element-plus/icons-vue
npm install -D unplugin-icons unplugin-vue-components
```

#### 2.4.2 AppIcon 组件设计（统一入口）

```vue
<!-- src/components/common/AppIcon.vue -->
<script setup lang="ts">
import { computed } from 'vue'

/**
 * 统一图标组件
 * - 优先使用自定义 SVG（从 src/assets/images/icons/ 加载）
 * - 其次使用 Element Plus Icons
 * - 也支持 unplugin-icons 的 Icon{Name} 导入
 */
const props = withDefaults(defineProps<{
  name: string           // 图标标识
  size?: number | string // px
  color?: string         // CSS 颜色值
  type?: 'svg' | 'el'    // 强制指定类型
}>(), {
  size: 20,
  type: undefined,
})

const iconSize = computed(() =>
  typeof props.size === 'number' ? `${props.size}px` : props.size
)

const svgSrc = computed(() => {
  if (props.type === 'el') return null
  // 尝试加载自定义 SVG
  try {
    return new URL(`@/assets/images/icons/${props.name}.svg`, import.meta.url).href
  } catch {
    return null
  }
})
</script>

<template>
  <!-- 自定义 SVG -->
  <img
    v-if="svgSrc"
    :src="svgSrc"
    :style="{ width: iconSize, height: iconSize }"
    class="app-icon app-icon--svg"
    :alt="name"
  />
  <!-- Element Plus Icon（通过 unplugin-vue-components 自动注册） -->
  <el-icon v-else :size="iconSize" :color="color" class="app-icon">
    <component :is="name" />
  </el-icon>
</template>

<style lang="scss" scoped>
.app-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;

  &--svg {
    object-fit: contain;
  }
}
</style>
```

#### 2.4.3 使用方式

```vue
<template>
  <!-- 自定义 SVG 图标（需放在 src/assets/images/icons/ 下） -->
  <AppIcon name="knowledge" :size="24" />

  <!-- Element Plus Icons（自动导入，无需手动 import） -->
  <AppIcon name="Search" :size="16" color="#94a3b8" />

  <!-- unplugin-icons 方式（可选）：直接使用 Icon{Name} -->
  <IconEpEdit :size="16" />
</template>
```

### 2.5 自动导入配置

#### 2.5.1 效果对比

```ts
// ❌ 手动导入（繁琐）
import { ref, computed, watch, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Search } from '@element-plus/icons-vue'

// ✅ 自动导入后 — 直接使用，零 import
const router = useRouter()
const count = ref(0)
ElMessage.success('操作成功')
```

#### 2.5.2 `auto-imports.d.ts` 自动生成的内容（示例）

```ts
// 由 unplugin-auto-import 自动生成，无需手动维护
declare global {
  const ref: typeof import('vue')['ref']
  const computed: typeof import('vue')['computed']
  const watch: typeof import('vue')['watch']
  const onMounted: typeof import('vue')['onMounted']
  const useRouter: typeof import('vue-router')['useRouter']
  const useRoute: typeof import('vue-router')['useRoute']
  const ElMessage: typeof import('element-plus/es')['ElMessage']
  // ... 更多
}
```

### 2.6 ESLint + Prettier

```js
// .eslintrc.cjs
module.exports = {
  root: true,
  env: { browser: true, node: true, es2022: true },
  extends: [
    'eslint:recommended',
    '@vue/typescript/recommended',
    'plugin:vue/vue3-recommended',
    'prettier',
  ],
  parser: 'vue-eslint-parser',
  parserOptions: { parser: '@typescript-eslint/parser', ecmaVersion: 'latest' },
  rules: {
    'vue/multi-word-component-names': 'off',
    '@typescript-eslint/no-explicit-any': 'warn',
    '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
  },
}
```

```json
// .prettierrc
{
  "semi": false,
  "singleQuote": true,
  "trailingComma": "all",
  "printWidth": 100,
  "tabWidth": 2,
  "arrowParens": "avoid",
  "endOfLine": "lf"
}
```

---

## 三、路由设计

### 3.1 路由清单

```
/                          →  HomeView.vue                   首页 Dashboard
/knowledge                 →  redirect → /knowledge/list
  /knowledge/list           →  KnowledgeListPage.vue          知识库列表
  /knowledge/:id            →  KnowledgeDetailPage.vue        知识库详情
/agent                     →  redirect → /agent/list
  /agent/list               →  AgentListPage.vue              智能体列表
  /agent/:id                →  AgentDetailPage.vue            智能体详情/编辑
/chat                      →  ChatPage.vue                   对话主页
  /chat/:sessionId          →  ChatPage.vue                   指定会话（复用）
/user                      →  redirect → /user/profile
  /user/profile             →  UserProfilePage.vue            用户资料
  /user/settings            →  UserSettingsPage.vue           用户设置
```

### 3.2 路由配置

```ts
// src/router/routes.ts
import type { RouteRecordRaw } from 'vue-router'
import AppLayout from '@/layout/AppLayout.vue'

export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: AppLayout,
    redirect: '/home',
    children: [
      {
        path: 'home',
        name: 'Home',
        component: () => import('@/views/HomeView.vue'),
        meta: { title: '首页', icon: 'HomeFilled' },
      },
      {
        path: 'knowledge',
        name: 'Knowledge',
        redirect: '/knowledge/list',
        meta: { title: '知识库', icon: 'Reading' },
        children: [
          {
            path: 'list',
            name: 'KnowledgeList',
            component: () => import('@/views/knowledge/KnowledgeListPage.vue'),
            meta: { title: '知识库列表' },
          },
          {
            path: ':id',
            name: 'KnowledgeDetail',
            component: () => import('@/views/knowledge/KnowledgeDetailPage.vue'),
            meta: { title: '知识库详情' },
          },
        ],
      },
      {
        path: 'agent',
        name: 'Agent',
        redirect: '/agent/list',
        meta: { title: '智能体', icon: 'Cpu' },
        children: [
          {
            path: 'list',
            name: 'AgentList',
            component: () => import('@/views/agent/AgentListPage.vue'),
            meta: { title: '智能体列表' },
          },
          {
            path: ':id',
            name: 'AgentDetail',
            component: () => import('@/views/agent/AgentDetailPage.vue'),
            meta: { title: '智能体详情' },
          },
        ],
      },
      {
        path: 'chat',
        name: 'Chat',
        component: () => import('@/views/chat/ChatPage.vue'),
        meta: { title: 'AI 对话', icon: 'ChatDotRound' },
      },
      {
        path: 'chat/:sessionId',
        name: 'ChatSession',
        component: () => import('@/views/chat/ChatPage.vue'),
        meta: { title: '对话' },
      },
      {
        path: 'user',
        name: 'User',
        redirect: '/user/profile',
        meta: { title: '用户', icon: 'User' },
        children: [
          {
            path: 'profile',
            name: 'UserProfile',
            component: () => import('@/views/user/UserProfilePage.vue'),
            meta: { title: '个人资料' },
          },
          {
            path: 'settings',
            name: 'UserSettings',
            component: () => import('@/views/user/UserSettingsPage.vue'),
            meta: { title: '设置' },
          },
        ],
      },
    ],
  },
]
```

### 3.3 路由守卫

```ts
// src/router/index.ts
import { createRouter, createWebHashHistory } from 'vue-router'
import { routes } from './routes'

const router = createRouter({
  // Electron 环境使用 hash 路由，避免文件协议问题
  history: createWebHashHistory(),
  routes,
})

router.beforeEach((to, _from, next) => {
  // 可在此检查用户初始化状态
  // const userStore = useUserStore()
  // if (!userStore.isInitialized && to.name !== 'UserProfile') {
  //   return next('/user/profile')
  // }
  next()
})

router.afterEach(to => {
  document.title = `${to.meta.title || 'AI 智能平台'} | AI Platform`
})

export default router
```

---

## 四、组件体系

### 4.1 分层原则

```
┌─────────────────────────────────────────┐
│   Views（页面 — 路由对应的顶层组件）       │
│   ↓ 组装业务组件 + 通用组件               │
├─────────────────────────────────────────┤
│   Business Components（业务组件）          │
│   仅在特定模块内使用，可访问 Store         │
│   ↓ 组合通用组件 + 业务逻辑               │
├─────────────────────────────────────────┤
│   Common Components（通用组件）            │
│   跨项目复用，无业务逻辑，仅靠 props/slots │
│   ↓ 对 Element Plus 的二次封装            │
├─────────────────────────────────────────┤
│   Element Plus（基础 UI 库）              │
└─────────────────────────────────────────┘
```

### 4.2 通用组件清单

| 组件 | 用途 | 关键 Props |
|------|------|-----------|
| `AppIcon` | 统一图标代理（SVG + Element Icons） | `name`, `size`, `color`, `type` |
| `AppCard` | 卡片容器（hover 动效、阴影层级） | `shadow`, `padding`, `clickable`, `borderless` |
| `AppDialog` | 对话框（统一标题栏、拖拽、全屏） | `visible`, `title`, `width`, `fullscreen`, `confirmLoading`, `showFooter` |
| `AppDrawer` | 侧边抽屉 | `visible`, `title`, `size`, `direction` |
| `AppTable` | 表格（空状态、加载、列配置持久化） | `columns`, `data`, `loading`, `emptyText`, `rowKey`, `selection` |
| `AppForm` | 表单容器（统一校验样式、label 对齐） | `model`, `rules`, `labelWidth`, `disabled`, `loading` |
| `AppEmpty` | 空状态占位 | `description`, `image`, `imageSize` |
| `AppLoading` | 加载骨架屏/旋转动画 | `type`(skeleton/spin), `rows`, `loading` |
| `AppPagination` | 分页（预置中文、紧凑布局） | `total`, `page`, `pageSize`, `layout` |
| `AppContextMenu` | 右键菜单（自动计算位置避免溢出） | `items`, `position`, `visible` |
| `AppUpload` | 文件拖拽/点击上传 | `accept`, `multiple`, `maxSize`, `drag` |
| `AppMarkdown` | Markdown 渲染（代码高亮、数学公式） | `source`, `theme`, `showCopy` |
| `AppLogo` | 品牌 Logo（支持收起态） | `collapsed`, `size` |

### 4.3 业务组件清单

| 模块 | 组件 | 职责 |
|------|------|------|
| 知识库 | `KnowledgeCard` | 展示一个知识库的摘要卡片（名称、文档数、更新时间） |
| | `KnowledgeList` | 卡片网格/列表视图切换容器 |
| | `KnowledgeUpload` | 上传文档 + 进度条 + 状态提示 |
| | `KnowledgeSearch` | 全文检索输入框（带防抖） |
| | `KnowledgeDetailDrawer` | 文档内容预览侧边抽屉 |
| 智能体 | `AgentCard` | 智能体摘要卡片 |
| | `AgentList` | 列表展示容器 |
| | `AgentConfigForm` | 智能体配置表单（模型/Prompt/参数/知识库关联） |
| | `AgentSelector` | 对话中切换智能体的下拉选择器 |
| 对话 | `ChatContainer` | 消息列表 + 输入框总容器 |
| | `ChatMessage` | 单条气泡（用户/AI、Markdown、引用、操作按钮） |
| | `ChatInput` | 输入框 + 发送 + 停止生成 + 附件 |
| | `ChatSessionList` | 左侧历史会话列表 |
| | `ChatSessionItem` | 单个会话条目（右键重命名/删除/置顶） |
| | `ChatThinking` | AI 思考动画（三点跳动） |
| | `ChatToolbar` | 对话操作栏（清空/导出/切换模型/新建） |
| 用户 | `UserAvatar` | 头像展示 + 上传裁剪入口 |
| | `UserInfoCard` | 用户信息展示卡 |
| | `UserSettingsForm` | 通用/外观/快捷键设置表单 |

### 4.4 组件设计约束

- **Props 优先**：通用组件不直接访问 Store，逻辑通过 props/emit 传递
- **Slot 开放**：容器组件预留 `#header`、`#footer`、`#empty`、`#actions` 等插槽
- **v-model 统一**：对话框/抽屉用 `v-model:visible`，表单用 `v-model:model`
- **defineExpose**：需要父组件调用的方法（如 `reset()`）通过 `defineExpose` 暴露

---

## 五、Hooks 组合式函数体系

> Hooks 是 Vue3 组合式 API 的核心复用手段。本项目的 Hooks 分为**框架级**（跨项目复用）和**业务级**（本项目专用）。

### 5.1 Hooks 清单

| Hook | 层级 | 功能 | 返回 |
|------|------|------|------|
| `useIPC` | 框架 | 统一的 IPC 调用 + 类型安全 | `{ invoke }` |
| `useTheme` | 框架 | 主题切换（亮/暗/跟随系统） | `{ theme, setTheme, isDark }` |
| `useAsync` | 框架 | 异步操作封装（loading/error/data） | `{ execute, data, loading, error }` |
| `usePagination` | 框架 | 分页状态管理 | `{ page, pageSize, total, handleChange, reset }` |
| `useDebounce` | 框架 | 防抖 | `debouncedFn` |
| `useThrottle` | 框架 | 节流 | `throttledFn` |
| `useConfirm` | 框架 | 确认对话框 Promise 化 | `confirm(title, message)` |
| `useMessage` | 框架 | 消息提示二次封装（统一样式） | `{ success, error, warning, info }` |
| `useClipboard` | 框架 | 剪贴板读写 | `{ copy, read, copied }` |
| `useKeyboard` | 框架 | 键盘快捷键注册/注销 | `{ register, unregister }` |
| `useContextMenu` | 框架 | 右键菜单位置计算（自动防溢出） | `{ position, open, close }` |
| `useFileImport` | 框架 | 文件拖拽/点击导入 | `{ files, importing, openDialog, dropZoneProps }` |
| `useResize` | 框架 | 窗口/元素尺寸 ResizeObserver | `{ width, height }` |
| `useStorage` | 框架 | localStorage 响应式封装 | `storedValue`（Ref） |
| `useStreaming` | 业务 | 流式数据累积处理 | `{ content, isStreaming, consume, reset }` |
| `useKnowledgeSearch` | 业务 | 知识库搜索（防抖 + 高亮） | `{ query, results, searching, search }` |
| `useChatScroll` | 业务 | 对话自动滚动到底部 | `{ containerRef, scrollToBottom, isAtBottom }` |

### 5.2 核心 Hooks 实现

#### `useIPC`

```ts
// src/hooks/useIPC.ts
import type { IPCChannelMap } from '@/types/electron'

/**
 * 统一的 IPC 调用封装
 * 调用主进程方法：await invoke('knowledge:list', { page: 1 })
 */
export function useIPC() {
  async function invoke<T extends keyof IPCChannelMap>(
    channel: T,
    ...args: IPCChannelMap[T]['params']
  ): Promise<IPCChannelMap[T]['return']> {
    if (!window.electronAPI) {
      throw new Error('[useIPC] electronAPI 不可用，请在 Electron 环境中运行')
    }
    return window.electronAPI.invoke(channel, ...args)
  }

  return { invoke }
}
```

#### `useAsync`

```ts
// src/hooks/useAsync.ts
import { ref, type Ref, type UnwrapRef } from 'vue'

/**
 * 异步操作封装 — 统一管理 loading / error / data 三元态
 *
 * @example
 * const { execute, data, loading, error } = useAsync(() => knowledgeAPI.list({ page: 1 }))
 * await execute()
 */
export function useAsync<T, Args extends unknown[] = []>(
  fn: (...args: Args) => Promise<T>,
) {
  const data: Ref<UnwrapRef<T> | null> = ref(null)
  const loading = ref(false)
  const error = ref<Error | null>(null)

  async function execute(...args: Args): Promise<T | null> {
    loading.value = true
    error.value = null
    try {
      const result = await fn(...args)
      data.value = result as UnwrapRef<T>
      return result
    } catch (e) {
      error.value = e instanceof Error ? e : new Error(String(e))
      return null
    } finally {
      loading.value = false
    }
  }

  return { execute, data, loading, error }
}
```

#### `useDebounce`

```ts
// src/hooks/useDebounce.ts
/**
 * 防抖封装
 *
 * @example
 * const debouncedSearch = useDebounce((query: string) => api.search(query), 300)
 */
export function useDebounce<T extends (...args: unknown[]) => void>(
  fn: T,
  delay = 300,
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout> | null = null
  return (...args: Parameters<T>) => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => fn(...args), delay)
  }
}
```

#### `useConfirm`

```ts
// src/hooks/useConfirm.ts
import { ElMessageBox } from 'element-plus'

/**
 * 确认对话框 Promise 化
 *
 * @example
 * const confirmed = await confirm('确定要删除吗？', '此操作不可撤销')
 * if (confirmed) { ... }
 */
export function useConfirm() {
  async function confirm(
    message: string,
    title = '提示',
    options?: { confirmText?: string; cancelText?: string; type?: 'warning' | 'info' | 'error' },
  ): Promise<boolean> {
    try {
      await ElMessageBox.confirm(message, title, {
        confirmButtonText: options?.confirmText ?? '确定',
        cancelButtonText: options?.cancelText ?? '取消',
        type: options?.type ?? 'warning',
      })
      return true
    } catch {
      return false
    }
  }

  return { confirm }
}
```

#### `useKeyboard`

```ts
// src/hooks/useKeyboard.ts
import { onMounted, onUnmounted } from 'vue'

type KeyHandler = (e: KeyboardEvent) => void
type Shortcut = { key: string; ctrl?: boolean; shift?: boolean; alt?: boolean; handler: KeyHandler }

/**
 * 键盘快捷键注册
 *
 * @example
 * const { register } = useKeyboard()
 * register({ key: 'k', ctrl: true, handler: () => openSearch() })
 */
export function useKeyboard() {
  const shortcuts = new Map<string, Shortcut>()

  function register(shortcut: Shortcut) {
    const id = `${shortcut.ctrl ? 'C-' : ''}${shortcut.shift ? 'S-' : ''}${shortcut.key}`
    shortcuts.set(id, shortcut)
  }

  function unregister(shortcut: Shortcut) {
    const id = `${shortcut.ctrl ? 'C-' : ''}${shortcut.shift ? 'S-' : ''}${shortcut.key}`
    shortcuts.delete(id)
  }

  function handleKeydown(e: KeyboardEvent) {
    for (const [, s] of shortcuts) {
      const keyMatch = e.key.toLowerCase() === s.key.toLowerCase()
      const ctrlMatch = !!s.ctrl === (e.ctrlKey || e.metaKey)
      const shiftMatch = !!s.shift === e.shiftKey
      if (keyMatch && ctrlMatch && shiftMatch) {
        e.preventDefault()
        s.handler(e)
        return
      }
    }
  }

  onMounted(() => document.addEventListener('keydown', handleKeydown))
  onUnmounted(() => document.removeEventListener('keydown', handleKeydown))

  return { register, unregister }
}
```

#### `useStorage`

```ts
// src/hooks/useStorage.ts
import { ref, watch, type Ref } from 'vue'

/**
 * 响应式 localStorage 封装
 *
 * @example
 * const sidebarCollapsed = useStorage('app:sidebar-collapsed', false)
 * // 读写自动同步到 localStorage
 */
export function useStorage<T>(key: string, defaultValue: T): Ref<T> {
  const stored = localStorage.getItem(key)
  const data = ref<T>(stored ? JSON.parse(stored) : defaultValue) as Ref<T>

  watch(
    data,
    val => {
      if (val === undefined || val === null) {
        localStorage.removeItem(key)
      } else {
        localStorage.setItem(key, JSON.stringify(val))
      }
    },
    { deep: true },
  )

  return data
}
```

#### `useStreaming`

```ts
// src/hooks/useStreaming.ts
import { ref, readonly } from 'vue'

/**
 * 流式数据累积处理 — 用于 AI 对话的 SSE/stream 响应
 *
 * @example
 * const { content, isStreaming, consume, reset } = useStreaming()
 * // 收到 chunk 时：consume(chunk)
 * // 结束时：isStreaming = false, content 为完整文本
 */
export function useStreaming() {
  const content = ref('')
  const isStreaming = ref(false)

  function consume(chunk: string) {
    isStreaming.value = true
    content.value += chunk
  }

  function start() {
    isStreaming.value = true
  }

  function finish() {
    isStreaming.value = false
  }

  function reset() {
    content.value = ''
    isStreaming.value = false
  }

  return {
    content: readonly(content),
    isStreaming: readonly(isStreaming),
    consume,
    start,
    finish,
    reset,
  }
}
```

---

## 六、主题系统设计

### 6.1 设计理念

采用 **CSS 变量驱动** 的运行时主题切换方案，而非 Sass 编译时方案：

- **亮点**：Sass 变量仅用于编译时；运行时主题切换靠 CSS 变量（`--color-*`）
- **优势**：一键切换亮/暗，无需重新编译，支持跟随系统
- **原理**：`<html>` 上切换 `[data-theme="dark"]` 属性，CSS 变量值随之变化

### 6.2 主题变量定义

```scss
// src/styles/themes/_light.scss
:root,
[data-theme='light'] {
  --color-bg-base:        #FFFFFF;
  --color-bg-secondary:   #F8FAFC;
  --color-bg-tertiary:    #F1F5F9;
  --color-bg-elevated:    #FFFFFF;

  --color-text-primary:   #0F172A;
  --color-text-secondary: #475569;
  --color-text-tertiary:  #94A3B8;
  --color-text-inverse:   #FFFFFF;

  --color-border:         #E2E8F0;
  --color-border-light:   #F1F5F9;

  --color-surface-hover:  #F1F5F9;
  --color-surface-active: #E2E8F0;

  --shadow-sm:   0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --shadow-base: 0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px -1px rgba(0, 0, 0, 0.1);
  --shadow-md:   0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1);
  --shadow-lg:   0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -4px rgba(0, 0, 0, 0.1);

  --sidebar-bg:  #F8FAFC;
  --header-bg:   rgba(255, 255, 255, 0.8);

  color-scheme: light;
}
```

```scss
// src/styles/themes/_dark.scss
[data-theme='dark'] {
  --color-bg-base:        #0F172A;
  --color-bg-secondary:   #1E293B;
  --color-bg-tertiary:    #334155;
  --color-bg-elevated:    #1E293B;

  --color-text-primary:   #F1F5F9;
  --color-text-secondary: #94A3B8;
  --color-text-tertiary:  #64748B;
  --color-text-inverse:   #0F172A;

  --color-border:         #334155;
  --color-border-light:   #1E293B;

  --color-surface-hover:  #334155;
  --color-surface-active: #475569;

  --shadow-sm:   0 1px 2px 0 rgba(0, 0, 0, 0.3);
  --shadow-base: 0 1px 3px 0 rgba(0, 0, 0, 0.4), 0 1px 2px -1px rgba(0, 0, 0, 0.3);
  --shadow-md:   0 4px 6px -1px rgba(0, 0, 0, 0.4), 0 2px 4px -2px rgba(0, 0, 0, 0.3);
  --shadow-lg:   0 10px 15px -3px rgba(0, 0, 0, 0.4), 0 4px 6px -4px rgba(0, 0, 0, 0.3);

  --sidebar-bg:  #0F172A;
  --header-bg:   rgba(15, 23, 42, 0.8);

  color-scheme: dark;
}
```

### 6.3 useTheme Hook

```ts
// src/hooks/useTheme.ts
import { ref, watchEffect } from 'vue'
import { useStorage } from './useStorage'

export type Theme = 'light' | 'dark' | 'system'

export function useTheme() {
  const preference = useStorage<Theme>('app:theme', 'system')
  const isDark = ref(false)

  // 监听系统主题变化
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')

  function getEffectiveTheme(): 'light' | 'dark' {
    if (preference.value === 'system') {
      return mediaQuery.matches ? 'dark' : 'light'
    }
    return preference.value
  }

  function applyTheme(effective: 'light' | 'dark') {
    document.documentElement.setAttribute('data-theme', effective)
    isDark.value = effective === 'dark'
  }

  // 初始应用 + 响应变化
  watchEffect(() => applyTheme(getEffectiveTheme()))

  mediaQuery.addEventListener('change', () => {
    if (preference.value === 'system') {
      applyTheme(mediaQuery.matches ? 'dark' : 'light')
    }
  })

  function setTheme(theme: Theme) {
    preference.value = theme
  }

  function toggle() {
    setTheme(isDark.value ? 'light' : 'dark')
  }

  return { theme: preference, isDark, setTheme, toggle }
}
```

### 6.4 Element Plus 主题覆盖

```scss
// src/styles/element-overrides.scss
// 将 Element Plus CSS 变量映射到项目设计令牌
@use './variables/_colors.scss' as *;

:root {
  // 覆盖 Element Plus 核心变量
  --el-color-primary:        #{$color-primary};
  --el-color-primary-light-3: #{$color-primary-light};
  --el-color-primary-dark-2:  #{$color-primary-dark};

  --el-color-success: #{$color-success};
  --el-color-warning: #{$color-warning};
  --el-color-danger:  #{$color-danger};
  --el-color-info:    #{$color-info};

  --el-border-radius-base: 8px;
  --el-border-radius-small: 4px;

  --el-font-family: 'Inter', 'PingFang SC', 'Microsoft YaHei', sans-serif;

  // 对话框
  --el-dialog-border-radius: 12px;
  --el-dialog-padding-primary: 24px;

  // 菜单
  --el-menu-bg-color: transparent;
  --el-menu-hover-bg-color: var(--color-surface-hover);
}
```

### 6.5 全局样式入口

```scss
// src/styles/index.scss
@use 'reset';
@use 'variables/_index.scss';
@use 'themes/light';
@use 'themes/dark';
@use 'global';
@use 'element-overrides';
@use 'transitions';
```

```scss
// src/styles/global.scss
html, body {
  font-family: $font-family-base;
  font-size: $font-size-base;
  line-height: $line-height-base;
  color: var(--color-text-primary);
  background-color: var(--color-bg-base);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  margin: 0;
  padding: 0;
}

#app {
  width: 100vw;
  height: 100vh;
  overflow: hidden;
}

// 统一滚动条
body {
  @include custom-scrollbar;
}
```

---

## 七、状态管理（Pinia）

### 7.1 Store 划分

| Store | 职责 | 关键 State |
|-------|------|-----------|
| `useAppStore` | 全局应用配置 | `sidebarCollapsed`, `theme`, `locale` |
| `useUserStore` | 用户信息 | `currentUser`, `isInitialized`, `preferences` |
| `useKnowledgeStore` | 知识库 | `list`, `current`, `searchQuery`, `pagination` |
| `useAgentStore` | 智能体 | `list`, `current`, `activeAgentId` |
| `useChatStore` | 对话 | `sessions`, `activeSessionId`, `messages`（按 sessionId 索引）, `isStreaming` |

### 7.2 Store 模板

```ts
// src/stores/useKnowledgeStore.ts
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { KnowledgeBase, KnowledgeQuery } from '@/types/knowledge'
import type { PaginatedResponse } from '@/types/api'
import { knowledgeAPI } from '@/api/modules/knowledge.api'

export const useKnowledgeStore = defineStore('knowledge', () => {
  // ── State ──
  const list = ref<KnowledgeBase[]>([])
  const current = ref<KnowledgeBase | null>(null)
  const loading = ref(false)
  const pagination = ref({ page: 1, pageSize: 20, total: 0 })

  // ── Getters ──
  const hasList = computed(() => list.value.length > 0)

  // ── Actions ──
  async function fetchList(query: KnowledgeQuery) {
    loading.value = true
    try {
      const res: PaginatedResponse<KnowledgeBase> = await knowledgeAPI.list(query)
      list.value = res.data
      pagination.value.total = res.total
    } finally {
      loading.value = false
    }
  }

  async function fetchById(id: string) {
    current.value = await knowledgeAPI.detail(id)
  }

  async function create(data: Partial<KnowledgeBase>) {
    await knowledgeAPI.create(data)
  }

  async function remove(id: string) {
    await knowledgeAPI.remove(id)
    list.value = list.value.filter(k => k.id !== id)
  }

  return { list, current, loading, pagination, hasList, fetchList, fetchById, create, remove }
})
```

### 7.3 使用约束

```ts
// ✅ 组件中按需使用，避免一个组件引用 5+ Store
const chatStore = useChatStore()

// ✅ 复杂异步逻辑走 Store action，组件仅 dispatch
await knowledgeStore.fetchList(query)

// ✅ 需要解构的响应式属性走 storeToRefs
const { sessions, activeSessionId } = storeToRefs(chatStore)

// ❌ 禁止 Store 中直接操作 DOM、调用 router
// ❌ 禁止组件中直接调用 IPC（必须走 API → IPC 链）
```

---

## 八、API 层与 IPC 通信设计

### 8.1 分层架构

```
┌─ 组件 / Store ────────────────────────────────────┐
│  调用 API 模块方法                                  │
├─ API 模块（src/api/modules/*.api.ts）─────────────┤
│  封装业务语义，调用 useIPC                          │
├─ useIPC Hook（src/hooks/useIPC.ts）───────────────┤
│  类型安全的 invoke，调用 window.electronAPI         │
├─ Preload（electron/preload.ts）───────────────────┤
│  contextBridge 暴露 electronAPI                    │
├─ IPC Handler（electron/ipc/*.ipc.ts）─────────────┤
│  ipcMain.handle 注册，参数校验                      │
├─ Service（electron/services/*.service.ts）────────┤
│  纯业务逻辑，数据库操作                             │
├─ SQLite3（better-sqlite3）───────────────────────┤
│  数据持久化                                        │
└──────────────────────────────────────────────────┘
```

### 8.2 IPC 通道命名规范

```
<模块>:<动作>
```

| 通道 | 参数 | 返回值 |
|------|------|--------|
| `knowledge:list` | `KnowledgeQuery` | `PaginatedResponse<KnowledgeBase>` |
| `knowledge:detail` | `id: string` | `KnowledgeBase` |
| `knowledge:create` | `data: Partial<KnowledgeBase>` | `KnowledgeBase` |
| `knowledge:update` | `id, data` | `KnowledgeBase` |
| `knowledge:remove` | `id` | `void` |
| `knowledge:search` | `query: string` | `KnowledgeDocument[]` |
| `agent:list` | — | `Agent[]` |
| `agent:detail` | `id` | `Agent` |
| `agent:create` | `data` | `Agent` |
| `agent:update` | `id, data` | `Agent` |
| `agent:remove` | `id` | `void` |
| `chat:send` | `sessionId, message` | 流式返回 `AsyncIterable<string>` |
| `chat:sessions` | `query` | `PaginatedResponse<ChatSession>` |
| `chat:messages` | `sessionId` | `ChatMessage[]` |
| `chat:create-session` | `agentId?, title?` | `ChatSession` |
| `chat:delete-session` | `id` | `void` |
| `chat:rename-session` | `id, title` | `void` |
| `chat:stream-chunk` | （主→渲染推送） | `string` |
| `file:open-dialog` | `options` | `string[] \| null` |
| `file:read-text` | `filePath` | `string` |
| `user:profile` | — | `User` |
| `user:update-profile` | `data` | `User` |
| `app:get-version` | — | `string` |
| `app:check-update` | — | `UpdateInfo \| null` |
| `app:install-update` | — | `void` |

### 8.3 Preload 脚本

```ts
// electron/preload.ts
import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  /** 通用 IPC 调用 */
  invoke: (channel: string, ...args: unknown[]) => ipcRenderer.invoke(channel, ...args),

  /** 监听流式消息 */
  onStreamChunk: (callback: (chunk: string) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, chunk: string) => callback(chunk)
    ipcRenderer.on('chat:stream-chunk', handler)
    return () => ipcRenderer.removeListener('chat:stream-chunk', handler)
  },

  /** 监听更新事件 */
  onUpdateAvailable: (callback: (info: unknown) => void) => {
    const handler = (_e: Electron.IpcRendererEvent, info: unknown) => callback(info)
    ipcRenderer.on('app:update-available', handler)
    return () => ipcRenderer.removeListener('app:update-available', handler)
  },

  onUpdateProgress: (callback: (progress: number) => void) => {
    const handler = (_e: Electron.IpcRendererEvent, progress: number) => callback(progress)
    ipcRenderer.on('app:update-progress', handler)
    return () => ipcRenderer.removeListener('app:update-progress', handler)
  },
})
```

### 8.4 渲染进程类型声明

```ts
// src/env.d.ts（补充）
declare global {
  interface Window {
    electronAPI: {
      invoke: <T = unknown>(channel: string, ...args: unknown[]) => Promise<T>
      onStreamChunk: (callback: (chunk: string) => void) => () => void
      onUpdateAvailable: (callback: (info: unknown) => void) => () => void
      onUpdateProgress: (callback: (progress: number) => void) => () => void
    }
  }
}
```

### 8.5 API 模块模板

```ts
// src/api/modules/knowledge.api.ts
import { useIPC } from '@/hooks/useIPC'
import type { KnowledgeBase, KnowledgeDocument, KnowledgeQuery } from '@/types/knowledge'
import type { PaginatedResponse } from '@/types/api'

export const knowledgeAPI = {
  list: (query: KnowledgeQuery) =>
    useIPC().invoke<PaginatedResponse<KnowledgeBase>>('knowledge:list', query),

  detail: (id: string) =>
    useIPC().invoke<KnowledgeBase>('knowledge:detail', id),

  create: (data: Partial<KnowledgeBase>) =>
    useIPC().invoke<KnowledgeBase>('knowledge:create', data),

  update: (id: string, data: Partial<KnowledgeBase>) =>
    useIPC().invoke<KnowledgeBase>('knowledge:update', id, data),

  remove: (id: string) =>
    useIPC().invoke<void>('knowledge:remove', id),

  search: (query: string) =>
    useIPC().invoke<KnowledgeDocument[]>('knowledge:search', query),
}
```

> **注意**：`useIPC()` 每次调用返回同一个单例，不会重复创建。也可改造为模块级单例：

```ts
// 更优：模块级单例，避免每次调用 useIPC()
const { invoke } = useIPC()

export const knowledgeAPI = {
  list: (query: KnowledgeQuery) => invoke<PaginatedResponse<KnowledgeBase>>('knowledge:list', query),
  // ...
}
```

---

## 九、数据库设计（SQLite3）

### 9.1 连接方案

- 使用 **[better-sqlite3](https://github.com/WiseLibs/better-sqlite3)**（同步 API，性能最佳）
- 数据库文件路径：`app.getPath('userData') + '/ai-platform.db'`
- 启用 **WAL 模式**：`PRAGMA journal_mode=WAL;`
- 启用外键：`PRAGMA foreign_keys=ON;`
- **所有数据库操作在主进程 Service 层**，渲染进程通过 IPC 间接访问

### 9.2 数据库初始化

```ts
// electron/database/index.ts
import Database from 'better-sqlite3'
import path from 'path'
import { app } from 'electron'
import { runMigrations } from './migrate'

let db: Database.Database

export function initDatabase(): Database.Database {
  const dbPath = path.join(app.getPath('userData'), 'ai-platform.db')

  db = new Database(dbPath)

  // 性能优化
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.pragma('synchronous = NORMAL')
  db.pragma('cache_size = -64000') // 64MB cache

  // 执行迁移
  runMigrations(db)

  return db
}

export function getDatabase(): Database.Database {
  if (!db) throw new Error('数据库未初始化，先调用 initDatabase()')
  return db
}

export default { initDatabase, getDatabase }
```

### 9.3 迁移机制

```ts
// electron/database/migrate.ts
import type Database from 'better-sqlite3'
import fs from 'fs'
import path from 'path'

export function runMigrations(db: Database.Database): void {
  // 创建迁移记录表
  db.exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      version   INTEGER PRIMARY KEY,
      filename  TEXT NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `)

  // 获取已应用的版本号
  const applied = new Set(
    db.prepare('SELECT version FROM _migrations').all().map((r: any) => r.version)
  )

  // 读取 migrations 目录并按版本号排序
  const migrationsDir = path.join(__dirname, 'migrations')
  if (!fs.existsSync(migrationsDir)) return

  const files = fs.readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql'))
    .sort()

  for (const file of files) {
    const version = parseInt(file.split('_')[0], 10)
    if (applied.has(version)) continue // 跳过已应用

    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8')
    db.transaction(() => {
      db.exec(sql)
      db.prepare('INSERT INTO _migrations (version, filename) VALUES (?, ?)').run(version, file)
    })()
    console.log(`[DB] 迁移 ${file} 已应用`)
  }
}
```

### 9.4 表结构

#### `users`

```sql
CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    username      TEXT NOT NULL DEFAULT '',
    avatar        TEXT DEFAULT '',
    email         TEXT DEFAULT '',
    role          TEXT NOT NULL DEFAULT 'user',
    preferences   TEXT DEFAULT '{}',
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
```

#### `knowledge_bases`

```sql
CREATE TABLE IF NOT EXISTS knowledge_bases (
    id             TEXT PRIMARY KEY,
    name           TEXT NOT NULL,
    description    TEXT DEFAULT '',
    icon           TEXT DEFAULT '',
    document_count INTEGER DEFAULT 0,
    created_at     TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
);
```

#### `knowledge_documents`

```sql
CREATE TABLE IF NOT EXISTS knowledge_documents (
    id                TEXT PRIMARY KEY,
    knowledge_base_id TEXT NOT NULL,
    title             TEXT NOT NULL,
    content           TEXT DEFAULT '',
    file_path         TEXT DEFAULT '',
    file_type         TEXT DEFAULT '',
    file_size         INTEGER DEFAULT 0,
    chunk_count       INTEGER DEFAULT 0,
    status            TEXT NOT NULL DEFAULT 'pending',
    tags              TEXT DEFAULT '[]',
    metadata          TEXT DEFAULT '{}',
    created_at        TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at        TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (knowledge_base_id) REFERENCES knowledge_bases(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_docs_base ON knowledge_documents(knowledge_base_id);
CREATE INDEX IF NOT EXISTS idx_docs_status ON knowledge_documents(status);
```

#### `agents`

```sql
CREATE TABLE IF NOT EXISTS agents (
    id                 TEXT PRIMARY KEY,
    name               TEXT NOT NULL,
    description        TEXT DEFAULT '',
    avatar             TEXT DEFAULT '',
    model              TEXT NOT NULL DEFAULT 'gpt-4',
    system_prompt      TEXT DEFAULT '',
    temperature        REAL NOT NULL DEFAULT 0.7,
    max_tokens         INTEGER DEFAULT 4096,
    knowledge_base_ids TEXT DEFAULT '[]',
    tools              TEXT DEFAULT '[]',
    is_active          INTEGER NOT NULL DEFAULT 1,
    config             TEXT DEFAULT '{}',
    created_at         TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at         TEXT NOT NULL DEFAULT (datetime('now'))
);
```

#### `chat_sessions`

```sql
CREATE TABLE IF NOT EXISTS chat_sessions (
    id            TEXT PRIMARY KEY,
    title         TEXT NOT NULL DEFAULT '新对话',
    agent_id      TEXT DEFAULT NULL,
    message_count INTEGER DEFAULT 0,
    is_pinned     INTEGER NOT NULL DEFAULT 0,
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_updated ON chat_sessions(updated_at DESC);
```

#### `chat_messages`

```sql
CREATE TABLE IF NOT EXISTS chat_messages (
    id          TEXT PRIMARY KEY,
    session_id  TEXT NOT NULL,
    role        TEXT NOT NULL,
    content     TEXT NOT NULL,
    tokens_used INTEGER DEFAULT 0,
    metadata    TEXT DEFAULT '{}',
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_messages_session ON chat_messages(session_id, created_at);
```

#### `settings`

```sql
CREATE TABLE IF NOT EXISTS settings (
    key        TEXT PRIMARY KEY,
    value      TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
```

### 9.5 ER 关系

```
users ──(1:N)── chat_sessions
agents ──(1:N)── chat_sessions
chat_sessions ──(1:N)── chat_messages
knowledge_bases ──(1:N)── knowledge_documents
agents ──(M:N)── knowledge_bases   (通过 agents.knowledge_base_ids JSON 关联)
```

---

## 十、Electron 主进程架构

### 10.1 主进程入口

```ts
// electron/main.ts
import { app, BrowserWindow } from 'electron'
import { join } from 'path'
import { initDatabase } from './database'
import { registerAllIPC } from './ipc'
import { initUpdater } from './updater'

let mainWindow: BrowserWindow | null = null

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 960,
    minHeight: 640,
    show: false,
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(join(__dirname, '../dist/index.html'))
  }
}

app.whenReady().then(async () => {
  await initDatabase()
  registerAllIPC()
  await createWindow()
  initUpdater() // 启动自动更新检查
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})
```

### 10.2 IPC 注册入口

```ts
// electron/ipc/index.ts
import { registerKnowledgeIPC } from './knowledge.ipc'
import { registerAgentIPC } from './agent.ipc'
import { registerChatIPC } from './chat.ipc'
import { registerUserIPC } from './user.ipc'
import { registerFileIPC } from './file.ipc'

export function registerAllIPC(): void {
  registerKnowledgeIPC()
  registerAgentIPC()
  registerChatIPC()
  registerUserIPC()
  registerFileIPC()
}
```

### 10.3 IPC Handler 示例

```ts
// electron/ipc/knowledge.ipc.ts
import { ipcMain } from 'electron'
import { knowledgeService } from '../services/knowledge.service'

export function registerKnowledgeIPC(): void {
  ipcMain.handle('knowledge:list', (_e, query) => knowledgeService.list(query))
  ipcMain.handle('knowledge:detail', (_e, id) => knowledgeService.detail(id))
  ipcMain.handle('knowledge:create', (_e, data) => knowledgeService.create(data))
  ipcMain.handle('knowledge:update', (_e, id, data) => knowledgeService.update(id, data))
  ipcMain.handle('knowledge:remove', (_e, id) => knowledgeService.remove(id))
  ipcMain.handle('knowledge:search', (_e, query) => knowledgeService.search(query))
}
```

### 10.4 Service 模板

```ts
// electron/services/knowledge.service.ts
import { getDatabase } from '../database'
import { randomUUID } from 'crypto'

export const knowledgeService = {
  list(query: { page: number; pageSize: number; keyword?: string }) {
    const db = getDatabase()
    const { page, pageSize, keyword } = query
    const offset = (page - 1) * pageSize

    let where = ''
    const params: unknown[] = []
    if (keyword) {
      where = 'WHERE name LIKE ? OR description LIKE ?'
      params.push(`%${keyword}%`, `%${keyword}%`)
    }

    const countRow = db.prepare(`SELECT COUNT(*) as total FROM knowledge_bases ${where}`).get(...params) as any
    const data = db.prepare(`SELECT * FROM knowledge_bases ${where} ORDER BY updated_at DESC LIMIT ? OFFSET ?`).all(...params, pageSize, offset)

    return { data, total: countRow.total, page, pageSize }
  },

  detail(id: string) {
    return getDatabase().prepare('SELECT * FROM knowledge_bases WHERE id = ?').get(id)
  },

  create(data: { name: string; description?: string }) {
    const db = getDatabase()
    const id = randomUUID()
    db.prepare('INSERT INTO knowledge_bases (id, name, description) VALUES (?, ?, ?)').run(id, data.name, data.description ?? '')
    return this.detail(id)
  },

  update(id: string, data: { name?: string; description?: string }) {
    const db = getDatabase()
    const fields: string[] = []
    const values: unknown[] = []
    if (data.name !== undefined) { fields.push('name = ?'); values.push(data.name) }
    if (data.description !== undefined) { fields.push('description = ?'); values.push(data.description) }
    if (fields.length === 0) return this.detail(id)
    fields.push("updated_at = datetime('now')")
    values.push(id)
    db.prepare(`UPDATE knowledge_bases SET ${fields.join(', ')} WHERE id = ?`).run(...values)
    return this.detail(id)
  },

  remove(id: string) {
    getDatabase().prepare('DELETE FROM knowledge_bases WHERE id = ?').run(id)
  },

  search(query: string) {
    return getDatabase().prepare(
      `SELECT * FROM knowledge_documents WHERE content LIKE ? OR title LIKE ? LIMIT 50`
    ).all(`%${query}%`, `%${query}%`)
  },
}
```

---

## 十一、应用更新模块

### 11.1 方案选择

使用 **[electron-updater](https://github.com/electron-userland/electron-builder/tree/master/packages/electron-updater)** + **electron-builder** 的自动更新体系。

| 更新源 | 适用场景 |
|--------|---------|
| GitHub Releases | 开源项目、免费 |
| 自建静态服务器 | 企业内网、可控 |
| S3/OSS | 生产环境大流量 |

### 11.2 安装

```bash
npm install electron-updater
```

### 11.3 electron-builder 发布配置

```yaml
# electron-builder.yml
appId: com.ai-platform.desktop
productName: AI智能平台
directories:
  output: release
  buildResources: build

files:
  - dist/**/*
  - dist-electron/**/*

mac:
  target:
    - dmg
    - zip
  artifactName: ${productName}-${version}-mac.${ext}

win:
  target:
    - nsis
  artifactName: ${productName}-${version}-win.${ext}

nsis:
  oneClick: false
  allowToChangeInstallationDirectory: true

linux:
  target:
    - AppImage
  artifactName: ${productName}-${version}-linux.${ext}

publish:
  provider: generic
  url: https://your-update-server.com/releases  # 替换为实际更新服务器
```

### 11.4 更新模块实现

```ts
// electron/updater/config.ts
export const updateConfig = {
  // 更新服务器地址（与 electron-builder.yml 中的 publish.url 一致）
  feedUrl: 'https://your-update-server.com/releases',
  // 检查更新间隔（毫秒），默认每小时
  checkInterval: 60 * 60 * 1000,
  // 是否允许自动下载
  autoDownload: true,
  // 是否允许降级
  allowDowngrade: false,
}
```

```ts
// electron/updater/index.ts
import { autoUpdater } from 'electron-updater'
import { BrowserWindow } from 'electron'
import { updateConfig } from './config'

export function initUpdater(): void {
  // 设置更新源
  autoUpdater.setFeedURL(updateConfig.feedUrl)
  autoUpdater.autoDownload = updateConfig.autoDownload
  autoUpdater.allowDowngrade = updateConfig.allowDowngrade

  // ── 事件监听 ──

  autoUpdater.on('checking-for-update', () => {
    console.log('[Updater] 正在检查更新...')
  })

  autoUpdater.on('update-available', info => {
    const win = BrowserWindow.getFocusedWindow()
    if (win) win.webContents.send('app:update-available', info)
  })

  autoUpdater.on('update-not-available', () => {
    console.log('[Updater] 当前已是最新版本')
  })

  autoUpdater.on('download-progress', progress => {
    const win = BrowserWindow.getFocusedWindow()
    if (win) win.webContents.send('app:update-progress', progress.percent)
  })

  autoUpdater.on('update-downloaded', () => {
    const win = BrowserWindow.getFocusedWindow()
    if (win) win.webContents.send('app:update-downloaded')
  })

  autoUpdater.on('error', error => {
    console.error('[Updater] 更新出错:', error.message)
  })

  // ── 启动时检查（可选延迟） ──
  setTimeout(() => {
    autoUpdater.checkForUpdatesAndNotify()
  }, 5000)

  // ── 定时检查 ──
  setInterval(() => {
    autoUpdater.checkForUpdates()
  }, updateConfig.checkInterval)
}

/** 手动触发更新检查（渲染进程调用） */
export function checkForUpdates(): void {
  autoUpdater.checkForUpdates()
}

/** 立即安装已下载的更新 */
export function installUpdate(): void {
  autoUpdater.quitAndInstall()
}
```

### 11.5 渲染进程更新 UI

```vue
<!-- 可放置在 AppLayout 或 AppHeader 中 -->
<script setup lang="ts">
import { ref, onMounted } from 'vue'

const updateAvailable = ref(false)
const updateProgress = ref(0)
const updateDownloaded = ref(false)

onMounted(() => {
  if (!window.electronAPI) return

  window.electronAPI.onUpdateAvailable(() => {
    updateAvailable.value = true
  })

  window.electronAPI.onUpdateProgress(progress => {
    updateProgress.value = progress
  })
})

function install() {
  // 调用主进程安装更新（重启应用）
  window.electronAPI?.invoke('app:install-update')
}
</script>

<template>
  <div v-if="updateAvailable && !updateDownloaded" class="update-banner">
    <span>正在下载更新... {{ Math.round(updateProgress) }}%</span>
  </div>
  <div v-else-if="updateDownloaded" class="update-banner update-banner--ready">
    <span>新版本已就绪</span>
    <el-button size="small" type="primary" @click="install">立即重启</el-button>
  </div>
</template>
```

### 11.6 数据库迁移版本管理

当应用更新涉及数据库结构变更时，新增一个迁移文件即可：

```
electron/database/migrations/
├── 001_init.sql          # 初始表结构（v1.0.0）
├── 002_add_settings.sql  # 新增设置表（v1.1.0）
├── 003_agent_config.sql  # 智能体配置扩展（v1.2.0）
└── ...
```

迁移文件只增不改，`runMigrations()` 自动跳过已应用的版本。

---

## 十二、类型系统

### 12.1 核心类型

```ts
// src/types/knowledge.ts
export interface KnowledgeBase {
  id: string
  name: string
  description: string
  icon: string
  documentCount: number
  createdAt: string
  updatedAt: string
}

export interface KnowledgeDocument {
  id: string
  knowledgeBaseId: string
  title: string
  content: string
  filePath: string
  fileType: 'pdf' | 'txt' | 'md' | 'docx' | 'html'
  fileSize: number
  chunkCount: number
  status: 'pending' | 'processing' | 'completed' | 'error'
  tags: string[]
  metadata: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export interface KnowledgeQuery {
  baseId?: string
  keyword?: string
  status?: string
  page: number
  pageSize: number
}
```

```ts
// src/types/agent.ts
export interface Agent {
  id: string
  name: string
  description: string
  avatar: string
  model: string
  systemPrompt: string
  temperature: number
  maxTokens: number
  knowledgeBaseIds: string[]
  tools: string[]
  isActive: boolean
  config: Record<string, unknown>
  createdAt: string
  updatedAt: string
}
```

```ts
// src/types/chat.ts
export interface ChatSession {
  id: string
  title: string
  agentId: string | null
  messageCount: number
  isPinned: boolean
  createdAt: string
  updatedAt: string
  lastMessage?: string // 运行时扩展
}

export interface ChatMessage {
  id: string
  sessionId: string
  role: 'user' | 'assistant' | 'system'
  content: string
  tokensUsed: number
  metadata: {
    model?: string
    duration?: number
    references?: { title: string; url: string }[]
  }
  createdAt: string
}

// 类型守卫
export function isUserMessage(msg: ChatMessage): boolean {
  return msg.role === 'user'
}
export function isAssistantMessage(msg: ChatMessage): boolean {
  return msg.role === 'assistant'
}
```

```ts
// src/types/user.ts
export interface User {
  id: string
  username: string
  avatar: string
  email: string
  role: 'user' | 'admin'
  preferences: UserPreferences
  createdAt: string
  updatedAt: string
}

export interface UserPreferences {
  theme: 'light' | 'dark' | 'system'
  language: 'zh-CN' | 'en'
  fontSize: 'small' | 'medium' | 'large'
  shortcuts: Record<string, string>
}
```

```ts
// src/types/api.ts
export interface ApiResponse<T> {
  code: number
  data: T
  message: string
}

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  pageSize: number
}
```

```ts
// src/types/electron.ts
/** IPC 通道参数/返回值类型映射 */
export interface IPCChannelMap {
  'knowledge:list':     { params: [query: import('./knowledge').KnowledgeQuery]; return: import('./api').PaginatedResponse<import('./knowledge').KnowledgeBase> }
  'knowledge:detail':   { params: [id: string]; return: import('./knowledge').KnowledgeBase }
  'knowledge:create':   { params: [data: Partial<import('./knowledge').KnowledgeBase>]; return: import('./knowledge').KnowledgeBase }
  'knowledge:update':   { params: [id: string, data: Partial<import('./knowledge').KnowledgeBase>]; return: import('./knowledge').KnowledgeBase }
  'knowledge:remove':   { params: [id: string]; return: void }
  'knowledge:search':   { params: [query: string]; return: import('./knowledge').KnowledgeDocument[] }
  'agent:list':         { params: []; return: import('./agent').Agent[] }
  'agent:detail':       { params: [id: string]; return: import('./agent').Agent }
  'agent:create':       { params: [data: Partial<import('./agent').Agent>]; return: import('./agent').Agent }
  'agent:update':       { params: [id: string, data: Partial<import('./agent').Agent>]; return: import('./agent').Agent }
  'agent:remove':       { params: [id: string]; return: void }
  'chat:sessions':      { params: [query: { page: number; pageSize: number }]; return: import('./api').PaginatedResponse<import('./chat').ChatSession> }
  'chat:messages':      { params: [sessionId: string]; return: import('./chat').ChatMessage[] }
  'chat:create-session':{ params: [agentId?: string, title?: string]; return: import('./chat').ChatSession }
  'chat:delete-session':{ params: [id: string]; return: void }
  'chat:rename-session':{ params: [id: string, title: string]; return: void }
  'user:profile':       { params: []; return: import('./user').User }
  'user:update-profile':{ params: [data: Partial<import('./user').User>]; return: import('./user').User }
  'app:get-version':    { params: []; return: string }
  'app:check-update':   { params: []; return: unknown }
  'app:install-update': { params: []; return: void }
}

/** 辅助：从 IPCChannelMap 提取通道名 Union */
export type IPCChannel = keyof IPCChannelMap
```

```ts
// src/types/theme.ts
export type Theme = 'light' | 'dark' | 'system'
export type FontSize = 'small' | 'medium' | 'large'
export type Language = 'zh-CN' | 'en'
```

---

## 十三、命名规范与编码约定

### 13.1 文件命名

| 类型 | 规则 | 示例 |
|------|------|------|
| Vue 组件 | PascalCase | `KnowledgeCard.vue`, `AppDialog.vue` |
| Hooks | `use` + camelCase | `useIPC.ts`, `useAsync.ts` |
| API 模块 | kebab-case + `.api.ts` | `knowledge.api.ts` |
| Store | `use` + PascalCase + `Store` | `useKnowledgeStore.ts` |
| 样式文件 | kebab-case，partial 加 `_` | `_colors.scss`, `global.scss` |
| 类型文件 | kebab-case | `knowledge.ts`, `api.ts` |
| 工具函数 | kebab-case | `format.ts`, `validate.ts` |
| 目录 | kebab-case | `knowledge/, chat/, styles/` |

### 13.2 变量/函数命名

| 类型 | 规则 | 示例 |
|------|------|------|
| 变量 | camelCase | `userName`, `isLoading`, `hasList` |
| 常量 | UPPER_SNAKE_CASE | `MAX_FILE_SIZE`, `DEFAULT_PAGE_SIZE` |
| 函数 | camelCase（动词开头） | `fetchList`, `handleSubmit`, `onClose` |
| 事件处理函数 | `on` 前缀 | `onClick`, `onChange`, `onVisibleChange` |
| 组合式函数 | `use` 前缀 | `useIPC`, `useDebounce` |
| Store | `use` + PascalCase + `Store` | `useKnowledgeStore` |
| 组件 Props | camelCase（TS）/ kebab-case（模板） | `maxSize` / `:max-size` |
| emits | kebab-case | `@update:visible`, `@item-click` |
| 类型/接口 | PascalCase | `KnowledgeDocument`, `ApiResponse` |
| 枚举 | PascalCase | `DocumentStatus` |

### 13.3 Vue SFC 结构顺序

```vue
<script setup lang="ts">
// 1. 类型导入
import type { PropType } from 'vue'
// 2. 库导入
import { ref, computed, watch, onMounted } from 'vue'
// 3. 内部导入（组件、hooks、api、utils）
import { useIPC } from '@/hooks/useIPC'
// 4. Props / Emits / Slots
const props = defineProps<{ ... }>()
const emit = defineEmits<{ ... }>()
// 5. Store
const store = useKnowledgeStore()
// 6. 响应式状态
const visible = ref(false)
// 7. 计算属性
const title = computed(() => ...)
// 8. 生命周期
onMounted(() => { ... })
// 9. 方法
function handleSubmit() { ... }
// 10. defineExpose（如需要）
defineExpose({ reset })
</script>

<template>
  <!-- 模板 — 保持简洁，复杂逻辑提取到 script -->
</template>

<style lang="scss" scoped>
/* 样式 */
</style>
```

### 13.4 注释规范

- **公共函数/方法必须 JSDoc**：`@param`、`@returns`、`@example`
- **复杂逻辑注释"为什么"**，而非"是什么"（代码本身说明"是什么"）
- **组件 Props 加注释**说明用途和默认值
- **TODO/FIXME/HACK** 标记暂未完成的部分

---

## 十四、开发流程与命令

### 14.1 初始化步骤

```bash
# 1. 创建 Vite + Vue3 + TS 项目
npm create vite@latest AIagrnt -- --template vue-ts
cd AIagrnt

# 2. 安装运行时依赖
npm install vue-router@4 pinia element-plus axios
npm install better-sqlite3 electron-updater
npm install sass

# 3. 安装开发依赖
npm install -D typescript @types/node @types/better-sqlite3
npm install -D electron electron-builder
npm install -D vite-plugin-electron vite-plugin-electron-renderer
npm install -D unplugin-auto-import unplugin-vue-components unplugin-icons
npm install -D @element-plus/icons-vue
npm install -D eslint @typescript-eslint/parser @typescript-eslint/eslint-plugin
npm install -D prettier eslint-config-prettier eslint-plugin-vue
npm install -D sass-embedded   # 更快的 Sass 编译器

# 4. 创建目录结构
mkdir -p electron/{ipc,database/migrations,services,updater,utils}
mkdir -p src/{assets/{images/{icons,backgrounds},fonts},styles/{variables,mixins,themes},types,router/modules,stores,api/modules,hooks,utils,directives,layout,components/{common,business/{knowledge,agent,chat,user}},views/{knowledge,agent,chat,user}}

# 5. 复制本文档中的配置文件
#    - vite.config.ts
#    - tsconfig.json / tsconfig.web.json / tsconfig.node.json
#    - .eslintrc.cjs / .prettierrc
#    - electron-builder.yml

# 6. 初始化样式入口
#    - src/styles/index.scss 及各子文件
#    - src/styles/themes/_light.scss / _dark.scss
#    - src/styles/element-overrides.scss

# 7. 初始化 Electron 主进程
#    - electron/main.ts
#    - electron/preload.ts
#    - electron/database/index.ts + migrate.ts + migrations/001_init.sql
```

### 14.2 package.json scripts

```json
{
  "scripts": {
    "dev": "vite",
    "build": "vue-tsc --noEmit && vite build",
    "preview": "vite preview",
    "lint": "eslint src electron --ext .ts,.vue --fix",
    "format": "prettier --write 'src/**/*.{ts,vue,scss}' 'electron/**/*.ts'",
    "typecheck": "vue-tsc --noEmit",
    "electron:dev": "vite",
    "electron:build": "npm run build && electron-builder",
    "electron:build:mac": "npm run build && electron-builder --mac",
    "electron:build:win": "npm run build && electron-builder --win",
    "postinstall": "electron-builder install-app-deps"
  }
}
```

### 14.3 开发顺序

```
Phase 1: 基础设施（预计 2-3 天）
  ├── 1.1 项目脚手架搭建（Vite + Electron + Vue3 + TS）
  ├── 1.2 全局样式体系（Sass 变量、Mixin、主题系统、Element Plus 覆盖）
  ├── 1.3 数据库初始化 + 迁移机制（001_init.sql）
  ├── 1.4 IPC 通信框架搭建（preload + useIPC + 类型映射）
  ├── 1.5 路由框架 + 布局组件（AppLayout / AppSidebar / AppHeader）
  └── 1.6 主题系统（useTheme + 亮/暗切换）

Phase 2: 通用组件 + Hooks（预计 2 天）
  ├── 2.1 AppIcon、AppCard、AppEmpty、AppLoading、AppLogo
  ├── 2.2 AppDialog、AppDrawer
  ├── 2.3 AppTable、AppPagination
  ├── 2.4 AppForm、AppUpload
  ├── 2.5 AppContextMenu、AppMarkdown
  └── 2.6 Hooks 实现（useAsync / useDebounce / useConfirm / useKeyboard / useStorage / useStreaming）

Phase 3: 用户模块（预计 1 天）
  ├── 3.1 用户 Store + API + IPC + Service
  ├── 3.2 用户资料页面 + UserAvatar + UserInfoCard
  └── 3.3 用户设置页面 + UserSettingsForm

Phase 4: 知识库模块（预计 2-3 天）
  ├── 4.1 知识库 Store + API + IPC + Service
  ├── 4.2 知识库列表页面 + KnowledgeCard + KnowledgeList
  ├── 4.3 知识上传 + 处理状态 + KnowledgeUpload
  └── 4.4 知识搜索 + 详情预览 + KnowledgeDetailDrawer

Phase 5: 智能体模块（预计 2 天）
  ├── 5.1 智能体 Store + API + IPC + Service
  ├── 5.2 智能体列表页面 + AgentCard + AgentList
  └── 5.3 智能体配置表单 + AgentConfigForm + AgentSelector

Phase 6: 对话模块（预计 3-4 天）
  ├── 6.1 对话 Store + API + IPC + Service
  ├── 6.2 会话列表 + ChatSessionList + ChatSessionItem
  ├── 6.3 消息气泡 + Markdown 渲染 + ChatMessage
  ├── 6.4 消息输入 + ChatInput + ChatToolbar
  └── 6.5 流式响应处理 + ChatThinking + useStreaming

Phase 7: 自动更新 + Dashboard + 收尾（预计 1-2 天）
  ├── 7.1 更新模块（electron-updater + UI 提示）
  ├── 7.2 首页 Dashboard
  └── 7.3 打包测试 + electron-builder 配置调优
```

---

## 十五、可复用设计清单

### 15.1 通用组件（13 个，跨项目复用）

| 组件 | 文件 |
|------|------|
| `AppIcon` | `src/components/common/AppIcon.vue` |
| `AppCard` | `src/components/common/AppCard.vue` |
| `AppDialog` | `src/components/common/AppDialog.vue` |
| `AppDrawer` | `src/components/common/AppDrawer.vue` |
| `AppTable` | `src/components/common/AppTable.vue` |
| `AppForm` | `src/components/common/AppForm.vue` |
| `AppEmpty` | `src/components/common/AppEmpty.vue` |
| `AppLoading` | `src/components/common/AppLoading.vue` |
| `AppPagination` | `src/components/common/AppPagination.vue` |
| `AppContextMenu` | `src/components/common/AppContextMenu.vue` |
| `AppUpload` | `src/components/common/AppUpload.vue` |
| `AppMarkdown` | `src/components/common/AppMarkdown.vue` |
| `AppLogo` | `src/components/common/AppLogo.vue` |

### 15.2 框架级 Hooks（14 个，跨项目复用）

| Hook | 文件 |
|------|------|
| `useIPC` | `src/hooks/useIPC.ts` |
| `useTheme` | `src/hooks/useTheme.ts` |
| `useAsync` | `src/hooks/useAsync.ts` |
| `usePagination` | `src/hooks/usePagination.ts` |
| `useDebounce` | `src/hooks/useDebounce.ts` |
| `useThrottle` | `src/hooks/useThrottle.ts` |
| `useConfirm` | `src/hooks/useConfirm.ts` |
| `useMessage` | `src/hooks/useMessage.ts` |
| `useClipboard` | `src/hooks/useClipboard.ts` |
| `useKeyboard` | `src/hooks/useKeyboard.ts` |
| `useContextMenu` | `src/hooks/useContextMenu.ts` |
| `useFileImport` | `src/hooks/useFileImport.ts` |
| `useResize` | `src/hooks/useResize.ts` |
| `useStorage` | `src/hooks/useStorage.ts` |

### 15.3 业务级 Hooks（3 个，本项目专用）

| Hook | 文件 |
|------|------|
| `useStreaming` | `src/hooks/useStreaming.ts` |
| `useKnowledgeSearch` | `src/hooks/useKnowledgeSearch.ts` |
| `useChatScroll` | `src/hooks/useChatScroll.ts` |

### 15.4 Sass 复用资源

| 资源 | 文件 |
|------|------|
| 色板（亮+暗） | `src/styles/variables/_colors.scss` |
| 字体阶梯 | `src/styles/variables/_typography.scss` |
| 间距阶梯 | `src/styles/variables/_spacing.scss` |
| 阴影层级 | `src/styles/variables/_shadows.scss` |
| 圆角阶梯 | `src/styles/variables/_radius.scss` |
| Flex Mixin | `src/styles/mixins/_flex.scss` |
| 文本截断 Mixin | `src/styles/mixins/_text.scss` |
| 滚动条 Mixin | `src/styles/mixins/_scrollbar.scss` |
| 响应式 Mixin | `src/styles/mixins/_responsive.scss` |
| 亮色主题 | `src/styles/themes/_light.scss` |
| 暗色主题 | `src/styles/themes/_dark.scss` |
| Element Plus 覆盖 | `src/styles/element-overrides.scss` |

### 15.5 类型复用

| 类型 | 文件 |
|------|------|
| `ApiResponse<T>` | `src/types/api.ts` |
| `PaginatedResponse<T>` | `src/types/api.ts` |
| `IPCChannelMap` | `src/types/electron.ts` |
| `ChatMessage` | `src/types/chat.ts` |
| `Theme` | `src/types/theme.ts` |

---

## 十六、工作流可视化编排画布

> 基于 Vue Flow 的可视化工作流编排系统，支持拖拽连线、节点配置、运行调试，是智能体配置的核心交互界面。

### 16.1 概述

工作流画布允许用户在画布上拖拽配置 AI 处理流程（input → agent → code → output 等），并支持实时运行调试。核心能力包括：

- **可视化编排**：拖拽添加节点、连线、编辑配置
- **实时执行**：运行工作流并实时观察各节点执行状态
- **聊天式测试**：以对话形式测试工作流输入输出
- **连接线状态变色**：连线颜色随节点执行状态变化
- **连接线删除**：选中连线后中点显示删除按钮

**技术栈**：Vue Flow (`@vue-flow/core`) + 自定义节点/边组件 + Pinia Store 持久化

### 16.2 文件清单

| 文件 | 职责 |
|------|------|
| `src/components/business/agent/workflow/WorkflowCanvas.vue` | 主画布：节点/边的管理、工具按钮、运行逻辑、聊天侧边栏集成 |
| `src/components/business/agent/workflow/WorkflowNode.vue` | 自定义节点卡片（6 种节点类型，含状态指示灯） |
| `src/components/business/agent/workflow/WorkflowEdge.vue` | 自定义连线组件（中点删除按钮） |
| `src/components/business/agent/workflow/WorkflowChatSidebar.vue` | 聊天式测试对话侧边栏 |
| `src/components/business/agent/workflow/WorkflowNodeConfigDrawer.vue` | 节点配置抽屉（双击节点弹出） |
| `src/components/business/agent/workflow/WorkflowExecutionPanel.vue` | 执行状态面板（节点状态列表 + 进度条） |
| `src/components/business/agent/workflow/WorkflowRunPanel.vue` | 运行日志面板（流式输出日志） |
| `src/composables/useWorkflowRunner.ts` | 工作流执行引擎（~1080 行），包含 run/stop/reset 等核心逻辑 |
| `src/stores/useWorkflowStore.ts` | 工作流 Pinia Store（画布数据持久化、撤销/重做快照） |

### 16.3 聊天式测试对话侧边栏

#### 交互流程

```
单击"▶ 测试运行" → 聊天侧边栏弹出（runner 不启动）
    ↓
用户输入消息 → 点"发送"
    ↓
handleChatSend → runner.run(nodes, edges, onChunk, userMsg)
    ↓
input 节点 case 检测到 inputOverride → 直接注入，跳过 pendingInput 弹窗
    ↓
runner 执行全流程（agent/knowledge/code/output...）
    ↓
runner.run() resolve → runner.outputText 回显到 AI 气泡
    ↓
用户可继续发送下一条消息 → 再次启动 runner
```

#### 关键实现

**WorkflowChatSidebar.vue**（纯展示组件，~220 行）：

| Props | 说明 |
|-------|------|
| `visible: boolean` | 控制侧边栏显隐 |
| `messages: ChatMessage[]` | 消息列表（user / assistant / system） |
| `loading: boolean` | 是否正在执行中（显示"执行中..."动画） |
| `running: boolean` | runner 是否在运行（禁用输入框） |

| Emits | 说明 |
|-------|------|
| `send(text)` | 用户点击发送，携带输入文本 |
| `stop()` | 用户点击停止按钮 |
| `close()` | 用户点击关闭按钮 |

UI 结构：顶部标题栏 → 中间消息气泡列表（用户消息右对齐紫色、AI 左对齐灰色、系统消息居中黄色） → 底部输入框 + 发送/停止按钮。Enter 发送、打开时自动聚焦、新消息自动滚底。

**WorkflowCanvas.vue 核心改造**：

```typescript
// handleRun 不再直接调用 runner.run()，改为打开聊天侧边栏
function handleRun() {
  showChatSidebar.value = true
  chatMessages.value = []
  chatLoading.value = false
  chatStopped.value = false
  showRunPanel.value = true
  showExecutionPanel.value = true
}

// 发送消息 → 启动 runner
async function handleChatSend(text: string) {
  if (chatLoading.value) return
  chatMessages.value.push({ role: 'user', content: text })
  chatLoading.value = true
  try {
    await runner.run(nodes, edges, onChunk, text) // text 作为 inputOverride
    chatMessages.value.push({
      role: 'assistant',
      content: runner.outputText.value,
    })
  } catch (e) { /* 错误气泡 */ }
  finally { chatLoading.value = false }
}
```

**useWorkflowRunner.ts 改造**：

`run()` 签名新增第四个参数 `inputOverride?: string`。在 input 节点 case 中新增分支：

```typescript
// 对话模式：用户已在聊天侧边栏发送消息，直接注入
if (inputOverride !== undefined) {
  const val = String(inputOverride)
  contextText = val
  setNodeState(node.id, 'success', val)
  nodeOutputs.value = { ...nodeOutputs.value, [node.id]: val }
  break
}
```

当 `inputOverride` 不为 `undefined` 时，完全跳过 `pendingInput` 弹窗等待流程，直接注入值。

**边界处理**：

- 发送中禁用发送按钮（`chatLoading` 守卫）
- 停止按钮 → `runner.stop()` + 侧边栏显示"已停止"系统消息
- 关闭侧边栏 → 清空消息、重置状态
- 清空画布 → 同步关闭聊天侧边栏
- 原有输入侧边栏（`pendingInput` 弹窗）保留，向后兼容非聊天模式的 `runner.run()` 调用

### 16.4 连接线执行状态变色

#### 状态颜色映射

| target 节点状态 | 连接线样式 | CSS 说明 |
|----------------|-----------|---------|
| `pending` / `skipped` / 无状态 | 灰色实线 `#94a3b8` | 默认样式 |
| `running` | 紫色虚线 `#7C3AED` + 动画 | `strokeDasharray: 8 4` + `dash-flow` 动画 |
| `success` | 绿色实线 `#10B981` | `stroke` 过渡 0.3s ease |
| `error` | 红色实线 `#EF4444` | `stroke` 过渡 0.3s ease |

#### 实现原理

`executionEdges` 计算属性遍历所有边，读取 `runner.nodeExecutionStatuses.value[edge.target]`（每条边绑定 target 节点的状态），根据状态覆盖 `style` 和 `class`：

```typescript
const executionEdges = computed(() => {
  const statuses = runner?.nodeExecutionStatuses?.value
  if (!statuses || Object.keys(statuses).length === 0) {
    return currentEdges.map(withBase) // 无运行时状态，返回默认样式
  }
  return currentEdges.map(edge => {
    const targetStatus = statuses[edge.target]
    if (targetStatus === 'running') {
      return { ...edge, style: { stroke: '#7C3AED', strokeDasharray: '8 4' }, class: 'edge--running' }
    } else if (targetStatus === 'success') {
      return { ...edge, style: { stroke: '#10B981' } }
    } else if (targetStatus === 'error') {
      return { ...edge, style: { stroke: '#EF4444' } }
    }
    return edge
  })
})
```

VueFlow 绑定：`:edges="executionEdges"`。CSS 动画通过 `:deep(.vue-flow__edge.edge--running) .vue-flow__edge-path` 选择器实现虚线流动效果：

```scss
:deep(.vue-flow__edge.edge--running) {
  .vue-flow__edge-path {
    stroke-dasharray: 8 4;
    animation: dash-flow 0.5s linear infinite;
  }
}
```

**关键点**：状态颜色取决于 **target 节点** 的执行状态，而非 source 节点。这是因为连接线表示数据从 source 流向 target，target 的状态反映了该数据通道的执行结果。

### 16.5 连接线删除

#### 交互流程

```
点击连接线 → edge.selected = true → 线变红色（CSS: .vue-flow__edge.selected）
    ↓                              → 中点出现红底 × 按钮（WorkflowEdge 组件渲染）
点击 × 按钮 → WorkflowEdge emit → onEdgeRemove(id)
    ↓
onEdgeRemove(id) → vfRemoveEdges([id])       // Vue Flow 内部状态
                 → edges.value.filter()      // 本地 ref 同步
                 → syncToStore()             // Pinia Store 持久化
                 → pushSnapshot()            // Ctrl+Z 撤销支持
```

#### WorkflowEdge.vue 自定义边组件

使用 Vue Flow 的 `BaseEdge` + `EdgeLabelRenderer` 组合方案：

```vue
<template>
  <BaseEdge :id="id" :path="path" :style="style" :marker-end="markerEnd" />
  <EdgeLabelRenderer>
    <div
      v-if="selected"
      class="edge-delete-btn"
      :style="{ position: 'absolute', left: labelX + 'px', top: labelY + 'px', transform: 'translate(-50%, -50%)', pointerEvents: 'all' }"
      @click.stop="handleDelete"
    >
      <!-- SVG × 图标 -->
    </div>
  </EdgeLabelRenderer>
</template>
```

- 路径计算：使用 `getSmoothStepPath()` 生成平滑阶梯路径（与 Vue Flow 默认 `smoothstep` 类型一致）
- 按钮定位：`labelX = (sourceX + targetX) / 2`，`labelY = (sourceY + targetY) / 2`，即线段中点
- 通信方式：通过 `inject('deleteEdge')` 获取父组件注入的回调，而非 emit（见 16.6 节说明）
- 按钮仅在 `selected === true` 时渲染；hover 放大 1.15 倍；`pointerEvents: 'all'` 确保在 EdgeLabelRenderer 层可点击

#### 注册与绑定

在 `WorkflowCanvas.vue` 中：

```typescript
// 自定义边类型通过 prop 传给 VueFlow（不是 useVueFlow().edgeTypes.value）
const edgeTypes = { smoothstep: markRaw(WorkflowEdge) }
```

```html
<VueFlow :edge-types="edgeTypes" @edge-remove="onEdgeRemove">
```

`@edge-remove` 是 Vue Flow 内置事件，当边被 Vue Flow 内部机制移除（如节点删除导致关联边删除）时触发。

#### 键盘删除（并行通道）

选中连接线后按 `Delete` 或 `Backspace` 触发 `deleteSelectedEdges()`，走相同流程（`vfRemoveEdges` → `edges.value.filter` → `syncToStore` → `pushSnapshot`）。优先删除选中的边，其次删除选中的节点。

#### 撤销支持

`pushSnapshot()` 将当前 edges 写入历史快照栈，`Ctrl+Z` 调用 `undo()` 回溯到上一个快照。

### 16.6 关键架构决策

#### 1. provide/inject 通信模式（而非 emit）

Vue Flow 的自定义节点/边组件通过 `markRaw()` 注册后，标准 Vue 模板事件（`@view-output`、`@remove` 等）不会从自定义组件向上冒泡到 `<VueFlow>` 父组件。因此项目统一采用 `provide`/`inject` 模式：

```typescript
// WorkflowCanvas.vue — 注入
provide('deleteEdge', onEdgeRemove)
provide('wfNodeActions', { edit, remove })
provide('wfViewOutput', (nodeId) => { selectedOutputNodeId.value = nodeId })

// WorkflowEdge.vue — 注入
const deleteEdge = inject<(id: string) => void>('deleteEdge', () => {})
function handleDelete() { deleteEdge(props.id) }
```

注意：`provide` 的值在组件树中是响应式断开的，回调函数本身不会自动更新，但对于一次性回调（如打开弹窗、删除边）已足够。

#### 2. `:edges` prop 与 Vue Flow 内部状态同步

项目的 edges 同时存在于两处：
- **Vue Flow 内部状态**（通过 `addEdges` / `vfRemoveEdges` 操作）
- **本地 `edges.value` ref**（通过 `:edges` prop 绑定）

删除任意节点时，`edges.value = edges.value.filter(...)` 产生新数组引用，Vue Flow 检测到 `:edges` prop 变化后用它覆盖内部状态。如果 `onConnect` 中仅调用了 `addEdges` 但未同步 `edges.value`，这些通过 `addEdges` 创建的边会在下次 prop 变化时全部丢失。

**正确做法**：所有写操作（`onConnect`、`onEdgeRemove`、`deleteSelectedEdges` 等）必须同时更新两处：

```typescript
function onEdgeRemove(id: string) {
  vfRemoveEdges([id])                             // Vue Flow 内部
  edges.value = edges.value.filter(e => e.id !== id) // 本地 ref
  syncToStore()                                     // Pinia Store
  pushSnapshot()                                    // 撤销快照
}
```

#### 3. edgeTypes prop vs useVueFlow().edgeTypes.value

自定义节点类型通过 `useVueFlow().nodeTypes.value = { ... }` 赋值，但自定义边类型通过 VueFlow 的 `:edge-types` prop 传递：

```html
<VueFlow :edge-types="edgeTypes">
```

其中 `edgeTypes = { smoothstep: markRaw(WorkflowEdge) }`。这是项目中两种不同类型的注册方式，混用可能导致边类型不生效。

#### 4. markRaw 的必要性

自定义节点和边组件必须用 `markRaw()` 包裹：

```typescript
useVueFlow().nodeTypes.value = { workflowNode: markRaw(WorkflowNode) }
const edgeTypes = { smoothstep: markRaw(WorkflowEdge) }
```

Vue Flow 内部将组件存储在非响应式结构中。如果不使用 `markRaw`，Vue 3 的响应式系统会将组件对象深度代理，可能导致渲染异常或性能问题。

### 16.7 常见坑与解决方案

#### 坑 1：嵌套 ref 的 `.value` 问题

当 `runner` 是普通对象而非 `ref` 包裹的响应式引用时，模板中直接写 `runner.xxx` 并不会自动解包。例如：

```typescript
const runner = useWorkflowRunner() // 普通对象，非 ref
const executionEdges = computed(() => {
  // ❌ 错误：runner 如果不是 ref，模板中 runner.xxx 是原始值不会自动解包
  const statuses = runner.nodeExecutionStatuses.value // 此处 .value 是必需的
})
```

**解决方案**：在 `<script>` 中始终通过 `.value` 访问 runner 内部的 `ref` 属性；在 `<template>` 中确保 runner 本身是响应式引用或通过 computed 中转。

#### 坑 2：同路径下的 import 命名冲突

`WorkflowCanvas.vue` 中存在两套 `WorkflowNode` / `WorkflowEdge` 类型：
- Vue Flow 的 `Node` / `Edge` 类型（来自 `@vue-flow/core`）
- 项目的领域类型 `WorkflowNodeT` / `WorkflowEdgeT`（来自 `@/types/workflow`）

为避免混淆，项目中使用类型别名区分：

```typescript
import type { Node, Edge } from '@vue-flow/core'
import type {
  WorkflowNode as WorkflowNodeT,
  WorkflowEdge as WorkflowEdgeT,
} from '@/types/workflow'
```

#### 坑 3：VueFlow emit 不冒泡

自定义节点/边组件内部 emit 的事件不会冒泡到 `<VueFlow>` 组件。例如在 `WorkflowEdge` 中 `emit('remove', id)` 无法被 `<VueFlow @edge-remove="...">` 捕获。

**解决方案**：见 16.6 节第 1 条 — 使用 `provide`/`inject` 模式。`WorkflowEdge` 中通过 `inject('deleteEdge')` 直接调用父组件注入的回调。

#### 坑 4：`:edges` prop 变化导致通过 `addEdges` 添加的边丢失

**症状**：删除任意一个节点后，画布上全部连接线消失。

**根因**：`onConnect` 中仅调用 `addEdges([...])` 写入 Vue Flow 内部状态，但未同步到 `edges.value` ref。后续删除节点时 `edges.value = edges.value.filter(...)` 产生新数组，Vue Flow 检测到 `:edges` prop 变化后用 `edges.value` 覆盖内部状态，导致所有通过 `addEdges` 创建但不在 `edges.value` 中的边丢失。

**解决方案**：`onConnect` 中同时执行：
```typescript
const newEdge = { ...connection, type: 'smoothstep', style: EDGE_STYLE, markerEnd: EDGE_MARKER }
addEdges([newEdge])
edges.value = [...edges.value, newEdge] // ← 必须同步
syncToStore()
pushSnapshot()
```

---

> **本文档是项目开发的唯一权威参考。所有新增代码必须符合本文档的目录结构、命名规范和组件分层原则。如有偏差，需先更新本文档。**
>
> **配置即文档**：文档中出现的所有配置文件内容（vite.config.ts、tsconfig、.eslintrc.cjs、.prettierrc、electron-builder.yml）应直接复制为项目文件，无需重写。
