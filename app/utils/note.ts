import type { Note, TodoItem } from '~/types/notes'

export function createId(prefix: 'note' | 'todo' = 'note'): string {
  const id =
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  return `${prefix}-${id}`
}

export function createTodo(text = ''): TodoItem {
  return {
    id: createId('todo'),
    text,
    completed: false,
  }
}

export function createEmptyNote(): Note {
  const now = new Date().toISOString()
  return {
    id: createId('note'),
    title: '',
    todos: [createTodo()],
    createdAt: now,
    updatedAt: now,
    revision: 0,
  }
}

export function cloneNote(note: Note): Note {
  return {
    ...note,
    todos: note.todos.map(todo => ({ ...todo })),
  }
}

export function notesEqual(left: Note, right: Note): boolean {
  return (
    left.title === right.title &&
    left.todos.length === right.todos.length &&
    left.todos.every((todo, index) => {
      const other = right.todos[index]
      return (
        other !== undefined &&
        todo.id === other.id &&
        todo.text === other.text &&
        todo.completed === other.completed
      )
    })
  )
}

export function makeSeedNotes(): Note[] {
  const now = new Date().toISOString()
  return [
    {
      id: 'note-welcome',
      title: 'Добро пожаловать в Заметки',
      todos: [
        { id: 'todo-welcome-1', text: 'Открыть заметку и отметить задачу', completed: true },
        { id: 'todo-welcome-2', text: 'Попробовать отмену и повтор действия', completed: false },
        { id: 'todo-welcome-3', text: 'Создать собственную заметку', completed: false },
      ],
      createdAt: now,
      updatedAt: now,
      revision: 1,
    },
    {
      id: 'note-weekend',
      title: 'Планы на выходные',
      todos: [
        { id: 'todo-weekend-1', text: 'Забрать книгу из библиотеки', completed: false },
        { id: 'todo-weekend-2', text: 'Купить продукты к завтраку', completed: false },
        { id: 'todo-weekend-3', text: 'Позвонить родителям', completed: true },
        { id: 'todo-weekend-4', text: 'Разобрать фотографии', completed: false },
      ],
      createdAt: now,
      updatedAt: now,
      revision: 1,
    },
  ]
}
