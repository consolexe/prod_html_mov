import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/auth': 'http://localhost:3000',
      '/movies': 'http://localhost:3000',
      '/movie-info': 'http://localhost:3000',
      '/generate-posters': 'http://localhost:3000',
      '/posters': 'http://localhost:3000'
    }
  }
})
