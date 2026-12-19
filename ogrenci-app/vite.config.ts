import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const sharedDir = fileURLToPath(new URL('../shared', import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Capacitor dosyaları yerelden açar: göreli yollar gerekli
  base: './',
  resolve: {
    // Next.js tarafındaki gibi ortak kod: @shared/yanki/protocol
    alias: { '@shared': sharedDir },
  },
  server: {
    host: true, // aynı ağdaki telefondan deneme için
    fs: { allow: ['..'] },
  },
})
