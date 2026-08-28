<script setup lang="ts">
import type { Note } from '~/types/notes'

const props = defineProps<{ note: Note }>()
defineEmits<{ delete: [note: Note] }>()

const visibleTodos = computed(() => props.note.todos.slice(0, 3))
const remainingCount = computed(() =>
  Math.max(0, props.note.todos.length - visibleTodos.value.length),
)
const completedCount = computed(() => props.note.todos.filter(todo => todo.completed).length)

const formattedDate = computed(() =>
  new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(props.note.updatedAt)),
)
</script>

<template>
  <article class="note-card">
    <div class="note-card-topline">
      <span class="note-date">Обновлено {{ formattedDate }}</span>
      <span class="note-progress">{{ completedCount }}/{{ note.todos.length }}</span>
    </div>
    <h2>
      <NuxtLink :to="`/notes/${note.id}`">{{ note.title }}</NuxtLink>
    </h2>
    <ul v-if="visibleTodos.length" class="todo-preview" aria-label="Задачи в заметке">
      <li v-for="todo in visibleTodos" :key="todo.id" :class="{ completed: todo.completed }">
        <span class="preview-check" aria-hidden="true">
          <svg v-if="todo.completed" viewBox="0 0 16 16"><path d="m3 8 3 3 7-7" /></svg>
        </span>
        <span>{{ todo.text }}</span>
      </li>
    </ul>
    <p v-else class="no-todos">В этой заметке пока нет задач</p>
    <p v-if="remainingCount" class="remaining-count">и ещё {{ remainingCount }}</p>
    <div class="note-card-actions">
      <NuxtLink :to="`/notes/${note.id}`" class="text-link">
        Открыть
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 6l4 4-4 4" /></svg>
      </NuxtLink>
      <button
        type="button"
        class="delete-link"
        :aria-label="`Удалить заметку «${note.title}»`"
        @click="$emit('delete', note)"
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M4 6h12M8 6V4h4v2m3 0-1 11H6L5 6m3 3v5m4-5v5" />
        </svg>
        Удалить
      </button>
    </div>
  </article>
</template>
