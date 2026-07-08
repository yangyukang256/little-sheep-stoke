import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // 腾讯财经 API（主力，最稳定）
      '/api-tc': {
        target: 'https://qt.gtimg.cn',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api-tc/, ''),
      },
      // 腾讯财经 K 线 API
      '/api-tc-kline': {
        target: 'https://web.ifzq.gtimg.cn',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api-tc-kline/, ''),
      },
      // 东方财富 API（备用）
      '/api-quote': {
        target: 'https://push2.eastmoney.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api-quote/, ''),
      },
      '/api-his': {
        target: 'https://push2his.eastmoney.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api-his/, ''),
      },
    },
  },
})
