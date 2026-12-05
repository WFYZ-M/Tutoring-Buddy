import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Android (Capacitor) + iPhone (PWA) shell configuration.
 * The renderer is built by electron-vite into `out/renderer`, which is the webDir
 * Capacitor copies into the native Android project (`npx cap sync`).
 */
const config: CapacitorConfig = {
  appId: 'com.tutordesk.tutoringbuddy',
  appName: 'Tutoring Buddy',
  webDir: 'out/renderer',
  server: {
    androidScheme: 'https'
  },
  plugins: {
    CapacitorHttp: {
      enabled: true
    },
    CapacitorSQLite: {
      iosDatabaseLocation: 'Library/CapacitorDatabase',
      iosIsEncryption: false,
      androidIsEncryption: false,
      electronIsEncryption: false
    }
  }
}

export default config
