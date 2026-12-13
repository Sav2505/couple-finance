import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

const apiProxyTarget = process.env.FINANCE_API_PROXY_TARGET || 'http://localhost:3030'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5180,
    proxy: Object.fromEntries(
      ['/wallets', '/history', '/settings', '/auth'].map((route) => [route, {
        target: apiProxyTarget,
        changeOrigin: true,
      }]),
    ),
  },
})
