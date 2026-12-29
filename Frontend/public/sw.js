
const CACHE_PREFIX = 'sew-shell-'
const CACHE_NAME = `${CACHE_PREFIX}v4`

const SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
]

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(SHELL))
  )
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys =>
        Promise.all(
          keys
            .filter(
              key =>
                key.startsWith(CACHE_PREFIX) &&
                key !== CACHE_NAME
            )
            .map(key => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

self.addEventListener('fetch', event => {
  const request = event.request

  if (
    request.method !== 'GET' ||
    new URL(request.url).origin !== self.location.origin
  ) {
    return
  }

  // Navigation: network first, cached app shell as fallback.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone()

            event.waitUntil(
              caches.open(CACHE_NAME)
                .then(cache => cache.put('/index.html', copy))
            )
          }

          return response
        })
        .catch(async () => {
          const cached =
            await caches.match(request) ||
            await caches.match('/index.html') ||
            await caches.match('/')

          if (cached) return cached

          return new Response(
            '<h1>You are offline</h1><p>Please reconnect to access this page.</p>',
            {
              status: 503,
              headers: {
                'Content-Type': 'text/html; charset=utf-8'
              }
            }
          )
        })
    )

    return
  }

  // Assets: cache first, then network.
  event.respondWith(
    caches.match(request).then(async cached => {
      if (cached) return cached

      try {
        const response = await fetch(request)

        if (
          response.ok &&
          new URL(request.url).pathname.startsWith('/assets/')
        ) {
          const copy = response.clone()

          event.waitUntil(
            caches.open(CACHE_NAME)
              .then(cache => cache.put(request, copy))
          )
        }

        return response
      } catch {
        return new Response('Resource unavailable offline.', {
          status: 503,
          headers: {
            'Content-Type': 'text/plain'
          }
        })
      }
    })
  )
})
