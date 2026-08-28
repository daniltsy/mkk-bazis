export type HistoryShortcut = 'undo' | 'redo'

export interface HistoryKeyboardEvent {
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  altKey: boolean
  key: string
  code: string
}

export function getHistoryShortcut(event: HistoryKeyboardEvent): HistoryShortcut | null {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return null

  const isZKey = event.code === 'KeyZ' || event.key.toLowerCase() === 'z'
  if (!isZKey) return null

  return event.shiftKey ? 'redo' : 'undo'
}

const textInputTypes = new Set(['email', 'number', 'password', 'search', 'tel', 'text', 'url'])

export function isNativeUndoTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false

  const editable = target.closest<HTMLElement>(
    'textarea, input, [contenteditable="true"], [contenteditable="plaintext-only"]',
  )
  if (!editable) return false

  if (editable instanceof HTMLTextAreaElement) return !editable.disabled && !editable.readOnly
  if (editable instanceof HTMLInputElement) {
    return !editable.disabled && !editable.readOnly && textInputTypes.has(editable.type)
  }
  return editable.isContentEditable
}
