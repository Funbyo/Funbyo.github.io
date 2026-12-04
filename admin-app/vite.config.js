
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],

  // 后台正式访问路径
  base: '/admin/',

  // 构建结果直接输出到 Hexo 的 source/admin
  build: {
    outDir: '../source/admin',
    emptyOutDir: true,
  },
})
