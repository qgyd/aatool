import { ref } from 'vue'
import { useDebounce } from './useDebounce'
import { useAsync } from './useAsync'
import { knowledgeAPI } from '@/api/modules/knowledge.api'
import type { KnowledgeDocument } from '@/types/knowledge'

export function useKnowledgeSearch() {
  const query = ref('')
  const results = ref<KnowledgeDocument[]>([])
  const searching = ref(false)

  const { execute } = useAsync(async (q: string) => {
    if (!q.trim()) {
      results.value = []
      return []
    }
    const docs = await knowledgeAPI.search(q)
    results.value = docs
    return docs
  })

  const search = useDebounce((val: string) => {
    query.value = val
    if (val.trim()) {
      searching.value = true
      execute(val).finally(() => (searching.value = false))
    } else {
      results.value = []
      searching.value = false
    }
  }, 300)

  function highlight(text: string, keyword: string): string {
    if (!keyword) return text
    const regex = new RegExp(`(${keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi')
    return text.replace(regex, '<mark>$1</mark>')
  }

  return { query, results, searching, search, highlight }
}
