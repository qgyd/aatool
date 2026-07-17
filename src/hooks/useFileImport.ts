import { ref, onMounted, onUnmounted, type Ref } from 'vue'

export function useFileImport(accept: string, multiple = false) {
  const files = ref<File[]>([])
  const importing = ref(false)
  const dropZoneRef: Ref<HTMLElement | null> = ref(null)

  function processFiles(fileList: FileList) {
    importing.value = true
    files.value = Array.from(fileList)
    importing.value = false
  }

  function openDialog() {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.multiple = multiple
    input.onchange = () => {
      if (input.files) processFiles(input.files)
    }
    input.click()
  }

  function handleDrop(e: DragEvent) {
    e.preventDefault()
    if (e.dataTransfer?.files) processFiles(e.dataTransfer.files)
  }

  function handleDragOver(e: DragEvent) {
    e.preventDefault()
  }

  const dropZoneProps = {
    ref: dropZoneRef,
    onDrop: handleDrop,
    onDragover: handleDragOver,
  }

  return { files, importing, openDialog, dropZoneProps }
}
