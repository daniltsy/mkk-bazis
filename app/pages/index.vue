<script setup lang="ts">
import type { Note } from '~/types/notes'

useHead({ title: 'Все заметки' })

const notesStore = useNotesStore()
const { show } = useToast()
const query = ref('')
const deleteTarget = ref<Note | null>(null)

const filteredNotes = computed(() => {
  const needle = query.value.trim().toLocaleLowerCase('ru')
  if (!needle) return notesStore.sortedNotes
  return notesStore.sortedNotes.filter(
    note =>
      note.title.toLocaleLowerCase('ru').includes(needle) ||
      note.todos.some(todo => todo.text.toLocaleLowerCase('ru').includes(needle)),
  )
})

const notesCaption = computed(() => {
  const count = notesStore.notes.length
  if (count % 10 === 1 && count % 100 !== 11) return `${count} заметка`
  if ([2, 3, 4].includes(count % 10) && ![12, 13, 14].includes(count % 100))
    return `${count} заметки`
  return `${count} заметок`
})

function confirmDelete(): void {
  if (!deleteTarget.value) return
  const title = deleteTarget.value.title
  notesStore.deleteNote(deleteTarget.value.id)
  deleteTarget.value = null
  show(`Заметка «${title}» удалена`, 'success')
}
</script>

<template>
  <div class="container page-home">
    <section class="home-hero">
      <div>
        <span class="eyebrow">Личная коллекция</span>
        <h1>Все заметки</h1>
        <p>{{ notesCaption }} · хранится только в вашем браузере</p>
      </div>
      <NuxtLink to="/notes/new" class="button button-primary button-large">
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg>
        Создать заметку
      </NuxtLink>
    </section>

    <div v-if="notesStore.storageWarning" class="notice notice-warning" role="status">
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3 2.5 17h15zM10 8v4m0 2v.2" /></svg>
      {{ notesStore.storageWarning }}
    </div>

    <section v-if="notesStore.notes.length" aria-labelledby="notes-heading">
      <div class="list-toolbar">
        <h2 id="notes-heading" class="sr-only">Список заметок</h2>
        <label class="search-field">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <circle cx="8.5" cy="8.5" r="5" />
            <path d="m12 12 4 4" />
          </svg>
          <span class="sr-only">Поиск по заметкам</span>
          <input v-model="query" type="search" placeholder="Найти заметку или задачу…" />
          <button v-if="query" type="button" aria-label="Очистить поиск" @click="query = ''">
            ×
          </button>
        </label>
        <span class="toolbar-hint">Сначала недавно изменённые</span>
      </div>

      <div v-if="filteredNotes.length" class="notes-grid">
        <NoteCard
          v-for="note in filteredNotes"
          :key="note.id"
          :note="note"
          @delete="deleteTarget = $event"
        />
      </div>
      <div v-else class="empty-state compact">
        <span class="empty-mark" aria-hidden="true">∅</span>
        <h2>Ничего не найдено</h2>
        <p>Попробуйте изменить запрос или очистить поиск.</p>
        <button type="button" class="button button-ghost" @click="query = ''">
          Очистить поиск
        </button>
      </div>
    </section>

    <section v-else class="empty-state">
      <span class="empty-illustration" aria-hidden="true">
        <svg viewBox="0 0 120 100" fill="none">
          <path d="M30 14h48l14 14v58H30z" />
          <path d="M78 14v15h14M43 43h36M43 55h28M43 67h21" />
          <path d="m20 69 8 8M20 77l8-8M92 50h10M97 45v10" />
        </svg>
      </span>
      <span class="eyebrow">Чистый лист</span>
      <h2>Здесь появятся ваши заметки</h2>
      <p>Создайте первую, добавьте задачи и отмечайте прогресс в своём ритме.</p>
      <NuxtLink to="/notes/new" class="button button-primary">Создать первую заметку</NuxtLink>
    </section>

    <ConfirmModal
      :model-value="Boolean(deleteTarget)"
      title="Удалить заметку?"
      :description="
        deleteTarget
          ? `«${deleteTarget.title}» и все её задачи будут удалены без возможности восстановления.`
          : ''
      "
      confirm-label="Удалить заметку"
      @update:model-value="deleteTarget = null"
      @confirm="confirmDelete"
    />
  </div>
</template>
