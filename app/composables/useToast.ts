export interface ToastMessage {
  id: number
  text: string
  tone: 'success' | 'info' | 'danger'
}

export function useToast() {
  const messages = useState<ToastMessage[]>('toast-messages', () => [])
  let nextId = Date.now()

  function show(text: string, tone: ToastMessage['tone'] = 'info', duration = 3500): void {
    const id = nextId++
    messages.value.push({ id, text, tone })
    window.setTimeout(() => dismiss(id), duration)
  }

  function dismiss(id: number): void {
    messages.value = messages.value.filter(message => message.id !== id)
  }

  return { messages, show, dismiss }
}
