import { ref, type Ref, type UnwrapRef } from 'vue'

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
