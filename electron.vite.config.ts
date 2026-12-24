import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'
import type { Plugin } from 'vite'

/** Live reload needs an inline script and a socket; the built app allows neither. */
const relaxPolicyForDevServer: Plugin = {
  name: 'relax-policy-for-dev-server',
  apply: 'serve',
  transformIndexHtml: (html) =>
    html.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'; connect-src 'self' ws:")
}

export default defineConfig({
  main: {},
  // Sandboxed preload scripts must be CommonJS.
  preload: { build: { rollupOptions: { output: { format: 'cjs', entryFileNames: '[name].js' } } } },
  renderer: {
    plugins: [react(), relaxPolicyForDevServer],
    build: {
      rollupOptions: { input: ['src/renderer/index.html', 'src/renderer/popup.html'] }
    }
  }
})
