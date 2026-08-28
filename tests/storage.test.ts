import { describe, expect, it } from 'vitest'
import { createEmptyNote } from '../app/utils/note'
import { parseNotesSchema, readDraft, writeDraft, type StorageAdapter } from '../app/utils/storage'

class MemoryStorage implements StorageAdapter {
  data = new Map<string, string>()
  getItem(key: string): string | null {
    return this.data.get(key) ?? null
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value)
  }
  removeItem(key: string): void {
    this.data.delete(key)
  }
}

describe('storage schema', () => {
  it('отклоняет повреждённые данные и неизвестную версию', () => {
    expect(parseNotesSchema('{broken')).toBeNull()
    expect(parseNotesSchema(JSON.stringify({ version: 2, notes: [] }))).toBeNull()
  })

  it('сохраняет и восстанавливает черновик с базовой ревизией', () => {
    const storage = new MemoryStorage()
    const note = createEmptyNote()
    note.title = 'Черновик'

    writeDraft(storage, {
      version: 1,
      noteId: 'new',
      baseRevision: null,
      savedAt: '2026-01-01T00:00:00.000Z',
      note,
    })

    expect(readDraft(storage, 'new')?.note.title).toBe('Черновик')
    expect(readDraft(storage, 'another')).toBeNull()
  })
})
