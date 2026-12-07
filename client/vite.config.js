import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export function createContentSecurityPolicy({ allowLocalApi = false, allowViteHmr = false } = {}) {
  const connectSources = ["'self'"]
  if (allowLocalApi) connectSources.push('http://localhost:5000')
  if (allowViteHmr) connectSources.push('ws://localhost:5173')

  const directives = {
    'default-src': ["'self'"],
    'script-src': ["'self'", 'https://cdn.jsdelivr.net'],
    'style-src': ["'self'", 'https://cdn.jsdelivr.net', 'https://fonts.googleapis.com'],
    'img-src': ["'self'", 'https://cdn.jsdelivr.net'],
    'font-src': ["'self'", 'https://fonts.gstatic.com'],
    'connect-src': connectSources,
    'frame-src': ["'self'", 'https://www.youtube-nocookie.com'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  }

  return Object.entries(directives)
    .map(([directive, sources]) => `${directive} ${sources.join(' ')}`)
    .join('; ')
}

const developmentCsp = createContentSecurityPolicy({ allowLocalApi: true, allowViteHmr: true })
const previewCsp = createContentSecurityPolicy({ allowLocalApi: true })

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    headers: { 'Content-Security-Policy-Report-Only': developmentCsp },
  },
  preview: {
    headers: { 'Content-Security-Policy-Report-Only': previewCsp },
  },
})
