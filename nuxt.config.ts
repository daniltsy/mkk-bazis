export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  ssr: false,
  modules: ['@pinia/nuxt'],
  css: ['~/assets/styles/main.scss'],
  app: {
    head: {
      htmlAttrs: { lang: 'ru' },
      title: 'Заметки',
      meta: [
        { name: 'description', content: 'Локальное приложение для заметок и задач' },
        { name: 'theme-color', content: '#f5f1e8' },
      ],
    },
  },
  typescript: {
    strict: true,
    typeCheck: true,
  },
})
