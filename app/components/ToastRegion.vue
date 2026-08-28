<script setup lang="ts">
const { messages, dismiss } = useToast()
</script>

<template>
  <div class="toast-region" aria-live="polite" aria-atomic="false">
    <TransitionGroup name="toast">
      <div
        v-for="message in messages"
        :key="message.id"
        class="toast"
        :class="`toast-${message.tone}`"
      >
        <span class="toast-dot" aria-hidden="true" />
        <span>{{ message.text }}</span>
        <button type="button" aria-label="Закрыть уведомление" @click="dismiss(message.id)">
          ×
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>
