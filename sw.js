/* Guarda o app no aparelho para abrir sem internet. Mude VERSAO a cada atualização. */
const VERSAO = 'instaboom-1.5';
/* a transcrição é pesada (95 MB): fica num guardado próprio, que sobrevive às atualizações. Mude o nome só se trocar o modelo. */
const OUVIR = 'ouvir-1';
const ARQS = ['./', 'estilo.css', 'app.js', 'legendas.js', 'motor.js', 'trabalhador.js', 'ouvinte.js', 'app.webmanifest', 'lib/mediabunny.js', 'lib/face-api.js', 'lib/aac.js', 'modelo/manifesto.json', 'modelo/pesos.txt', 'fontes/cardo.woff2', 'fontes/cardo_bold.woff2', 'fontes/montserrat.woff2', 'img/selo.png', 'img/ethos.png', 'img/grega.svg', 'img/icone-180.png', 'img/icone-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== VERSAO && x !== OUVIR).map(x => caches.delete(x)))).then(() => self.clients.claim())));
async function doOuvir(req) {
  const c = await caches.open(OUVIR), g = await c.match(req.url); if (g) return g;
  const r = await fetch(req.url); if (r.ok) c.put(req.url, r.clone()).catch(() => { }); return r;
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(u.pathname.includes('/ouvir/') ? doOuvir(e.request) : caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
