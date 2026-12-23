// ExamJK Advanced Progressive Web App & Offline Sync Service Worker
// Automatically caches core assets, API data, PDF viewer, dictionary, and media for seamless offline usage

const STATIC_CACHE = 'examjk-static-v212';
const DATA_CACHE = 'examjk-data-v212';
const MEDIA_CACHE = 'examjk-media-permanent-v1';

const STATIC_ASSETS = [
  '/',
  '/about',
  '/student',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable.png',
  '/apple-touch-icon.png',
  '/examjk-logo.png',
  '/favicon.ico',
  '/pdfviewer.html',
  '/pdf.min.js',
  '/pdf.worker.min.js'
];

function fetchWithTimeout(request, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('SW fetch timeout'));
      }
    }, timeoutMs);
    fetch(request)
      .then((res) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(res);
        }
      })
      .catch((err) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(err);
        }
      });
  });
}

// Pre-cache static essentials on install
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      return Promise.allSettled(
        STATIC_ASSETS.map((asset) =>
          cache.add(asset).catch((err) => {
            console.warn(`PWA: Pre-cache asset failed [${asset}]:`, err);
          })
        )
      );
    })
  );
  self.skipWaiting();
});

// Direct message handler for forced updates & cache purges
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'PURGE_ALL_CACHES') {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .then(() => self.skipWaiting())
    );
  }
});

// Clean up previous cache generations on activate & broadcast update to tabs
// Note: Never purge permanent media/PDF caches so opened PDFs and audios stay offline forever
self.addEventListener('activate', (event) => {
  const currentCaches = [STATIC_CACHE, DATA_CACHE, MEDIA_CACHE];
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (!currentCaches.includes(key) && !key.startsWith('examjk-media-') && !key.startsWith('sigma_pdf_cache')) {
            console.log(`[ExamJK SW] Purging obsolete cache: ${key}`);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim()).then(() => {
      // Notify all open client tabs that fresh assets are active
      return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
        clients.forEach((client) => {
          client.postMessage({ type: 'SW_UPDATED', version: STATIC_CACHE });
        });
      });
    })
  );
});

function isAudioOrMediaPath(pathname) {
  return (
    pathname.includes('/api/r2/') ||
    pathname.startsWith('/api/tts') ||
    pathname.startsWith('/api/audio/') ||
    pathname.startsWith('/audio/') ||
    pathname.startsWith('/cmaps/') ||
    pathname.startsWith('/standard_fonts/') ||
    pathname.startsWith('/uploads/') ||
    /\.(pdf|mp3|wav|m4a|aac|ogg|opus|webm|flac)$/i.test(pathname)
  );
}

async function createRangeResponse(cachedResponse, rangeHeader) {
  const buf = await cachedResponse.arrayBuffer();
  const total = buf.byteLength;
  const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader || '');
  if (!match) {
    return new Response(buf, {
      status: 200,
      headers: cachedResponse.headers
    });
  }
  const start = Math.min(Number(match[1]) || 0, Math.max(0, total - 1));
  const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
  const sliced = buf.slice(start, end + 1);
  const headers = new Headers(cachedResponse.headers);
  headers.set('Content-Range', `bytes ${start}-${end}/${total}`);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Content-Length', String(sliced.byteLength));
  return new Response(sliced, {
    status: 206,
    statusText: 'Partial Content',
    headers
  });
}

// Intelligent request interceptor with specialized offline strategies
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // 1. Only handle GET requests
  if (request.method !== 'GET') {
    return;
  }

  // 2. Bypass live security auth/session checks so security tokens remain un-stale
  if (url.pathname.startsWith('/api/auth/')) {
    return;
  }

  // 3. Navigation requests (Page reloads, visiting /student, etc.)
  if (request.mode === 'navigate') {
    event.respondWith(
      fetchWithTimeout(request, 6000)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone));
          }
          return networkResponse;
        })
        .catch(() => {
          // When offline or stalled on Smartboard: serve cached destination page or student hub, or retry live fetch
          return caches.match(request)
            .then((cachedPage) => cachedPage || caches.match(request, { ignoreSearch: true }))
            .then((cachedPage) => cachedPage || caches.match('/student') || caches.match('/'))
            .then((cachedPage) => cachedPage || fetch(request));
        })
    );
    return;
  }

  // Never intercept /api/pdf/ streams in SW (pdfviewer.html caches PDFs directly in IndexedDB/CacheStorage)
  if (url.pathname.startsWith('/api/pdf/')) {
    return;
  }

  // 3.5. HTML5 <audio> Range requests: serve 206 from permanent MEDIA_CACHE when available,
  // otherwise fetch & silently cache the full audio in background for permanent offline playback
  if (request.headers.has('range')) {
    if (!isAudioOrMediaPath(url.pathname)) {
      return;
    }
    const rangeHeader = request.headers.get('range');
    const cacheKey = new Request(url.href, { method: 'GET' });
    event.respondWith(
      caches.open(MEDIA_CACHE).then(async (cache) => {
        const cached = await cache.match(cacheKey);
        if (cached) {
          return createRangeResponse(cached, rangeHeader);
        }
        event.waitUntil(
          fetch(cacheKey).then((fullRes) => {
            if (fullRes && fullRes.status === 200) {
              return cache.put(cacheKey, fullRes.clone());
            }
          }).catch(() => {})
        );
        return fetch(request);
      })
    );
    return;
  }

  // 4. Heavy Media & PDFs (Chapter PDFs, Book Audio, R2 files, Uploads, TTS)
  // Strategy: Cache-First with permanent silent offline retention
  if (isAudioOrMediaPath(url.pathname)) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then((cache) => {
        return cache.match(request).then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          return fetch(request)
            .then((networkResponse) => {
              if (networkResponse && networkResponse.status === 200) {
                cache.put(request, networkResponse.clone());
              }
              return networkResponse;
            })
            .catch(() => cachedResponse);
        });
      })
    );
    return;
  }

  // 5. Read-only Data APIs (Books library, Japanese manifests, Dictionary searches, Questions)
  // Strategy: Network-First with automated background caching and seamless offline fallback
  if (
    url.pathname.startsWith('/api/books') ||
    url.pathname.startsWith('/api/dictionary') ||
    url.pathname.startsWith('/api/eps-book') ||
    url.pathname.startsWith('/api/student/exams')
  ) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(DATA_CACHE).then((cache) => cache.put(request, clone));
          }
          return networkResponse;
        })
        .catch(() => {
          // Serve saved data response when offline
          return caches.match(request);
        })
    );
    return;
  }

  // 6. Next.js Static Chunks & Immutable Build Assets (/_next/static/...)
  // Network-First when online to ensure newly deployed bundles take effect immediately,
  // falling back to cache when offline
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      fetchWithTimeout(request, 5000)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone));
          }
          return networkResponse;
        })
        .catch(() => caches.match(request).then((c) => c || fetch(request)))
    );
    return;
  }

  // 7. PDF Viewer HTML: Network-First when online, ignoreSearch cache fallback when offline
  if (url.pathname === '/pdfviewer.html') {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put('/pdfviewer.html', clone));
          }
          return networkResponse;
        })
        .catch(() => caches.match('/pdfviewer.html', { ignoreSearch: true }))
    );
    return;
  }

  // 8. General Static Assets (Styles, Scripts, Fonts, Icons)
  // Strategy: Stale-While-Revalidate
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const fetchPromise = fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone));
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});
