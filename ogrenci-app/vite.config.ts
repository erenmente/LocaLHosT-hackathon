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
    // shared/yanki/wave.ts içindeki import("ggwave") kökte kurulu değil: ogrenci-app/node_modules'tan çöz
    dedupe: ['ggwave'],
  },
  optimizeDeps: {
    // ggwave CommonJS (emscripten): dev'de ESM'e önceden paketlensin (yalnızca dinamik import ediliyor)
    include: ['ggwave'],
  },
  server: {
    host: true, // aynı ağdaki telefondan deneme için
    // Yalnızca uygulama ve ortak kod sunulsun (repo kökü ağa açılmasın)
    fs: { allow: ['.', '../shared'] },
  },
})
