/* Guarda el programa en el equipo: abre rápido y, sin internet, se puede mirar lo último que bajó.
   Al actualizar el programa, cambiar VERSION (así todos los equipos toman los archivos nuevos). */
const PREFIJO = 'la51-mayorista-';   /* distinto en cada app: en rofac.github.io conviven varias */
const VERSION = PREFIJO + '1.1.0';
const VIEJAS = ['ropa-nube-1.0.0'];   /* nombres de antes de usar PREFIJO */
const ARCHIVOS = [
  'catalogo.html',
  'iconos/icono-180.png',
  'iconos/icono-192.png',
  'iconos/icono-512.png',
  'iconos/logo.png',
  'iconos/logo_bordo.png',
  'index.html',
  'lib/sql-wasm.js',
  'lib/sql-wasm.wasm',
  'manifest.json',
  'nube/recordatorio.js',
  'nube/barras.js',
  'nube/config.js',
  'nube/ed25519.js',
  'nube/entrar.js',
  'nube/marca.js',
  'nube/motor.js',
  'nube/plantillas.js',
  'nube/servidor.js',
  'static/app.js',
  'static/caja.js',
  'static/datos.js',
  'static/estilo.css',
  'static/gestion.js',
  'static/factura.js',
  'static/legal.js',
  'static/pedidos.js',
  'static/productos.js',
  'static/tema.css',
  'static/tienda.ico',
];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && (k.startsWith(PREFIJO) || VIEJAS.includes(k)))  /* sólo borra lo suyo: no toca las otras apps */.map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) {
    // config.js y el catálogo online siempre se buscan nuevos si hay internet
    if (u.pathname.endsWith('/config.js') || u.pathname.endsWith('/catalogo.html')) { e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(VERSION).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }))); return; }
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
  } else if (u.hostname === 'www.gstatic.com' && u.pathname.includes('/firebasejs/')) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(x => { const c = x.clone(); caches.open(VERSION).then(k => k.put(e.request, c)); return x; })));
  }
});
