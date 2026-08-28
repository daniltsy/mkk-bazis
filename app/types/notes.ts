export interface TodoItem {
  id: string
  text: string
  completed: boolean
}

export interface Note {
  id: string
  title: string
  todos: TodoItem[]
  createdAt: string
  updatedAt: string
  revision: number
}

export interface NotesSchema {
  version: 1
  notes: Note[]
}

export interface NoteDraft {
  version: 1
  noteId: string
  baseRevision: number | null
  savedAt: string
  note: Note
}

export type SaveResult =
  { status: 'saved'; note: Note } | { status: 'missing' } | { status: 'conflict'; current: Note }
