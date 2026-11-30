import { defineConfig } from 'vitest/config'
import { loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import pkg from './package.json' with { type: 'json' }
import { SEO_PAGE_FILES } from './src/app/seoPages.ts'
import { buildCsp } from './src/config/csp.ts'
import { githubAppConfig, loginHelperOrigin } from './src/config/githubApp.ts'

// The config runs in Node; the app's tsconfig has no Node types, so declare the one global used.
declare const process: { env: Record<string, string | undefined> }

// The Content Security Policy is built in src/config/csp.ts.
function cspPlugin(csp: string): Plugin {
  return {
    name: 'inject-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`,
      )
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    cspPlugin(buildCsp(loginHelperOrigin(githubAppConfig(loadEnv(mode, '.', 'VITE_'))))),
  ],
  // Relative base: works on any GitHub Pages path (hash routing, so no deep-link rewrites needed).
  base: './',
  // Only the version string reaches the bundle, not the whole manifest. Deploys pass the next
  // release version (scripts/next-version.mjs); local builds fall back to package.json.
  define: {
    __APP_VERSION__: JSON.stringify(process.env.APP_VERSION || pkg.version),
  },
  build: {
    chunkSizeWarningLimit: 1500,
    // The app plus the static search pages; each HTML entry gets the CSP from cspPlugin.
    rollupOptions: {
      input: ['index.html', ...SEO_PAGE_FILES],
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    // Pin the process zone so no test passes only because of the machine's zone; zone-aware
    // code is tested with explicit zones such as Europe/Vienna.
    env: { TZ: 'UTC' },
    css: false,
  },
}))
