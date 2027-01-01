/// <reference types="vitest/config" />
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Relative base so the static build works on any host (GitHub Pages, Netlify, Cloudflare Pages).
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  build: {
    rolldownOptions: {
      output: {
        // The text recogniser asks for its language data by file name, so that one is not hashed
        assetFileNames: ({ names }) => (names[0]?.endsWith('.traineddata.gz') ? 'assets/[name][extname]' : 'assets/[name]-[hash][extname]'),
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('react-dom') || id.includes('/react/') || id.includes('\\react\\')) return 'react-vendor'
          if (id.includes('radix-ui') || id.includes('@radix-ui')) return 'radix-vendor'
          if (id.includes('@phosphor-icons')) return 'icons-vendor'
        },
      },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
})
