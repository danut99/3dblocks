import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import projectApiPlugin from './server/projects.mjs'

export default defineConfig({
  plugins: [react(), projectApiPlugin()],
  server: { watch: { ignored: ['**/.sprout-data/**'] } },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/three/build/three.core.js')) return 'three-core'
          if (id.includes('/three/build/three.module.js')) return 'three-webgl'
          if (id.includes('/node_modules/blockly/')) return 'blockly'
        },
      },
    },
  },
})
