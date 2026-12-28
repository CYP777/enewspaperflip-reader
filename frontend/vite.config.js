import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Fixed: the Flipbook only accepts parent origins listed in its VITE_EMBED_ORIGINS.
    port: 5176,
    strictPort: true,
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
