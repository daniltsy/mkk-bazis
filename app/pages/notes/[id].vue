<script setup lang="ts">
import type { Note } from '~/types/notes'
import { PatchHistory, type EditorPatch } from '~/utils/history'
import { getHistoryShortcut, isNativeUndoTarget } from '~/utils/keyboard'
import { cloneNote, createEmptyNote, createId, createTodo, notesEqual } from '~/utils/note'
import { readDraft, removeDraft, writeDraft } from '~/utils/storage'

const route = useRoute()
const router = useRouter()
const notesStore = useNotesStore()
const { show } = useToast()
const routeId = String(route.params.id)
const isNew = routeId === 'new'
const sourceNote = isNew ? null : notesStore.noteById(routeId)
const notFound = !isNew && !sourceNote
const initialNote = sourceNote ? cloneNote(sourceNote) : createEmptyNote()
const form = reactive<Note>(cloneNote(initialNote))
const baseSnapshot = ref(cloneNote(initialNote))
const baseRevision = ref<number | null>(sourceNote?.revision ?? null)
const history = new PatchHistory(50)
const historyTick = ref(0)
const untouchedAddedTodoId = ref<string | null>(null)

interface PendingText {
  before: string
  timer: number | null
}

const pendingText = new Map<string, PendingText>()
const titleError = ref('')
const todoErrors = reactive<Record<string, string>>({})
const cancelModalOpen = ref(false)
const deleteModalOpen = ref(false)
const recoveryModalOpen = ref(false)
const missingModalOpen = ref(false)
const conflictModalOpen = ref(false)
const conflictNote = ref<Note | null>(null)
const removedExternally = ref(false)
const draftReady = ref(false)
let draftTimer: number | null = null

const dirty = computed(() => !notesEqual(form, baseSnapshot.value))
const canUndo = computed(() => {
  void historyTick.value
  return history.canUndo
})
const canRedo = computed(() => {
  void historyTick.value
  return history.canRedo
})
const completedCount = computed(() => form.todos.filter(todo => todo.completed).length)
const pageTitle = computed(() => (isNew ? 'Новая заметка' : form.title || 'Без названия'))

useHead(() => ({ title: `${pageTitle.value}` }))

function currentText(key: string): string {
  if (key === 'title') return form.title
  const todoId = key.slice(5)
  return form.todos.find(todo => todo.id === todoId)?.text ?? ''
}

function beginText(key: string): void {
  if (!pendingText.has(key)) {
    pendingText.set(key, { before: currentText(key), timer: null })
  }
}

function scheduleTextCommit(key: string): void {
  const pending = pendingText.get(key)
  if (!pending) return
  if (pending.timer !== null) window.clearTimeout(pending.timer)
  pending.timer = window.setTimeout(() => commitText(key), 700)
}

function commitText(key: string): void {
  const pending = pendingText.get(key)
  if (!pending) return
  if (pending.timer !== null) window.clearTimeout(pending.timer)
  const after = currentText(key)
  const patch: EditorPatch =
    key === 'title'
      ? { type: 'title', before: pending.before, after }
      : { type: 'todo-text', todoId: key.slice(5), before: pending.before, after }
  history.record(patch)
  historyTick.value += 1
  pendingText.delete(key)
}

function flushTextChanges(): void {
  for (const key of [...pendingText.keys()]) commitText(key)
}

function onTitleInput(event: Event): void {
  beginText('title')
  form.title = (event.target as HTMLInputElement).value
  titleError.value = ''
  scheduleTextCommit('title')
}

function onTodoInput(todoId: string, value: string): void {
  if (untouchedAddedTodoId.value === todoId) untouchedAddedTodoId.value = null
  const key = `todo:${todoId}`
  beginText(key)
  const todo = form.todos.find(item => item.id === todoId)
  if (todo) todo.text = value
  delete todoErrors[todoId]
  scheduleTextCommit(key)
}

function record(patch: EditorPatch): void {
  history.record(patch)
  historyTick.value += 1
}

function addTodo(): void {
  flushTextChanges()
  const todo = createTodo()
  const index = form.todos.length
  form.todos.push(todo)
  untouchedAddedTodoId.value = todo.id
  record({ type: 'todo-insert', todo, index })
  nextTick(() =>
    document.querySelector<HTMLInputElement>(`[aria-label="Текст задачи ${index + 1}"]`)?.focus(),
  )
}

function removeTodo(id: string): void {
  flushTextChanges()
  const index = form.todos.findIndex(todo => todo.id === id)
  if (index < 0) return
  const todo = form.todos[index]
  if (!todo) return
  form.todos.splice(index, 1)
  if (untouchedAddedTodoId.value === id) untouchedAddedTodoId.value = null
  delete todoErrors[id]
  record({ type: 'todo-remove', todo, index })
}

function toggleTodo(id: string): void {
  flushTextChanges()
  const todo = form.todos.find(item => item.id === id)
  if (!todo) return
  const before = todo.completed
  todo.completed = !todo.completed
  record({ type: 'todo-completed', todoId: id, before, after: todo.completed })
}

function undo(): void {
  flushTextChanges()
  if (history.undo(form)) {
    if (
      untouchedAddedTodoId.value &&
      !form.todos.some(todo => todo.id === untouchedAddedTodoId.value)
    ) {
      untouchedAddedTodoId.value = null
    }
    historyTick.value += 1
  }
}

function redo(): void {
  flushTextChanges()
  if (history.redo(form)) historyTick.value += 1
}

function validate(): boolean {
  titleError.value = form.title.trim() ? '' : 'Добавьте название заметки'
  for (const key of Object.keys(todoErrors)) delete todoErrors[key]
  for (const todo of form.todos) {
    if (!todo.text.trim()) todoErrors[todo.id] = 'Задача не может быть пустой'
  }
  if (titleError.value) {
    nextTick(() => document.querySelector<HTMLInputElement>('#note-title')?.focus())
  } else {
    const firstInvalid = form.todos.find(todo => todoErrors[todo.id])
    if (firstInvalid) {
      const index = form.todos.findIndex(todo => todo.id === firstInvalid.id)
      nextTick(() =>
        document
          .querySelector<HTMLInputElement>(`[aria-label="Текст задачи ${index + 1}"]`)
          ?.focus(),
      )
    }
  }
  return !titleError.value && Object.keys(todoErrors).length === 0
}

function clearDraft(): void {
  if (draftTimer !== null) window.clearTimeout(draftTimer)
  removeDraft(localStorage, routeId)
}

async function finishSaved(saved: Note): Promise<void> {
  draftReady.value = false
  clearDraft()
  history.clear()
  historyTick.value += 1
  baseSnapshot.value = cloneNote(saved)
  baseRevision.value = saved.revision
  show(isNew ? 'Заметка создана' : 'Изменения сохранены', 'success')
  await router.push('/')
}

async function save(force = false): Promise<void> {
  flushTextChanges()
  if (!validate()) return

  if (isNew) {
    await finishSaved(notesStore.createNote(form))
    return
  }

  if (baseRevision.value === null) return
  const result = notesStore.saveNote(form, baseRevision.value, force)
  if (result.status === 'saved') {
    conflictModalOpen.value = false
    await finishSaved(result.note)
  } else if (result.status === 'missing') {
    missingModalOpen.value = true
  } else {
    conflictNote.value = result.current
    conflictModalOpen.value = true
  }
}

async function saveAsCopy(): Promise<void> {
  const copy = cloneNote(form)
  copy.id = createId('note')
  missingModalOpen.value = false
  await finishSaved(notesStore.createNote(copy))
}

function reloadConflictVersion(): void {
  if (!conflictNote.value) return
  Object.assign(form, cloneNote(conflictNote.value))
  baseSnapshot.value = cloneNote(conflictNote.value)
  baseRevision.value = conflictNote.value.revision
  history.clear()
  historyTick.value += 1
  clearDraft()
  draftReady.value = true
  conflictModalOpen.value = false
  show('Загружена версия из другой вкладки', 'info')
}

function requestCancel(): void {
  flushTextChanges()
  if (dirty.value) cancelModalOpen.value = true
  else void cancelEditing()
}

async function cancelEditing(): Promise<void> {
  cancelModalOpen.value = false
  draftReady.value = false
  clearDraft()
  history.clear()
  await router.push('/')
}

async function deleteCurrent(): Promise<void> {
  deleteModalOpen.value = false
  if (!isNew) notesStore.deleteNote(form.id)
  draftReady.value = false
  clearDraft()
  show('Заметка удалена', 'success')
  await router.push('/')
}

function recoverDraft(): void {
  const draft = readDraft(localStorage, routeId)
  if (draft) {
    Object.assign(form, cloneNote(draft.note))
    history.clear()
    historyTick.value += 1
    show('Черновик восстановлен', 'success')
  }
  recoveryModalOpen.value = false
  draftReady.value = true
}

function discardDraft(): void {
  removeDraft(localStorage, routeId)
  recoveryModalOpen.value = false
  draftReady.value = true
}

function persistDraftNow(): void {
  if (!draftReady.value || notFound || !dirty.value) return
  writeDraft(localStorage, {
    version: 1,
    noteId: routeId,
    baseRevision: baseRevision.value,
    savedAt: new Date().toISOString(),
    note: cloneNote(form),
  })
}

function handleShortcut(event: KeyboardEvent): void {
  const shortcut = getHistoryShortcut(event)
  if (!shortcut) return
  const target = event.target instanceof Element ? event.target : null
  const targetTodoId = target?.closest<HTMLInputElement>('input[data-todo-id]')?.dataset.todoId
  const isUntouchedAddedTodo =
    shortcut === 'undo' &&
    targetTodoId === untouchedAddedTodoId.value &&
    form.todos.find(todo => todo.id === targetTodoId)?.text === ''
  if (isNativeUndoTarget(event.target) && !isUntouchedAddedTodo) return
  event.preventDefault()
  if (shortcut === 'redo') redo()
  else undo()
}

watch(
  form,
  () => {
    if (!draftReady.value || notFound) return
    if (draftTimer !== null) window.clearTimeout(draftTimer)
    if (!dirty.value) {
      removeDraft(localStorage, routeId)
      return
    }
    draftTimer = window.setTimeout(persistDraftNow, 700)
  },
  { deep: true },
)

if (!isNew) {
  watch(
    () => notesStore.noteById(routeId),
    note => {
      if (!note && baseRevision.value !== null) removedExternally.value = true
    },
  )
}

onMounted(() => {
  if (!notFound) {
    const draft = readDraft(localStorage, routeId)
    if (draft && !notesEqual(draft.note, baseSnapshot.value)) recoveryModalOpen.value = true
    else draftReady.value = true
  }
  window.addEventListener('keydown', handleShortcut)
  window.addEventListener('beforeunload', persistDraftNow)
})

onBeforeUnmount(() => {
  flushTextChanges()
  if (draftTimer !== null) window.clearTimeout(draftTimer)
  persistDraftNow()
  for (const pending of pendingText.values()) {
    if (pending.timer !== null) window.clearTimeout(pending.timer)
  }
  window.removeEventListener('keydown', handleShortcut)
  window.removeEventListener('beforeunload', persistDraftNow)
})
</script>

<template>
  <div class="container editor-page">
    <section v-if="notFound" class="not-found-panel">
      <span class="not-found-code">404</span>
      <span class="eyebrow">Заметка не найдена</span>
      <h1>Похоже, этой страницы больше нет</h1>
      <p>Возможно, заметку удалили в другой вкладке или адрес был введён неверно.</p>
      <NuxtLink to="/" class="button button-primary">Вернуться к заметкам</NuxtLink>
    </section>

    <template v-else>
      <nav class="editor-breadcrumbs" aria-label="Хлебные крошки">
        <NuxtLink to="/">Все заметки</NuxtLink>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{{ isNew ? 'Новая заметка' : 'Редактирование' }}</span>
      </nav>

      <div v-if="removedExternally" class="notice notice-danger" role="alert">
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M10 3 2.5 17h15zM10 8v4m0 2v.2" />
        </svg>
        <span
          >Эта заметка удалена в другой вкладке. Можно сохранить текущий черновик как новую
          заметку.</span
        >
        <button type="button" class="text-link" @click="missingModalOpen = true">
          Что делать?
        </button>
      </div>

      <div class="editor-heading-row">
        <div>
          <span class="eyebrow">{{ isNew ? 'Новый лист' : 'Режим редактирования' }}</span>
          <h1>{{ isNew ? 'Создать заметку' : 'Редактировать заметку' }}</h1>
        </div>
        <div class="history-controls" aria-label="История изменений">
          <button
            type="button"
            class="icon-action"
            :disabled="!canUndo"
            title="Отменить (Ctrl+Z)"
            @click="undo"
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M7 6 3 10l4 4M4 10h7a5 5 0 0 1 5 5" />
            </svg>
            <span>Отменить</span>
          </button>
          <button
            type="button"
            class="icon-action"
            :disabled="!canRedo"
            title="Повторить (Ctrl+Shift+Z)"
            @click="redo"
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="m13 6 4 4-4 4m3-4H9a5 5 0 0 0-5 5" />
            </svg>
            <span>Повторить</span>
          </button>
        </div>
      </div>

      <form class="editor-card" novalidate @submit.prevent="save()">
        <div class="field-group">
          <label for="note-title">Название</label>
          <input
            id="note-title"
            :value="form.title"
            type="text"
            class="title-input"
            :class="{ invalid: titleError }"
            :aria-invalid="Boolean(titleError)"
            aria-describedby="title-hint title-error"
            placeholder="Например, План на неделю"
            @focus="beginText('title')"
            @input="onTitleInput"
            @blur="commitText('title')"
          />
          <div class="field-meta">
            <span id="title-hint">Коротко и по существу</span>
            <span v-if="titleError" id="title-error" class="field-error">{{ titleError }}</span>
          </div>
        </div>

        <div class="todos-heading">
          <div>
            <label>Задачи</label>
            <span v-if="form.todos.length"
              >{{ completedCount }} из {{ form.todos.length }} выполнено</span
            >
          </div>
          <button type="button" class="add-todo" @click="addTodo">
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg>
            Добавить задачу
          </button>
        </div>

        <ol v-if="form.todos.length" class="todo-editor-list">
          <TodoEditorItem
            v-for="(todo, index) in form.todos"
            :key="todo.id"
            :todo="todo"
            :index="index"
            :error="todoErrors[todo.id]"
            @text-focus="beginText(`todo:${todo.id}`)"
            @text-input="onTodoInput(todo.id, $event)"
            @text-blur="commitText(`todo:${todo.id}`)"
            @toggle="toggleTodo(todo.id)"
            @remove="removeTodo(todo.id)"
          />
        </ol>
        <div v-else class="todos-empty">
          <p>Список задач пуст</p>
          <span>Добавьте первую задачу — её всегда можно удалить позже.</span>
        </div>

        <div class="editor-footer">
          <div class="editor-destructive">
            <button v-if="!isNew" type="button" class="delete-link" @click="deleteModalOpen = true">
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M4 6h12M8 6V4h4v2m3 0-1 11H6L5 6m3 3v5m4-5v5" />
              </svg>
              Удалить заметку
            </button>
          </div>
          <div class="editor-primary-actions">
            <button type="button" class="button button-ghost" @click="requestCancel">
              Отменить
            </button>
            <button type="submit" class="button button-primary">
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5 8 14l8-8" /></svg>
              {{ isNew ? 'Создать заметку' : 'Сохранить изменения' }}
            </button>
          </div>
        </div>
      </form>
      <p class="autosave-hint">
        <span aria-hidden="true" /> Черновик сохраняется локально после паузы
      </p>
    </template>

    <ConfirmModal
      v-model="cancelModalOpen"
      title="Отменить редактирование?"
      description="Все несохранённые изменения и черновик будут удалены. Вернуть их не получится."
      confirm-label="Не сохранять"
      @confirm="cancelEditing"
    />

    <ConfirmModal
      v-model="deleteModalOpen"
      title="Удалить заметку?"
      description="Заметка и все её задачи будут удалены без возможности восстановления."
      confirm-label="Удалить заметку"
      @confirm="deleteCurrent"
    />

    <BaseModal v-model="recoveryModalOpen" title="Восстановить черновик?" :dismissible="false">
      <p class="modal-description">
        После прошлого визита остались несохранённые изменения. Продолжить с того места?
      </p>
      <template #actions>
        <button type="button" class="button button-ghost" @click="discardDraft">
          Начать заново
        </button>
        <button type="button" class="button button-primary" data-autofocus @click="recoverDraft">
          Восстановить
        </button>
      </template>
    </BaseModal>

    <BaseModal
      v-model="missingModalOpen"
      title="Заметка удалена в другой вкладке"
      :dismissible="false"
    >
      <p class="modal-description">
        Исходной заметки больше нет, но текущие изменения не потеряны. Сохраните их как новую
        заметку или вернитесь к списку.
      </p>
      <template #actions>
        <button type="button" class="button button-ghost" @click="cancelEditing">
          Вернуться к списку
        </button>
        <button type="button" class="button button-primary" data-autofocus @click="saveAsCopy">
          Сохранить как новую
        </button>
      </template>
    </BaseModal>

    <BaseModal
      v-model="conflictModalOpen"
      title="Заметка изменилась в другой вкладке"
      :dismissible="false"
    >
      <p class="modal-description">
        Выберите, какую версию оставить. Текущий черновик сохранён и не пропадёт до вашего решения.
      </p>
      <template #actions>
        <button type="button" class="button button-ghost" @click="reloadConflictVersion">
          Загрузить другую версию
        </button>
        <button type="button" class="button button-primary" data-autofocus @click="save(true)">
          Оставить мою
        </button>
      </template>
    </BaseModal>
  </div>
</template>
