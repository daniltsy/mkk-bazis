import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { Note, SaveResult } from '~/types/notes'
import { cloneNote, makeSeedNotes } from '~/utils/note'
import {
  NOTES_STORAGE_KEY,
  parseNotesSchema,
  serializeNotes,
  type StorageAdapter,
} from '~/utils/storage'

function browserStorage(): StorageAdapter | null {
  return typeof localStorage === 'undefined' ? null : localStorage
}

export const useNotesStore = defineStore('notes', () => {
  const notes = ref<Note[]>([])
  const hydrated = ref(false)
  const storageWarning = ref<string | null>(null)

  const sortedNotes = computed(() =>
    [...notes.value].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  )
  const noteById = computed(() => (id: string) => notes.value.find(note => note.id === id))

  function persist(storage: StorageAdapter | null = browserStorage()): void {
    if (!storage) return
    try {
      storage.setItem(NOTES_STORAGE_KEY, serializeNotes(notes.value))
      storageWarning.value = null
    } catch {
      storageWarning.value = 'Не удалось сохранить данные в браузере. Проверьте доступное место.'
    }
  }

  function hydrate(storage: StorageAdapter | null = browserStorage()): void {
    if (hydrated.value) return
    if (!storage) {
      notes.value = makeSeedNotes()
      hydrated.value = true
      return
    }

    const raw = storage.getItem(NOTES_STORAGE_KEY)
    const schema = parseNotesSchema(raw)

    if (schema) {
      notes.value = schema.notes.map(cloneNote)
    } else if (raw) {
      notes.value = makeSeedNotes()
      storageWarning.value = 'Сохранённые данные повреждены или созданы новой версией приложения.'
    } else {
      notes.value = makeSeedNotes()
      persist(storage)
    }
    hydrated.value = true
  }

  function createNote(note: Note, storage: StorageAdapter | null = browserStorage()): Note {
    const now = new Date().toISOString()
    const saved: Note = {
      ...cloneNote(note),
      createdAt: now,
      updatedAt: now,
      revision: 1,
    }
    notes.value.push(saved)
    persist(storage)
    return cloneNote(saved)
  }

  function saveNote(
    note: Note,
    baseRevision: number,
    force = false,
    storage: StorageAdapter | null = browserStorage(),
  ): SaveResult {
    const index = notes.value.findIndex(item => item.id === note.id)
    if (index < 0) return { status: 'missing' }
    const current = notes.value[index]
    if (!current) return { status: 'missing' }
    if (!force && current.revision !== baseRevision) {
      return { status: 'conflict', current: cloneNote(current) }
    }

    const saved: Note = {
      ...cloneNote(note),
      createdAt: current.createdAt,
      updatedAt: new Date().toISOString(),
      revision: current.revision + 1,
    }
    notes.value[index] = saved
    persist(storage)
    return { status: 'saved', note: cloneNote(saved) }
  }

  function deleteNote(id: string, storage: StorageAdapter | null = browserStorage()): boolean {
    const index = notes.value.findIndex(note => note.id === id)
    if (index < 0) return false
    notes.value.splice(index, 1)
    persist(storage)
    return true
  }

  function applyExternalSnapshot(raw: string | null): void {
    const schema = parseNotesSchema(raw)
    if (!schema) return
    notes.value = schema.notes.map(cloneNote)
  }

  return {
    notes,
    hydrated,
    storageWarning,
    sortedNotes,
    noteById,
    hydrate,
    persist,
    createNote,
    saveNote,
    deleteNote,
    applyExternalSnapshot,
  }
})
