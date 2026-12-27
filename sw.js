// Guarda la app en el teléfono para que abra rápido y funcione sin internet
const V = 'salon-nueve-9411fb60cc', BASE = ["./", "app.js", "baccarat-motor.js", "dibujo.js", "escena.js", "iconos/180.png", "iconos/192.png", "iconos/512-m.png", "iconos/512.png", "img/av-alfil.webp", "img/av-dama.webp", "img/av-peon.webp", "img/av-rey.webp", "img/av-torre.webp", "img/hall.webp", "img/icono.webp", "img/marca.webp", "img/marco-jaguar.webp", "img/marco-siete.webp", "img/mesa-baccarat.webp", "img/mesa-blackjack.webp", "img/mesa-dados.webp", "img/mesa-poker.webp", "img/mesa-ruleta.webp", "img/port-baccarat.webp", "img/port-blackjack.webp", "img/port-dados.webp", "img/port-maquinas.webp", "img/port-poker.webp", "img/port-ruleta.webp", "img/rotor.webp", "img/sim-7.webp", "img/sim-B.webp", "img/sim-C.webp", "img/sim-D.webp", "img/sim-H.webp", "img/sim-L.webp", "img/sim-M.webp", "img/sim-S.webp", "img/sim-U.webp", "img/sim-W.webp", "j-cartas.js", "j-otros.js", "manifest.webmanifest", "motor.js", "sonido.js", "three.min.js", "tiros.json", "voces.js"];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(BASE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url), fuente = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (u.origin !== location.origin && !fuente) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(x => { if (x.ok || x.type === 'opaque') { const c = x.clone(); caches.open(V).then(h => h.put(e.request, c)); } return x; })));
});
