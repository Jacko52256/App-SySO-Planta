importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyDpWyi18A5KJdJLS9RGEK0fVmkm4DcoKqU",
  authDomain: "syso-industrial.firebaseapp.com",
  databaseURL: "https://syso-industrial-default-rtdb.firebaseio.com",
  projectId: "syso-industrial",
  storageBucket: "syso-industrial.firebasestorage.app",
  messagingSenderId: "89972723899",
  appId: "1:89972723899:web:731db5a9c03a3ff3e5599e"
});

const messaging = firebase.messaging();
const APP_URL = "https://jacko52256.github.io/App-SySO-Planta/";
const CACHE_NAME = "syso-app-shell-v671";
const PRECACHE_URLS = [
  "./",
  "./manifest.json",
  "https://cdnjs.cloudflare.com/ajax/libs/lz-string/1.5.0/lz-string.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/qrious/4.0.2/qrious.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/html5-qrcode/2.3.8/html5-qrcode.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        PRECACHE_URLS.map((u) => {
          const absUrl = new URL(u, self.registration.scope).href;
          return fetch(absUrl, { cache: "no-cache" }).then((res) => {
            if (res && (res.ok || res.type === "opaque")) return cache.put(absUrl, res);
          });
        })
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function limpiarVersionesViejasModulo(cache, reqUrlObj) {
  try {
    const keys = await cache.keys();
    for (const k of keys) {
      const u = new URL(k.url);
      if (u.origin === reqUrlObj.origin && u.pathname === reqUrlObj.pathname && k.url !== reqUrlObj.href) {
        await cache.delete(k);
      }
    }
  } catch (e) {}
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Nunca cachear datos en vivo de Firebase, Cloudflare ni version.json
  if (
    url.hostname.includes("firebaseio.com") ||
    url.hostname.includes("workers.dev") ||
    url.hostname.includes("googleapis.com") ||
    url.pathname.endsWith("/version.json") ||
    url.pathname.endsWith("firebase-messaging-sw.js")
  ) {
    return;
  }

  // Librerías estáticas versionadas en cdnjs: caché local primero
  if (url.hostname === "cdnjs.cloudflare.com") {
    event.respondWith(
      caches.match(req.url).then((cached) => {
        if (cached) return cached;
        return fetch(req.url).then((res) => {
          if (res && (res.ok || res.type === "opaque")) {
            const copia = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req.url, copia));
          }
          return res;
        });
      })
    );
    return;
  }

  // Archivos de la app en GitHub Pages
  if (url.origin === self.location.origin) {
    const esNavegacion = req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith("/index.html");
    const esModuloVersionado = url.pathname.endsWith(".js") && url.searchParams.has("v");

    // Módulos .js con ?v=BUILD: si cambia el build, baja fresco al instante y borra copias viejas
    if (esModuloVersionado) {
      event.respondWith(
        caches.open(CACHE_NAME).then((cache) =>
          cache.match(req.url).then((cached) => {
            if (cached) return cached;
            return fetch(req.url, { cache: "no-store" }).then((res) => {
              if (res && res.ok) {
                cache.put(req.url, res.clone());
                limpiarVersionesViejasModulo(cache, url);
              }
              return res;
            });
          })
        )
      );
      return;
    }

    const claveCache = esNavegacion ? new URL("./", self.registration.scope).href : req.url;
    const fuerzaRed = esNavegacion && url.searchParams.has("v");

    if (fuerzaRed) {
      event.respondWith(
        fetch(req.url, { cache: "no-store" })
          .then((res) => {
            if (res && res.ok) {
              const copia = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(claveCache, copia));
            }
            return res;
          })
          .catch(() => caches.match(claveCache))
      );
      return;
    }

    // Apertura normal: responde rápido desde caché y actualiza en segundo plano
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(claveCache).then((cached) => {
          const redPromise = fetch(req.url, { cache: "no-cache" })
            .then((res) => {
              if (res && res.ok) cache.put(claveCache, res.clone());
              return res;
            })
            .catch(() => cached);
          return cached || redPromise;
        })
      )
    );
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || APP_URL;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (client.url.startsWith(APP_URL) && "focus" in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })
  );
});

messaging.onBackgroundMessage((payload) => {
  if (payload && payload.notification) return;
  const d = (payload && payload.data) || {};
  const titulo = d.titulo || `🚨 ALERTA S.O.S.: ${(d.tipo || "EMERGENCIA").toUpperCase()}`;
  const cuerpo = d.cuerpo || `Sector: ${d.seccion || "Planta"} | Reporta: ${d.reporta || "Operario"}`;
  self.registration.showNotification(titulo, {
    body: cuerpo,
    tag: "sos_syso_alert",
    renotify: true,
    requireInteraction: true,
    vibrate: [500, 150, 500, 150, 500],
    data: { url: d.url || APP_URL }
  });
});
