import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { rankHandler } from './server/rankApi.mjs'
import { authHandler } from './server/authApi.mjs'

// Lets `npm run dev` and `npm run preview` serve the live-ranking API too.
const rankApi = () => ({
  name: 'voltwise-rank-api',
  configureServer(server) { server.middlewares.use((req, res, next) => { if (!rankHandler(req, res) && !authHandler(req, res)) next() }) },
  configurePreviewServer(server) { server.middlewares.use((req, res, next) => { if (!rankHandler(req, res) && !authHandler(req, res)) next() }) },
})

export default defineConfig({
  plugins: [react(), tailwindcss(), rankApi()],
  server: { host: true },
  build: { chunkSizeWarningLimit: 2500 },
})
