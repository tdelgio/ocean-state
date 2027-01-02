const CACHE_VERSION = "ocean-state-v2";
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const PAGE_CACHE = `${CACHE_VERSION}-pages`;
const PAGE_MAX_AGE_MS = 6 * 60 * 60 * 1000;

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== STATIC_CACHE && key !== PAGE_CACHE).map((key) => caches.delete(key))),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname === "/sw.js") return;

  if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(event, request));
  }
});

self.addEventListener("push", (event) => {
  const fallback = {
    title: "Ocean State",
    body: "",
    url: "/home?shore=north",
  };
  let payload = fallback;
  try {
    if (event.data) {
      payload = { ...fallback, ...event.data.json() };
    }
  } catch {
    payload = fallback;
  }

  event.waitUntil(
    self.registration.showNotification(payload.title || fallback.title, {
      body: payload.body || "",
      data: {
        url: payload.url || fallback.url,
        slots: payload.slots || null,
        shores: payload.shores || null,
      },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = event.notification.data?.url || "/home?shore=north";
  const url = new URL(target, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
      return undefined;
    }),
  );
});

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname === "/icon" ||
    url.pathname === "/apple-icon" ||
    url.pathname === "/manifest.webmanifest" ||
    url.pathname.startsWith("/fonts/")
  );
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

async function networkFirstPage(event, request) {
  const cache = await caches.open(PAGE_CACHE);
  const cached = await readFreshPage(cache, request);
  const network = fetch(request)
    .then(async (response) => {
      if (response.ok) {
        const copy = response.clone();
        const headers = new Headers(copy.headers);
        headers.set("x-ocean-state-cached-at", String(Date.now()));
        const body = await copy.blob();
        await cache.put(request, new Response(body, { status: copy.status, statusText: copy.statusText, headers }));
        if (cached) notifyClients();
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    event.waitUntil(network);
    return cached;
  }

  const response = await network;
  if (response) return response;
  return new Response("Ocean State is offline and no saved page is available.", {
    status: 503,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

async function readFreshPage(cache, request) {
  const cached = await cache.match(request);
  if (!cached) return null;
  const cachedAt = Number(cached.headers.get("x-ocean-state-cached-at"));
  if (!Number.isFinite(cachedAt) || Date.now() - cachedAt > PAGE_MAX_AGE_MS) {
    await cache.delete(request);
    return null;
  }
  return cached;
}

function notifyClients() {
  self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
    for (const client of windowClients) {
      client.postMessage({ type: "ocean-state-page-updated" });
    }
  });
}
