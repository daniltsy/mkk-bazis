<script setup lang="ts">
import type { TodoItem } from '~/types/notes'

defineProps<{
  todo: TodoItem
  index: number
  error?: string
}>()

const emit = defineEmits<{
  textInput: [value: string]
  textFocus: []
  textBlur: []
  toggle: []
  remove: []
}>()

function onInput(event: Event): void {
  emit('textInput', (event.target as HTMLInputElement).value)
}
</script>

<template>
  <li class="todo-editor-row" :class="{ 'has-error': error }">
    <label class="todo-checkbox">
      <input
        :checked="todo.completed"
        type="checkbox"
        :aria-label="`Отметить задачу ${index + 1}`"
        @change="emit('toggle')"
      />
      <span aria-hidden="true">
        <svg viewBox="0 0 16 16"><path d="m3 8 3 3 7-7" /></svg>
      </span>
    </label>
    <div class="todo-input-wrap">
      <input
        :value="todo.text"
        type="text"
        :data-todo-id="todo.id"
        :class="{ completed: todo.completed }"
        :aria-label="`Текст задачи ${index + 1}`"
        :aria-invalid="Boolean(error)"
        :aria-describedby="error ? `todo-error-${todo.id}` : undefined"
        placeholder="Что нужно сделать?"
        @focus="emit('textFocus')"
        @input="onInput"
        @blur="emit('textBlur')"
      />
      <span v-if="error" :id="`todo-error-${todo.id}`" class="field-error">{{ error }}</span>
    </div>
    <button
      type="button"
      class="todo-remove"
      :aria-label="`Удалить задачу ${index + 1}`"
      @click="emit('remove')"
    >
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15" /></svg>
    </button>
  </li>
</template>
