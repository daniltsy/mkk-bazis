import { describe, expect, it } from 'vitest'
import { getHistoryShortcut, type HistoryKeyboardEvent } from '../app/utils/keyboard'

function keyboardEvent(overrides: Partial<HistoryKeyboardEvent> = {}): HistoryKeyboardEvent {
  return {
    ctrlKey: true,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    key: 'z',
    code: 'KeyZ',
    ...overrides,
  }
}

describe('history keyboard shortcuts', () => {
  it('распознаёт Ctrl+Z в английской раскладке', () => {
    expect(getHistoryShortcut(keyboardEvent())).toBe('undo')
  })

  it('распознаёт физическую клавишу Z в русской раскладке', () => {
    expect(getHistoryShortcut(keyboardEvent({ key: 'я', code: 'KeyZ' }))).toBe('undo')
  })

  it('распознаёт Ctrl+Shift+Z в русской раскладке', () => {
    expect(getHistoryShortcut(keyboardEvent({ key: 'Я', code: 'KeyZ', shiftKey: true }))).toBe(
      'redo',
    )
  })

  it('поддерживает Cmd+Z на macOS', () => {
    expect(getHistoryShortcut(keyboardEvent({ ctrlKey: false, metaKey: true }))).toBe('undo')
  })

  it('не перехватывает сочетания с Alt и посторонние клавиши', () => {
    expect(getHistoryShortcut(keyboardEvent({ altKey: true }))).toBeNull()
    expect(getHistoryShortcut(keyboardEvent({ key: 'x', code: 'KeyX' }))).toBeNull()
  })
})
