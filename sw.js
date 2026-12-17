// Service Worker: permite usar el generador sin conexión después de la primera visita.
const CACHE_PDC = 'pdc-v10';
const ARCHIVOS_BASE = [
    './',
    './index.html',
    './css/styles.css',
    './js/data.js',
    './js/auth.js',
    './js/admin.js',
    './js/classifier.js',
    './js/storage.js',
    './js/export.js',
    './js/importer.js',
    './js/ia.js',
    './js/app.js',
    './manifest.webmanifest',
    './plantilla-temas.csv',
    './frontend/public/icons/icono.jpeg',
    './frontend/public/icons/icono-192.png',
    './frontend/public/icons/icono-512.png',
    './vendor/pdf/pdf.min.js',
    './vendor/pdf/pdf.worker.min.js'
];

self.addEventListener('install', (evento) => {
    evento.waitUntil(
        caches.open(CACHE_PDC)
            .then(cache => cache.addAll(ARCHIVOS_BASE))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (evento) => {
    evento.waitUntil(
        caches.keys()
            .then(claves => Promise.all(
                claves.filter(clave => clave !== CACHE_PDC).map(clave => caches.delete(clave))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (evento) => {
    const peticion = evento.request;
    if (peticion.method !== 'GET') return;

    const url = new URL(peticion.url);
    if (url.origin !== self.location.origin) return;

    evento.respondWith(
        caches.match(peticion).then(respuestaCache => {
            if (respuestaCache) return respuestaCache;

            return fetch(peticion).then(respuesta => {
                if (respuesta && respuesta.status === 200) {
                    const copia = respuesta.clone();
                    caches.open(CACHE_PDC).then(cache => cache.put(peticion, copia));
                }
                return respuesta;
            }).catch(() => {
                if (peticion.mode === 'navigate') return caches.match('./index.html');
                return new Response('Recurso no disponible sin conexión.', {
                    status: 503,
                    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
                });
            });
        })
    );
});
