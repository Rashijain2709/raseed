import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // The PDF part is large, but it only loads when someone downloads an invoice.
  build: { chunkSizeWarningLimit: 1800 },
  server: { proxy: { '/api': 'http://localhost:5183' } }, // npm run dev:api
  test: { environment: 'jsdom', setupFiles: './tests/setup.ts' },
})
