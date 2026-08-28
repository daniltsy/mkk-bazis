import { describe, expect, it } from 'vitest'
import type { Note } from '../app/types/notes'
import { PatchHistory } from '../app/utils/history'

function makeNote(): Note {
  return {
    id: 'note-1',
    title: 'Исходное название',
    todos: [{ id: 'todo-1', text: 'Первая задача', completed: false }],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    revision: 1,
  }
}

describe('PatchHistory', () => {
  it('отменяет и повторяет скалярное изменение без копии заметки', () => {
    const note = makeNote()
    const history = new PatchHistory()

    note.title = 'Новое название'
    history.record({ type: 'title', before: 'Исходное название', after: 'Новое название' })

    expect(history.undo(note)).toBe(true)
    expect(note.title).toBe('Исходное название')
    expect(history.canRedo).toBe(true)

    expect(history.redo(note)).toBe(true)
    expect(note.title).toBe('Новое название')
  })

  it('хранит добавление, удаление и отметку как атомарные патчи', () => {
    const note = makeNote()
    const history = new PatchHistory()
    const added = { id: 'todo-2', text: 'Вторая задача', completed: false }

    note.todos.push(added)
    history.record({ type: 'todo-insert', todo: added, index: 1 })
    note.todos[0]!.completed = true
    history.record({ type: 'todo-completed', todoId: 'todo-1', before: false, after: true })
    const removed = note.todos.shift()!
    history.record({ type: 'todo-remove', todo: removed, index: 0 })

    history.undo(note)
    expect(note.todos.map(todo => todo.id)).toEqual(['todo-1', 'todo-2'])
    history.undo(note)
    expect(note.todos[0]!.completed).toBe(false)
    history.undo(note)
    expect(note.todos.map(todo => todo.id)).toEqual(['todo-1'])
  })

  it('очищает redo-ветку после нового действия', () => {
    const note = makeNote()
    const history = new PatchHistory()

    note.title = 'Версия 2'
    history.record({ type: 'title', before: 'Исходное название', after: 'Версия 2' })
    history.undo(note)
    note.title = 'Другая версия'
    history.record({ type: 'title', before: 'Исходное название', after: 'Другая версия' })

    expect(history.canRedo).toBe(false)
    expect(note.title).toBe('Другая версия')
  })

  it('ограничивает историю пятьюдесятью патчами', () => {
    const note = makeNote()
    const history = new PatchHistory(50)

    for (let index = 0; index < 65; index += 1) {
      history.record({ type: 'title', before: String(index), after: String(index + 1) })
    }

    expect(history.size).toBe(50)
    let undoCount = 0
    while (history.undo(note)) undoCount += 1
    expect(undoCount).toBe(50)
  })

  it('не добавляет пустые изменения', () => {
    const history = new PatchHistory()
    history.record({ type: 'todo-text', todoId: 'todo-1', before: 'Текст', after: 'Текст' })
    expect(history.size).toBe(0)
  })
})
