<script setup lang="ts">
const notesStore = useNotesStore()

onMounted(() => notesStore.hydrate())
</script>

<template>
  <div class="app-shell">
    <AppHeader />
    <main id="main-content" class="main-content">
      <NuxtPage />
    </main>
    <ToastRegion />
  </div>
</template>
