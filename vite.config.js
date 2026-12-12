import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
const REPO_BASE = '/edumate_arsene/'

export default defineConfig({
  base: process.env.VERCEL ? '/' : REPO_BASE,
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
})