/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import path from 'node:path'

// OFFLINE=1 로 빌드하면 자체 실행 가능한 단일 HTML 파일을 만든다 (공유용)
const offline = process.env.OFFLINE === '1'

export default defineConfig({
  plugins: [react(), tailwindcss(), ...(offline ? [viteSingleFile()] : [])],
  // 오프라인은 file:// 상대경로, Pages는 저장소 이름이 경로에 붙는다
  base: offline ? './' : process.env.GITHUB_PAGES === 'true' ? '/curriculum-web/' : '/',
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  build: offline
    ? {
        outDir: 'dist-offline',
        assetsInlineLimit: 100_000_000,
        chunkSizeWarningLimit: 100_000_000,
        cssCodeSplit: false,
      }
    : undefined,
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
})
