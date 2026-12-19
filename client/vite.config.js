import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Send /api calls to the Express server, so the app can use relative URLs
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
})