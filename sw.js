const CACHE_NAME = 'titan-forge-v6';

const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './db-store.js',
  './database.js',
  './voice-engine.js',
  './app.js',
  './assets/exercises/flexiones-inclinadas.jpg',
  './assets/exercises/flexiones-suelo.jpg',
  './assets/exercises/sentadilla-aire.jpg',
  './assets/exercises/zancadas-aire.jpg',
  './assets/exercises/marcha-rodillas.jpg',
  './assets/exercises/jumping-jacks.jpg',
  './assets/exercises/escaladores-suelo.jpg',
  './assets/exercises/cuerda-saltar.jpg'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(function (cache) {
        return cache.addAll(APP_SHELL);
      })
      .then(function () {
        return self.skipWaiting();
      })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (keys) {
        return Promise.all(
          keys.map(function (key) {
            if (key !== CACHE_NAME) {
              return caches.delete(key);
            }
            return Promise.resolve();
          })
        );
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

async function buildRangeResponse(request, fullResponse) {
  const rangeHeader = request.headers.get('range');
  if (!rangeHeader || !fullResponse) {
    return fullResponse;
  }
  const arrayBuffer = await fullResponse.arrayBuffer();
  const total = arrayBuffer.byteLength;
  const match = /bytes=(\d+)-(\d+)?/.exec(rangeHeader);
  if (!match) {
    return fullResponse;
  }
  const start = parseInt(match[1], 10);
  const end = match[2] ? Math.min(total - 1, parseInt(match[2], 10)) : total - 1;
  if (isNaN(start) || start >= total || end < start) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': 'bytes */' + total }
    });
  }
  const sliced = arrayBuffer.slice(start, end + 1);
  return new Response(sliced, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': fullResponse.headers.get('Content-Type') || 'video/mp4',
      'Content-Length': String(sliced.byteLength),
      'Accept-Ranges': 'bytes',
      'Content-Range': 'bytes ' + start + '-' + end + '/' + total
    }
  });
}

self.addEventListener('fetch', function (event) {
  const request = event.request;
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  if (request.headers.has('range')) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async function (cache) {
        const cachedFull = await cache.match(url.pathname, { ignoreSearch: true }) ||
          await cache.match(request.url, { ignoreSearch: true });
        if (cachedFull) {
          return buildRangeResponse(request, cachedFull);
        }
        try {
          const liveRangeResp = await fetch(request);
          fetch(request.url)
            .then(function (fullNetResp) {
              if (fullNetResp && fullNetResp.status === 200) {
                cache.put(request.url, fullNetResp);
              }
            })
            .catch(function () {});
          return liveRangeResp;
        } catch (_) {
          return new Response('', { status: 503 });
        }
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(function (cached) {
      if (cached) {
        return cached;
      }

      return fetch(request)
        .then(function (networkResponse) {
          if (
            networkResponse &&
            networkResponse.status === 200 &&
            (networkResponse.type === 'basic' || url.pathname.indexOf('/assets/exercises/') !== -1)
          ) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then(function (cache) {
              cache.put(request, copy);
            });
          }
          return networkResponse;
        })
        .catch(function () {
          if (request.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return cached || new Response('', { status: 503 });
        });
    })
  );
});
