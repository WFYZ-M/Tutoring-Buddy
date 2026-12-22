import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'

const pkg = JSON.parse(readFileSync(resolve('package.json'), 'utf8')) as {
  version?: string
  build?: { buildVersion?: string }
}
const buildVersion = pkg.build?.buildVersion || pkg.version || ''

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    define: {
      __TB_BUILD_VERSION__: JSON.stringify(buildVersion)
    },
    resolve: {
      alias: {
        '@shared': resolve('src/shared')
      }
    },
    build: {
      rollupOptions: {
        external: ['node:sqlite']
      }
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: {
        '@shared': resolve('src/shared')
      }
    }
  },
  renderer: {
    define: {
      __TB_BUILD_VERSION__: JSON.stringify(buildVersion)
    },
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer'),
        '@shared': resolve('src/shared')
      }
    },
    plugins: [react()]
  }
})
