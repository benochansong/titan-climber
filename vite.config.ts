import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.endsWith('/Language.ts')) return 'language'
          if (/\/(AudioMixer|DynamicMusic|Soundscape)\.ts$/.test(id)) return 'sound'
          if (id.includes('/node_modules/three/'))
            return id.endsWith('three.core.js') ? 'three-core' : 'three-renderer'
        },
      },
    },
  },
})
