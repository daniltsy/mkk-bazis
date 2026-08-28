<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    modelValue: boolean
    title: string
    closeLabel?: string
    dismissible?: boolean
  }>(),
  {
    closeLabel: 'Закрыть окно',
    dismissible: true,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  close: []
}>()

const panel = useTemplateRef<HTMLElement>('panel')
const titleId = useId()
let previouslyFocused: HTMLElement | null = null

const focusableSelector = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'textarea:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

function close(): void {
  if (!props.dismissible) return
  emit('update:modelValue', false)
  emit('close')
}

function handleKeydown(event: KeyboardEvent): void {
  if (!props.modelValue) return
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
    return
  }
  if (event.key !== 'Tab' || !panel.value) return

  const items = [...panel.value.querySelectorAll<HTMLElement>(focusableSelector)]
  if (items.length === 0) {
    event.preventDefault()
    panel.value.focus()
    return
  }

  const first = items[0]
  const last = items[items.length - 1]
  if (!first || !last) return
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

watch(
  () => props.modelValue,
  async isOpen => {
    if (isOpen) {
      previouslyFocused = document.activeElement as HTMLElement | null
      document.body.classList.add('modal-open')
      window.addEventListener('keydown', handleKeydown)
      await nextTick()
      const target = panel.value?.querySelector<HTMLElement>(
        '[data-autofocus], button:not([disabled])',
      )
      ;(target ?? panel.value)?.focus()
    } else {
      document.body.classList.remove('modal-open')
      window.removeEventListener('keydown', handleKeydown)
      previouslyFocused?.focus()
    }
  },
)

onBeforeUnmount(() => {
  document.body.classList.remove('modal-open')
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="modelValue" class="modal-backdrop" @mousedown.self="close">
        <section
          ref="panel"
          class="modal-panel"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="titleId"
          tabindex="-1"
        >
          <div class="modal-heading">
            <div>
              <span class="eyebrow">Требуется решение</span>
              <h2 :id="titleId">{{ title }}</h2>
            </div>
            <button
              v-if="dismissible"
              type="button"
              class="icon-button"
              :aria-label="closeLabel"
              @click="close"
            >
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="m5 5 10 10M15 5 5 15" />
              </svg>
            </button>
          </div>
          <div class="modal-body">
            <slot />
          </div>
          <div class="modal-actions">
            <slot name="actions" :close="close" />
          </div>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>
