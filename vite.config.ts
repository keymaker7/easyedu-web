/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // GitHub Pages는 https://<user>.github.io/<repo>/ 로 서빙되므로 base가 필요하다
  base: process.env.GITHUB_PAGES === 'true' ? '/curriculum-web/' : '/',
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
})
