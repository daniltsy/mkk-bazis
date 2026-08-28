import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useNotesStore } from '../app/stores/notes'
import type { StorageAdapter } from '../app/utils/storage'
import { NOTES_STORAGE_KEY, parseNotesSchema } from '../app/utils/storage'
import { createEmptyNote } from '../app/utils/note'
import type { Note } from '../app/types/notes'

class MemoryStorage implements StorageAdapter {
  data = new Map<string, string>()
  writes = 0

  getItem(key: string): string | null {
    return this.data.get(key) ?? null
  }

  setItem(key: string, value: string): void {
    this.data.set(key, value)
    this.writes += 1
  }

  removeItem(key: string): void {
    this.data.delete(key)
  }
}

describe('notes store', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('инициализирует хранилище версионированной схемой', () => {
    const storage = new MemoryStorage()
    const store = useNotesStore()

    store.hydrate(storage)

    expect(store.hydrated).toBe(true)
    expect(store.notes.length).toBeGreaterThan(0)
    expect(storage.writes).toBe(1)
    expect(parseNotesSchema(storage.getItem(NOTES_STORAGE_KEY))?.version).toBe(1)
  })

  it('не пишет при локальном редактировании и сохраняет только по действию store', () => {
    const storage = new MemoryStorage()
    const store = useNotesStore()
    store.hydrate(storage)
    const writesAfterHydrate = storage.writes
    const draft = createEmptyNote()
    draft.title = 'Тестовая заметка'
    draft.todos[0].text = 'Проверить сохранение'

    // Изменяется отдельный черновик, store об этом не знает.
    draft.title = 'Изменённая тестовая заметка'
    expect(storage.writes).toBe(writesAfterHydrate)

    const saved = store.createNote(draft, storage)
    expect(saved.revision).toBe(1)
    expect(storage.writes).toBe(writesAfterHydrate + 1)
  })

  it('обнаруживает конфликт ревизий и не перезаписывает чужие изменения', () => {
    const storage = new MemoryStorage()
    const store = useNotesStore()
    store.hydrate(storage)
    const current = store.notes[0] as Note
    const stale = {
      ...current,
      todos: current.todos.map(todo => ({ ...todo })),
      title: 'Моя версия',
    }
    current.revision += 1
    const writesBeforeSave = storage.writes

    const result = store.saveNote(stale, stale.revision, false, storage)

    expect(result.status).toBe('conflict')
    expect(storage.writes).toBe(writesBeforeSave)
  })

  it('принимает snapshot из другой вкладки без обратной записи', () => {
    const storage = new MemoryStorage()
    const store = useNotesStore()
    store.hydrate(storage)
    const writes = storage.writes
    const raw = JSON.stringify({ version: 1, notes: [] })

    store.applyExternalSnapshot(raw)

    expect(store.notes).toEqual([])
    expect(storage.writes).toBe(writes)
  })

  it('безопасно сообщает об уже удалённой заметке', () => {
    const storage = new MemoryStorage()
    const store = useNotesStore()
    store.hydrate(storage)
    const missing = createEmptyNote()
    missing.title = 'Удалённая'

    expect(store.saveNote(missing, 1, false, storage)).toEqual({ status: 'missing' })
    expect(store.deleteNote('unknown-id', storage)).toBe(false)
  })
})
