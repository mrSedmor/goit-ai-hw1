import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import ui from '@nuxt/ui/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    ui({
      // Light and dark themes; the choice is saved in localStorage ('vueuse-color-scheme').
      colorMode: true,
      router: false,
      // Bundle every icon used in the code, so no requests go to api.iconify.design.
      icon: { clientBundle: { scan: true } },
      ui: {
        colors: {
          primary: 'red',
          neutral: 'zinc',
        },
      },
    }),
    vueDevTools(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
