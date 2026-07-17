<script setup lang="ts">
import { computed, ref, watch, onMounted } from 'vue'
import { CopyDocument, Check, ArrowDown } from '@element-plus/icons-vue'
import { useClipboard } from '@/hooks/useClipboard'

const props = withDefaults(defineProps<{
  source: string
  showCopy?: boolean
}>(), {
  showCopy: false,
})

const { copy, copied } = useClipboard()
const renderedHtml = ref('')
const collapsedBlocks = ref<Set<number>>(new Set())

/** markdown-it 实例（懒加载） */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let md: any = null

/**
 * 初始化 markdown-it + shiki 语法高亮。
 * 使用动态导入避免在 SSR 或未安装时报错。
 */
async function initMarkdown(): Promise<void> {
  if (md) return

  try {
    const MarkdownIt = (await import('markdown-it')).default
    const { fromHighlighter } = await import('@shikijs/markdown-it')

    // 使用 getHighlighter 异步加载 shiki
    const shikiModule = await import('shiki')
    const getHighlighter = shikiModule.getHighlighter || (shikiModule as any).createHighlighter

    const highlighter = await getHighlighter({
      themes: ['github-dark', 'github-light'],
      langs: ['javascript', 'typescript', 'python', 'bash', 'json', 'html', 'css', 'sql', 'vue', 'markdown', 'shell'],
    })

    md = new MarkdownIt({
      html: true,
      linkify: true,
      typographer: true,
      breaks: false,
    })

    // 集成 shiki 语法高亮
    md.use(
      fromHighlighter(highlighter as any, {
        themes: {
          light: 'github-light',
          dark: 'github-dark',
        },
      }),
    )

    // 自定义代码块渲染：添加折叠/复制按钮
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const defaultRender = md.renderer.rules.fence || function (tokens: any, idx: number, options: any, _env: any, self: any) {
      return self.renderToken(tokens, idx, options)
    }

    md.renderer.rules.fence = (tokens: any, idx: number, options: any, env: any, self: any) => {
      const token = tokens[idx]
      const code = token.content
      const lang = token.info.trim()
      const lineCount = code.split('\n').length

      // 调用默认渲染获取高亮后的 HTML
      const defaultHtml = defaultRender(tokens, idx, options, env, self)

      // >30 行的代码块默认折叠
      const shouldCollapse = lineCount > 30
      if (shouldCollapse) {
        collapsedBlocks.value.add(idx)
      }

      // 包装代码块
      const collapsed = shouldCollapse ? 'app-md-code--collapsed' : ''
      const previewLines = shouldCollapse ? 'app-md-code--preview' : ''

      return `
        <div class="app-md-code-block ${collapsed}" data-code-index="${idx}">
          <div class="app-md-code-block__header">
            <span class="app-md-code-block__lang">${lang || 'text'}</span>
            <button class="app-md-code-block__copy" data-code="${encodeURIComponent(code)}">
              <span class="app-md-code-block__copy-text">复制</span>
            </button>
          </div>
          <div class="app-md-code-block__content ${previewLines}">
            ${defaultHtml}
          </div>
          ${shouldCollapse ? '<button class="app-md-code-block__expand">展开 <span>▼</span></button>' : ''}
        </div>
      `
    }
  } catch (err) {
    console.warn('[AppMarkdown] 初始化 markdown-it/shiki 失败，降级为纯文本', err)
    // 降级：使用简易正则渲染
    const MarkdownIt = (await import('markdown-it')).default
    md = new MarkdownIt({ html: true, linkify: true })
  }
}

/**
 * 渲染 Markdown。
 */
async function renderMarkdown(): Promise<void> {
  if (!props.source) {
    renderedHtml.value = ''
    return
  }

  await initMarkdown()
  if (md) {
    renderedHtml.value = md.render(props.source)
  } else {
    // 最终降级
    renderedHtml.value = `<p>${props.source.replace(/\n/g, '<br>')}</p>`
  }
}

onMounted(renderMarkdown)
watch(() => props.source, renderMarkdown)

/** 处理代码块中的按钮点击 */
function handleClick(event: MouseEvent) {
  const target = event.target as HTMLElement

  // 复制按钮
  const copyBtn = target.closest('.app-md-code-block__copy') as HTMLElement | null
  if (copyBtn) {
    const code = decodeURIComponent(copyBtn.dataset.code || '')
    copy(code)
    return
  }

  // 展开按钮
  const expandBtn = target.closest('.app-md-code-block__expand') as HTMLElement | null
  if (expandBtn) {
    const block = expandBtn.closest('.app-md-code-block') as HTMLElement | null
    if (block) {
      block.classList.remove('app-md-code--collapsed')
      block.classList.remove('app-md-code--preview')
      expandBtn.style.display = 'none'
    }
  }
}

async function handleCopyAll() {
  await copy(props.source)
}
</script>

<template>
  <div class="app-markdown" @click="handleClick">
    <div class="app-markdown__body" v-html="renderedHtml" />
    <el-button
      v-if="showCopy && source"
      class="app-markdown__copy"
      size="small"
      text
      :icon="copied ? Check : CopyDocument"
      @click="handleCopyAll"
    >
      {{ copied ? '已复制' : '复制' }}
    </el-button>
  </div>
</template>

<style lang="scss" scoped>
.app-markdown {
  position: relative;

  &__body {
    line-height: $line-height-relaxed;
    color: var(--color-text-primary);

    :deep(h1), :deep(h2), :deep(h3), :deep(h4) {
      font-weight: $font-weight-semibold;
      margin: $spacing-md 0 $spacing-sm;
    }
    :deep(h1) { font-size: $font-size-2xl; }
    :deep(h2) { font-size: $font-size-xl; }
    :deep(h3) { font-size: $font-size-lg; }
    :deep(h4) { font-size: $font-size-md; }

    :deep(p) {
      margin-bottom: $spacing-sm;
    }

    :deep(ul), :deep(ol) {
      margin-bottom: $spacing-sm;
      padding-left: $spacing-lg;
    }

    :deep(li) {
      margin-bottom: $spacing-xs;
    }

    :deep(blockquote) {
      border-left: 3px solid var(--color-border);
      padding-left: $spacing-md;
      margin: $spacing-sm 0;
      color: var(--color-text-secondary);
    }

    :deep(a) {
      color: $color-primary;
      text-decoration: none;
      &:hover { text-decoration: underline; }
    }

    :deep(table) {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: $spacing-sm;

      th, td {
        border: 1px solid var(--color-border-light);
        padding: $spacing-xs $spacing-sm;
        text-align: left;
      }

      th {
        background-color: var(--color-bg-tertiary);
        font-weight: $font-weight-medium;
      }
    }

    :deep(code) {
      padding: 2px 6px;
      background-color: var(--color-bg-tertiary);
      border-radius: $radius-sm;
      font-family: $font-family-mono;
      font-size: $font-size-sm;
    }

    :deep(.app-md-code-block) {
      margin: $spacing-sm 0;
      border-radius: $radius-base;
      overflow: hidden;
      border: 1px solid var(--color-border-light);

      .app-md-code-block__header {
        @include flex-between;
        padding: $spacing-xs $spacing-sm;
        background-color: var(--color-bg-secondary);
        border-bottom: 1px solid var(--color-border-light);
        font-size: $font-size-xs;
      }

      .app-md-code-block__lang {
        color: var(--color-text-tertiary);
        font-family: $font-family-mono;
      }

      .app-md-code-block__copy {
        background: none;
        border: none;
        color: var(--color-text-tertiary);
        cursor: pointer;
        font-size: $font-size-xs;
        padding: 2px 6px;
        border-radius: $radius-sm;
        transition: all 0.15s;

        &:hover {
          color: $color-primary;
          background-color: rgba($color-primary, 0.08);
        }
      }

      .app-md-code-block__content {
        overflow-x: auto;
        max-height: 2000px;
        transition: max-height 0.3s;

        pre {
          margin: 0;
          padding: $spacing-md;
          background-color: var(--color-bg-tertiary);
          overflow-x: auto;

          code {
            padding: 0;
            background: none;
            font-family: $font-family-mono;
            font-size: $font-size-sm;
            line-height: 1.5;
          }
        }
      }

      &.app-md-code--collapsed .app-md-code-block__content {
        max-height: 280px;
        overflow: hidden;
        position: relative;

        &::after {
          content: '';
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
          height: 60px;
          background: linear-gradient(transparent, var(--color-bg-tertiary));
          pointer-events: none;
        }
      }

      .app-md-code-block__expand {
        width: 100%;
        padding: $spacing-xs;
        background-color: var(--color-bg-secondary);
        border: none;
        border-top: 1px solid var(--color-border-light);
        color: var(--color-text-tertiary);
        cursor: pointer;
        font-size: $font-size-xs;
        transition: background-color 0.15s;

        &:hover {
          background-color: var(--color-bg-tertiary);
          color: var(--color-text-secondary);
        }

        span {
          margin-left: $spacing-xs;
          font-size: 10px;
        }
      }
    }

    // shiki 主题适配
    :deep(.shiki) {
      background-color: var(--color-bg-tertiary) !important;
    }
  }

  &__copy {
    position: absolute;
    top: 0;
    right: 0;
    opacity: 0;
    transition: opacity 0.2s;
  }

  &:hover &__copy {
    opacity: 1;
  }
}
</style>
