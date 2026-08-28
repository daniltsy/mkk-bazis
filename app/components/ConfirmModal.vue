<script setup lang="ts">
withDefaults(
  defineProps<{
    modelValue: boolean
    title: string
    description: string
    confirmLabel?: string
    cancelLabel?: string
    tone?: 'danger' | 'primary'
  }>(),
  {
    confirmLabel: 'Подтвердить',
    cancelLabel: 'Отмена',
    tone: 'danger',
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  confirm: []
}>()
</script>

<template>
  <BaseModal
    :model-value="modelValue"
    :title="title"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <p class="modal-description">{{ description }}</p>
    <template #actions>
      <button type="button" class="button button-ghost" @click="emit('update:modelValue', false)">
        {{ cancelLabel }}
      </button>
      <button
        type="button"
        class="button"
        :class="tone === 'danger' ? 'button-danger' : 'button-primary'"
        data-autofocus
        @click="emit('confirm')"
      >
        {{ confirmLabel }}
      </button>
    </template>
  </BaseModal>
</template>
