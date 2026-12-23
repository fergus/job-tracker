import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync } from 'fs'

const { version } = JSON.parse(readFileSync('./package.json', 'utf-8'))

export default defineConfig({
  define: {
    '__APP_VERSION__': JSON.stringify(version)
  },
  plugins: [vue(), tailwindcss()],
  resolve: {
    alias: [
      // The published builds are UMD: they require() all of Vue, which pulls the
      // template compiler into the bundle. The ESM source avoids that.
      { find: /^vuedraggable$/, replacement: 'vuedraggable/src/vuedraggable.js' }
    ]
  },
  server: {
    proxy: {
      '/api': 'http://localhost:3000'
    }
  }
})
