/*
 * Tutoring Buddy — lightweight offline shell for the iPhone PWA.
 * Registered only from http(s) origins (see src/renderer/main.tsx); Electron's
 * file:// renderer never reaches this file.
 */

const CACHE_NAME = 'tutoring-buddy-shell-v1'
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      // allSettled: one missing optional asset must not abort the whole install.
      Promise.allSettled(PRECACHE_URLS.map((url) => cache.add(url)))
    )
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      await self.clients.claim()
    })()
  )
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    void self.skipWaiting()
  }
})

function isNavigationRequest(request) {
  if (request.mode === 'navigate') return true
  const accept = request.headers.get('accept') || ''
  return request.method === 'GET' && accept.includes('text/html')
}

function offlineResponse() {
  return new Response('', { status: 504, statusText: 'Offline' })
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // HTML: network-first so a deployed update is picked up, cache as the offline fallback.
  if (isNavigationRequest(request)) {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request)
          if (fresh && fresh.ok) {
            const cache = await caches.open(CACHE_NAME)
            void cache.put(request, fresh.clone())
          }
          return fresh
        } catch {
          return (
            (await caches.match(request)) ||
            (await caches.match('./index.html')) ||
            (await caches.match('./')) ||
            offlineResponse()
          )
        }
      })()
    )
    return
  }

  // Static assets: cache-first, then network with runtime caching.
  event.respondWith(
    (async () => {
      const cached = await caches.match(request)
      if (cached) return cached
      try {
        const fresh = await fetch(request)
        if (fresh && fresh.ok && fresh.type === 'basic') {
          const cache = await caches.open(CACHE_NAME)
          void cache.put(request, fresh.clone())
        }
        return fresh
      } catch {
        return offlineResponse()
      }
    })()
  )
})
