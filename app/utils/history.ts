import type { Note, TodoItem } from '~/types/notes'

export type EditorPatch =
  | { type: 'title'; before: string; after: string }
  | { type: 'todo-text'; todoId: string; before: string; after: string }
  | { type: 'todo-completed'; todoId: string; before: boolean; after: boolean }
  | { type: 'todo-insert'; todo: TodoItem; index: number }
  | { type: 'todo-remove'; todo: TodoItem; index: number }

export type PatchDirection = 'forward' | 'backward'

function todoIndex(note: Note, id: string): number {
  return note.todos.findIndex(todo => todo.id === id)
}

export function applyEditorPatch(note: Note, patch: EditorPatch, direction: PatchDirection): void {
  const forward = direction === 'forward'

  switch (patch.type) {
    case 'title':
      note.title = forward ? patch.after : patch.before
      return
    case 'todo-text': {
      const todo = note.todos.find(item => item.id === patch.todoId)
      if (todo) todo.text = forward ? patch.after : patch.before
      return
    }
    case 'todo-completed': {
      const todo = note.todos.find(item => item.id === patch.todoId)
      if (todo) todo.completed = forward ? patch.after : patch.before
      return
    }
    case 'todo-insert':
      if (forward) {
        note.todos.splice(Math.min(patch.index, note.todos.length), 0, { ...patch.todo })
      } else {
        const index = todoIndex(note, patch.todo.id)
        if (index >= 0) note.todos.splice(index, 1)
      }
      return
    case 'todo-remove':
      if (forward) {
        const index = todoIndex(note, patch.todo.id)
        if (index >= 0) note.todos.splice(index, 1)
      } else {
        note.todos.splice(Math.min(patch.index, note.todos.length), 0, { ...patch.todo })
      }
  }
}

export class PatchHistory {
  readonly limit: number
  private entries: EditorPatch[] = []
  private position = 0

  constructor(limit = 50) {
    this.limit = limit
  }

  get canUndo(): boolean {
    return this.position > 0
  }

  get canRedo(): boolean {
    return this.position < this.entries.length
  }

  get size(): number {
    return this.entries.length
  }

  record(patch: EditorPatch): void {
    if (this.isNoop(patch)) return

    if (this.position < this.entries.length) {
      this.entries.splice(this.position)
    }

    this.entries.push(this.copyPatch(patch))
    if (this.entries.length > this.limit) {
      this.entries.shift()
    } else {
      this.position += 1
    }
  }

  undo(note: Note): boolean {
    if (!this.canUndo) return false
    const patch = this.entries[this.position - 1]
    if (!patch) return false
    applyEditorPatch(note, patch, 'backward')
    this.position -= 1
    return true
  }

  redo(note: Note): boolean {
    if (!this.canRedo) return false
    const patch = this.entries[this.position]
    if (!patch) return false
    applyEditorPatch(note, patch, 'forward')
    this.position += 1
    return true
  }

  clear(): void {
    this.entries = []
    this.position = 0
  }

  private isNoop(patch: EditorPatch): boolean {
    return (
      (patch.type === 'title' || patch.type === 'todo-text' || patch.type === 'todo-completed') &&
      patch.before === patch.after
    )
  }

  private copyPatch(patch: EditorPatch): EditorPatch {
    if (patch.type === 'todo-insert' || patch.type === 'todo-remove') {
      return { ...patch, todo: { ...patch.todo } }
    }
    return { ...patch }
  }
}
