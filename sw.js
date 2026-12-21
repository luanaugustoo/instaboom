/* Guarda o app no aparelho para abrir sem internet. Mude VERSAO a cada atualização. */
const VERSAO = 'instaboom-1.3';
const ARQS = ['./', 'estilo.css', 'app.js', 'motor.js', 'trabalhador.js', 'app.webmanifest', 'lib/mediabunny.js', 'lib/face-api.js', 'lib/aac.js', 'modelo/manifesto.json', 'modelo/pesos.txt', 'fontes/cardo.woff2', 'fontes/cardo_bold.woff2', 'fontes/montserrat.woff2', 'img/selo.png', 'img/ethos.png', 'img/grega.svg', 'img/icone-180.png', 'img/icone-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== VERSAO).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); });
