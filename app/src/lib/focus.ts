import { nextTick } from 'vue'

export async function focusMovedItem(id: string) {
  await nextTick()
  const root = document.getElementById(id)
  if (!root) return
  const enabled = root.querySelector<HTMLButtonElement>('button:not(:disabled)')
  ;(enabled ?? root).focus()
}
