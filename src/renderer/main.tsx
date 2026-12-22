import React from 'react'
import ReactDOM from 'react-dom/client'
import './styles/themes.css'
import './styles/buddy.css'
import './styles/splash.css'
import './styles/mobile.css'
import { applyBootThemeSync } from './components/common/LaunchSplash'
import { App } from './App'

applyBootThemeSync()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)

let updateBanner: HTMLButtonElement | null = null

/** Non-blocking "new version" pill; clicking it activates the waiting worker and reloads. */
function showServiceWorkerUpdate(registration: ServiceWorkerRegistration): void {
  if (updateBanner || typeof document === 'undefined') return

  const prefersZh = (navigator.language || document.documentElement.lang || 'zh')
    .toLowerCase()
    .startsWith('zh')

  const banner = document.createElement('button')
  banner.type = 'button'
  banner.className = 'sw-update-banner'
  banner.setAttribute('aria-live', 'polite')
  banner.textContent = prefersZh
    ? '发现新版本，点击刷新'
    : 'New version ready, tap to refresh'

  banner.addEventListener('click', () => {
    const waiting = registration.waiting
    if (!waiting) {
      window.location.reload()
      return
    }
    banner.disabled = true
    let refreshing = false
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return
      refreshing = true
      window.location.reload()
    })
    waiting.postMessage({ type: 'SKIP_WAITING' })
  })

  document.body.appendChild(banner)
  updateBanner = banner
}

/**
 * PWA-only registration. Electron serves the renderer from file://, where
 * service workers are unsupported — the protocol guard keeps that path untouched.
 */
function registerServiceWorker(): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return

  const { protocol } = window.location
  if (protocol !== 'http:' && protocol !== 'https:') return
  if (!('serviceWorker' in navigator)) return

  const register = (): void => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((registration) => {
        if (registration.waiting && navigator.serviceWorker.controller) {
          showServiceWorkerUpdate(registration)
        }
        registration.addEventListener('updatefound', () => {
          const installing = registration.installing
          if (!installing) return
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              showServiceWorkerUpdate(registration)
            }
          })
        })
      })
      .catch(() => {
        // Progressive enhancement only: private mode or unsupported browsers keep working without it.
      })
  }

  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })
}

registerServiceWorker()
