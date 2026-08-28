import type { Note, NoteDraft, NotesSchema, TodoItem } from '~/types/notes'

export const NOTES_STORAGE_KEY = 'papertrail:notes'
export const DRAFT_STORAGE_PREFIX = 'papertrail:draft:'
export const NOTES_SCHEMA_VERSION = 1 as const

export interface StorageAdapter {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

function isTodo(value: unknown): value is TodoItem {
  if (!value || typeof value !== 'object') return false
  const todo = value as Partial<TodoItem>
  return (
    typeof todo.id === 'string' &&
    typeof todo.text === 'string' &&
    typeof todo.completed === 'boolean'
  )
}

export function isNote(value: unknown): value is Note {
  if (!value || typeof value !== 'object') return false
  const note = value as Partial<Note>
  return (
    typeof note.id === 'string' &&
    typeof note.title === 'string' &&
    Array.isArray(note.todos) &&
    note.todos.every(isTodo) &&
    typeof note.createdAt === 'string' &&
    typeof note.updatedAt === 'string' &&
    typeof note.revision === 'number'
  )
}

export function parseNotesSchema(raw: string | null): NotesSchema | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<NotesSchema>
    if (parsed.version !== NOTES_SCHEMA_VERSION || !Array.isArray(parsed.notes)) return null
    if (!parsed.notes.every(isNote)) return null
    return { version: NOTES_SCHEMA_VERSION, notes: parsed.notes }
  } catch {
    return null
  }
}

export function serializeNotes(notes: Note[]): string {
  const payload: NotesSchema = { version: NOTES_SCHEMA_VERSION, notes }
  return JSON.stringify(payload)
}

export function draftStorageKey(noteId: string): string {
  return `${DRAFT_STORAGE_PREFIX}${noteId}`
}

export function readDraft(storage: StorageAdapter, noteId: string): NoteDraft | null {
  const raw = storage.getItem(draftStorageKey(noteId))
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<NoteDraft>
    if (
      parsed.version !== NOTES_SCHEMA_VERSION ||
      parsed.noteId !== noteId ||
      typeof parsed.savedAt !== 'string' ||
      !(parsed.baseRevision === null || typeof parsed.baseRevision === 'number') ||
      !isNote(parsed.note)
    )
      return null
    return parsed as NoteDraft
  } catch {
    return null
  }
}

export function writeDraft(storage: StorageAdapter, draft: NoteDraft): void {
  storage.setItem(draftStorageKey(draft.noteId), JSON.stringify(draft))
}

export function removeDraft(storage: StorageAdapter, noteId: string): void {
  storage.removeItem(draftStorageKey(noteId))
}
