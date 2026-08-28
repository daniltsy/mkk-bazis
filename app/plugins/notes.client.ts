import { NOTES_STORAGE_KEY } from '~/utils/storage'

export default defineNuxtPlugin(() => {
  const notesStore = useNotesStore()
  notesStore.hydrate()

  window.addEventListener('storage', event => {
    if (event.key === NOTES_STORAGE_KEY) {
      notesStore.applyExternalSnapshot(event.newValue)
    }
  })
})
