/* Motor: lê os vídeos, acha o rosto, compõe quadro a quadro e grava o MP4 no próprio aparelho. */
const M = self.Mediabunny;
const FPS = 30, TAXA = 48000, W = 1080, H = 1920;
const lim = (n, a, b) => Math.max(a, Math.min(b, n));
const novoCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

/* ---------- posições na tela (base 1080 x 1920) ---------- */
const FAIXA_H = 180;
function areas(layout, aj) {
  const h = Math.round(H * aj.altura / 100);
  const p = aj.pos[layout] || {};
  let a;
  if (layout === 1) a = { fala: [0, H - h, W, h], sat: [0, 0, W, H - h], faixa: [0, H - h - FAIXA_H, W, FAIXA_H] };
  else if (layout === 2) a = { fala: [0, 420, 540, 1080], sat: [540, 420, 540, 1080], faixa: [0, 120, W, 240], faixa2: [0, 1560, W, 240] };
  else a = { fala: [0, 0, W, h], sat: [0, h, W, H - h], faixa: [0, h, W, FAIXA_H] };
  if (p.faixa != null) a.faixa[1] = lim(p.faixa, 0, H - a.faixa[3]);
  const lh = 170, [fx, fy, fw, fh] = a.fala;
  a.leg = [fx, p.leg != null ? lim(p.leg, 0, H - lh) : lim(fy + fh * .8 - lh / 2, fy, fy + fh - lh - 14), fw, lh];
  // sem posição escolhida, a legenda desvia da faixa
  const b = a.faixa;
  if (p.leg == null && a.leg[1] < b[1] + b[3] && a.leg[1] + lh > b[1]) { const acima = b[1] - lh - 10; a.leg[1] = acima >= fy + fh * .55 ? acima : lim(b[1] + b[3] + 10, 0, H - lh); }
  return a;
}

/* ---------- enquadramento da fala pelo rosto ---------- */
function cortar(vw, vh, aw, ah, r) {
  const base = Math.max(aw / vw, ah / vh);
  let s = base, cx = vw * .5, cy = vh * .4, topo = null;
  if (r) {
    const fw = r.w * vw, fh = r.h * vh;
    if (fh * 1.3 * base > ah || fw * base > aw) return { close: true };
    s = base * lim(.4 * ah / (fh * base), 1, 1.45);
    s = Math.max(base, Math.min(s, ah / (fh * 1.65), .85 * aw / fw));
    cx = r.x * vw + fw / 2; cy = r.y * vh + fh / 2; topo = r.y * vh - fh * .5;
  }
  const sw = aw / s, sh = ah / s;
  let y = cy - sh * .42; if (topo !== null) y = Math.min(y, topo);
  return { x: lim(cx - sw / 2, 0, vw - sw), y: lim(y, 0, vh - sh), w: sw, h: sh };
}
function rostoNoTempo(t, seg) {
  if (!t || !t.length) return null;
  const i = t.findIndex(r => r.t >= seg);
  if (i < 0) return t[t.length - 1];
  if (!i) return t[0];
  const a = t[i - 1], b = t[i], q = lim((seg - a.t) / (b.t - a.t), 0, 1), m = k => a[k] + (b[k] - a[k]) * q;
  return { x: m('x'), y: m('y'), w: m('w'), h: m('h') };
}
let borrao = null;
/* q pode ser um canvas ou um quadro vindo direto do decodificador */
const pintar = (g, q, ...r) => q.draw ? q.draw(g, ...r) : g.drawImage(q, ...r);
function desenharFala(g, q, area, rosto) {
  const [x, y, w, h] = area, vw = q.width, vh = q.height, c = cortar(vw, vh, w, h, rosto);
  if (!c.close) { pintar(g, q, c.x, c.y, c.w, c.h, x, y, w, h); return; }
  // rosto maior que a área: vídeo inteiro no meio, com fundo desfocado
  borrao = borrao || (self.document ? novoCanvas(24, 24) : new OffscreenCanvas(24, 24));
  pintar(borrao.getContext('2d'), q, 0, 0, vw, vh, 0, 0, 24, 24);
  g.drawImage(borrao, 2, 2, 20, 20, x, y, w, h);
  g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x, y, w, h);
  const s = Math.min(w / vw, h / vh);
  pintar(g, q, 0, 0, vw, vh, x + (w - vw * s) / 2, y + (h - vh * s) / 2, vw * s, vh * s);
}
function desenharSat(g, q, area, mov) {
  const [x, y, w, h] = area, vw = q.width, vh = q.height, s = Math.max(w / vw, h / vh), cw = w / s, ch = h / s;
  pintar(g, q, lim(mov.x * vw - cw / 2, 0, vw - cw), lim(mov.y * vh - ch / 2, 0, vh - ch), cw, ch, x, y, w, h);
}

/* ---------- faixa, legenda e marca ---------- */
const SERIFA = '700 #px Cardo,Georgia,serif', FORTE = '800 #px Montserrat,system-ui,sans-serif',
  CONDENSADA = '700 #px "Avenir Next Condensed","HelveticaNeue-CondensedBold","Roboto Condensed","Arial Narrow",sans-serif', PRETA = '900 #px Montserrat,system-ui,sans-serif';
function quebrar(g, texto, max) { return texto.split('|').flatMap(t => quebrarParte(g, t, max)); }
function quebrarParte(g, t, max) {
  const o = []; let l = '';
  for (const p of t.trim().split(/\s+/)) { const n = l ? l + ' ' + p : p; if (l && g.measureText(n).width > max) { o.push(l); l = p; } else l = n; }
  if (l) o.push(l); return o;
}
function ajustarTexto(g, t, fonte, tam, larg, alt) {
  for (; ; tam -= 3) {
    g.font = fonte.replace('#', tam); const l = quebrar(g, t, larg);
    if (tam <= 24 || (l.length * tam * 1.18 <= alt && l.every(x => g.measureText(x).width <= larg))) return { l, lh: tam * 1.18 };
  }
}
function escrever(g, a, x, meio) { a.l.forEach((s, i) => g.fillText(s, x, meio + (i - (a.l.length - 1) / 2) * a.lh)); }
function faixa(g, t, r, estilo) {
  if (!t) return;
  const [x, y, w, h] = r, cx = x + w / 2, meio = y + h / 2; let a;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (estilo === 0) {
    g.fillStyle = '#080705'; g.fillRect(x, y, w, h);
    g.fillStyle = '#D7A02C'; g.fillRect(x, y, w, 4); g.fillRect(x, y + h - 4, w, 4);
    g.fillStyle = '#8A5C0B'; g.fillRect(x, y + 10, w, 2); g.fillRect(x, y + h - 12, w, 2);
    a = ajustarTexto(g, t, SERIFA, 66, 940, h - 44);
    const gr = g.createLinearGradient(0, meio - 50, 0, meio + 50); gr.addColorStop(0, '#FFECA0'); gr.addColorStop(1, '#E8B63E');
    g.fillStyle = gr; escrever(g, a, cx, meio + 3);
  } else if (estilo === 1) {
    g.fillStyle = '#D5141F'; g.fillRect(x, y, w, h);
    a = ajustarTexto(g, t.toUpperCase(), CONDENSADA, 78, 960, h - 24); g.fillStyle = '#fff'; escrever(g, a, cx, meio);
  } else {
    g.fillStyle = '#000'; g.fillRect(x, y, w, h);
    a = ajustarTexto(g, t, FORTE, 60, 900, h - 48);
    const lw = Math.max(...a.l.map(s => g.measureText(s).width)) + 80, bh = a.l.length * a.lh + 24, bx = cx - lw / 2, by = meio - bh / 2;
    g.fillStyle = estilo === 2 ? '#fff' : '#D9D9DE'; g.beginPath();
    if (estilo === 3 && g.roundRect) g.roundRect(bx, by, lw, bh, bh / 2); else g.rect(bx, by, lw, bh);
    g.fill(); g.fillStyle = '#111'; escrever(g, a, cx, meio);
  }
}
function legendaFalada(g, t, r) {
  const [x, y, w, h] = r;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const a = ajustarTexto(g, t.toUpperCase(), PRETA, w < 700 ? 46 : 62, w - 60, h);
  g.lineWidth = 13; g.strokeStyle = '#000'; g.fillStyle = '#F8D965';
  a.l.forEach((s, i) => { const yy = y + h / 2 + (i - (a.l.length - 1) / 2) * a.lh; g.strokeText(s, x + w / 2, yy); g.fillText(s, x + w / 2, yy); });
}
function marca(g, a, logo) {
  if (!logo) return;
  const [x, y, w] = a.sat, lw = 200, lh = lw * logo.height / logo.width; let ly = y + 28;
  if (a.faixa[1] < ly + lh + 14 && a.faixa[1] + a.faixa[3] > ly - 14) ly = a.faixa[1] + a.faixa[3] + 28;
  const lx = x + w - lw - 28;
  g.fillStyle = 'rgba(0,0,0,.47)'; g.fillRect(lx - 12, ly - 10, lw + 24, lh + 20);
  g.globalAlpha = .92; g.drawImage(logo, lx, ly, lw, lh); g.globalAlpha = 1;
}
/* tudo o que não muda durante o vídeo, pronto numa camada só */
function camadaFixa(larg, cena, aj, logo) {
  const c = novoCanvas(larg, larg * 16 / 9), g = c.getContext('2d'), k = larg / W; g.setTransform(k, 0, 0, k, 0, 0);
  const a = areas(cena.layout, aj);
  faixa(g, cena.frase, a.faixa, cena.estilo);
  if (a.faixa2) faixa(g, cena.frase2, a.faixa2, cena.estilo);
  if (aj.marca) marca(g, a, logo);
  return c;
}
function compor(g, larg, cena, aj, q) {
  const k = larg / W, a = areas(cena.layout, aj);
  g.setTransform(k, 0, 0, k, 0, 0);
  if (cena.layout === 2) { g.fillStyle = '#000'; g.fillRect(0, 0, W, 420); g.fillRect(0, 1500, W, 420); }
  if (q.fala) desenharFala(g, q.fala, a.fala, q.rosto);
  if (q.sat) desenharSat(g, q.sat, a.sat, q.mov);
  if (q.camada) g.drawImage(q.camada, 0, 0, W, H);
  if (q.texto) legendaFalada(g, q.texto, a.leg);
}

/* ---------- abrir vídeos ---------- */
async function abrir(arq) {
  const input = new M.Input({ source: new M.BlobSource(arq), formats: M.ALL_FORMATS });
  try {
    const v = await input.getPrimaryVideoTrack();
    if (!v) throw new Error('Este arquivo não tem vídeo');
    if (!await v.canDecode()) throw new Error('Formato de vídeo não aceito neste iPhone');
    return { input, v, t0: await v.getFirstTimestamp() };
  } catch (e) { input.dispose(); throw e; }
}
const tamanho = (w, h, maior) => { const k = Math.min(1, maior / Math.max(w, h)); return { width: Math.max(2, Math.round(w * k / 2) * 2), height: Math.max(2, Math.round(h * k / 2) * 2), fit: 'fill' }; };
async function importar(arq) {
  const t = await abrir(arq);
  try {
    const w = await t.v.getDisplayWidth(), h = await t.v.getDisplayHeight(), dur = await t.v.computeDuration() - t.t0;
    if (!(dur > .3)) throw new Error('Vídeo curto demais');
    const q = await new M.CanvasSink(t.v, tamanho(w, h, 720)).getCanvas(t.t0 + Math.min(1, dur / 2));
    if (!q) throw new Error('Não consegui ler a imagem');
    return { id: [arq.name, arq.size, dur.toFixed(2)].join('/'), nome: arq.name, arq, w, h, dur, quadro: q.canvas, mov: { x: .5, y: .5 } };
  } finally { t.input.dispose(); }
}

/* ---------- análise (uma vez por vídeo) ---------- */
let detector = null;
function carregarDetector() {
  return detector = detector || (async () => {
    await script('lib/face-api.js');
    const m = await (await fetch('modelo/manifesto.json')).json(), b = atob((await (await fetch('modelo/pesos.txt')).text()).trim());
    faceapi.nets.tinyFaceDetector.loadFromWeightMap(faceapi.tf.io.decodeWeights(Uint8Array.from(b, c => c.charCodeAt(0)).buffer, m[0].weights));
    return true;
  })().catch(e => { console.warn('rosto', e); detector = null; return false; });
}
const carregados = {};
function script(src) {
  return carregados[src] = carregados[src] || new Promise((ok, erro) => {
    const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete carregados[src]; erro(new Error('Sem conexão para carregar ' + src)); }; document.head.append(s);
  });
}
async function acharRosto(c, ant) {
  const r = await faceapi.detectAllFaces(c, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: .4 }));
  let melhor = null, nota = -9;
  for (const { box: b } of r) {
    const f = { x: b.x / c.width, y: b.y / c.height, w: b.width / c.width, h: b.height / c.height }, cx = f.x + f.w / 2, cy = f.y + f.h / 2;
    let n = f.w * f.h - .1 * Math.abs(cx - .5);
    if (ant) n -= .25 * (Math.abs(cx - ant.x - ant.w / 2) + Math.abs(cy - ant.y - ant.h / 2));
    if (n > nota) { nota = n; melhor = f; }
  }
  return melhor;
}
async function rostoDaPrevia(f) {
  if (f.rostoPrevia !== undefined) return;
  f.rostoPrevia = null;
  if (await carregarDetector()) try { f.rostoPrevia = await acharRosto(f.quadro); } catch (e) { console.warn(e); }
}
const umaVez = (item, f) => item.analise = item.analise || f(item).catch(e => { item.analise = null; throw e; });
const analisarFala = f => umaVez(f, analisarFala_), analisarSat = s => umaVez(s, analisarSat_);
/* instantes que caem em quadros-chave: o aparelho decodifica um quadro só em vez do trecho inteiro */
async function quadrosChave(t, dur, n) {
  const sink = new M.EncodedPacketSink(t.v), r = [];
  for (let i = 0; i < n; i++) { const p = await sink.getKeyPacket(t.t0 + dur * (i + .5) / n, { metadataOnly: true }); if (p && p.timestamp !== r[r.length - 1]) r.push(p.timestamp); }
  return r;
}
async function analisarFala_(f) {
  if (!await carregarDetector()) { f.rostos = f.rostoPrevia ? [{ t: 0, ...f.rostoPrevia }] : []; return; }
  const t = await abrir(f.arq), l = [], n = lim(Math.round(f.dur), 4, 45);
  try {
    let tempos = await quadrosChave(t, f.dur, n);
    if (tempos.length < Math.min(n, f.dur / 5)) tempos = Array.from({ length: n }, (_, i) => t.t0 + f.dur * (i + .5) / n);
    let i = 0;
    for await (const q of new M.CanvasSink(t.v, { ...tamanho(f.w, f.h, 400), poolSize: 1 }).canvasesAtTimestamps(tempos)) {
      const r = q && await acharRosto(q.canvas, l[l.length - 1]);
      if (r) l.push({ t: tempos[i] - t.t0, ...r });
      i++; await new Promise(r => setTimeout(r));
    }
  } finally { t.input.dispose(); }
  const R = 2;
  f.rostos = l.map((r, i) => {
    const v = l.slice(Math.max(0, i - R), i + R + 1), m = k => v.reduce((s, x) => s + x[k], 0) / v.length;
    return { t: r.t, x: m('x'), y: m('y'), w: m('w'), h: m('h') };
  });
}
/* centro do movimento do satisfatório: é para lá que o corte aponta */
async function analisarSat_(s) {
  const t = await abrir(s.arq), tempos = [];
  let base = await quadrosChave(t, Math.min(s.dur, 20) * .9, 6); if (base.length < 3) base = [0, 1, 2, 3].map(i => t.t0 + Math.min(s.dur, 6) * (i + .3) / 4.5);
  for (const x of base) tempos.push(x, Math.min(t.t0 + s.dur - .05, x + .2));
  const c = novoCanvas(48, 48), g = c.getContext('2d', { willReadFrequently: true });
  let ant = null, i = 0, sx = 0, sy = 0, soma = 0;
  try {
    for await (const q of new M.CanvasSink(t.v, { ...tamanho(s.w, s.h, 320), poolSize: 1 }).canvasesAtTimestamps(tempos)) {
      if (q) {
        g.drawImage(q.canvas, 0, 0, 48, 48); const d = g.getImageData(0, 0, 48, 48).data;
        if (i % 2 && ant) for (let p = 0; p < 2304; p++) { const x = Math.abs(d[p * 4 + 1] - ant[p * 4 + 1]); if (x > 18) { sx += x * (p % 48 + .5) / 48; sy += x * ((p / 48 | 0) + .5) / 48; soma += x; } }
        ant = d;
      }
      i++;
    }
  } finally { t.input.dispose(); }
  if (soma) s.mov = { x: sx / soma, y: sy / soma };
}

/* ---------- som ---------- */
/* separa só a trilha de áudio antes de decodificar, para não carregar o vídeo inteiro na memória */
async function somDe(item, maxSeg) {
  if (item.som && item.som.ate >= Math.min(maxSeg, item.dur) - .01) return item.som;
  const input = new M.Input({ source: new M.BlobSource(item.arq), formats: M.ALL_FORMATS });
  let pcm = null, desloc = 0;
  try {
    const a = await input.getPrimaryAudioTrack();
    if (a) {
      const v = await input.getPrimaryVideoTrack(), t0 = v ? await v.getFirstTimestamp() : 0, a0 = await a.getFirstTimestamp();
      desloc = a0 - t0;
      let bytes;
      try {
        const codec = await a.getCodec(), pcmCru = codec.startsWith('pcm');
        const out = new M.Output({ format: pcmCru ? new M.MovOutputFormat({ fastStart: 'in-memory' }) : new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() });
        const src = new M.EncodedAudioPacketSource(codec); out.addAudioTrack(src); await out.start();
        const meta = { decoderConfig: await a.getDecoderConfig() }; let n = 0;
        for await (const p of new M.EncodedPacketSink(a).packets()) {
          if (p.timestamp - a0 > maxSeg + .5) break;
          await src.add(p.clone({ timestamp: Math.max(0, p.timestamp - a0) }), n++ ? undefined : meta);
        }
        src.close(); await out.finalize(); bytes = out.target.buffer;
        pcm = await decodificar(bytes);
      } catch (e) {
        console.warn('som direto', e);
        if (item.arq.size < 120e6) pcm = await decodificar(await item.arq.arrayBuffer());
        else throw e;
      }
    }
  } catch (e) { console.warn('som', e); item.semSom = true; }
  finally { input.dispose(); }
  return item.som = { pcm, desloc, ate: maxSeg };
}
async function decodificar(bytes) {
  const b = await new OfflineAudioContext(1, 1, TAXA).decodeAudioData(bytes), r = new Float32Array(b.getChannelData(0));
  if (b.numberOfChannels > 1) { const d = b.getChannelData(1); for (let i = 0; i < r.length; i++) r[i] = (r[i] + d[i]) / 2; }
  return r;
}
/* muda a velocidade sem mudar o tom da voz (janelas sobrepostas e alinhadas) */
function acelerar(x, v) {
  if (v === 1 || !x) return x;
  const N = 2048, P = 1024, busca = 512, y = new Float32Array(Math.ceil(x.length / v) + N), jan = new Float32Array(N);
  for (let i = 0; i < N; i++) jan[i] = .5 - .5 * Math.cos(2 * Math.PI * i / N);
  let ant = 0;
  for (let o = 0, k = 0; o + N < y.length; o += P, k++) {
    let p = Math.round(k * P * v); if (p + N + busca >= x.length) break;
    if (k) {
      const alvo = ant + P; let melhor = -Infinity, desl = 0;
      for (let d = -busca; d <= busca; d += 8) {
        if (p + d < 0) continue;
        let c = 0; for (let i = 0; i < P; i += 8) c += x[p + d + i] * x[alvo + i];
        if (c > melhor) { melhor = c; desl = d; }
      }
      p += desl;
    }
    for (let i = 0; i < N; i++) y[o + i] += x[p + i] * jan[i];
    ant = p;
  }
  return y;
}
async function misturar(fala, ordem, segs, aj) {
  const n = Math.ceil(segs * TAXA), out = new Float32Array(n), vel = aj.vel;
  const s = await somDe(fala, fala.dur), voz = acelerar(s.pcm, vel);
  if (voz) {
    let pico = 0; for (let i = 0; i < voz.length; i++) pico = Math.max(pico, Math.abs(voz[i]));
    const gan = pico ? Math.min(4, .92 / pico) : 1, d = Math.round(s.desloc / vel * TAXA);
    for (let i = Math.max(0, -d); i < voz.length && i + d < n; i++) out[i + d] = voz[i] * gan;
  }
  if (aj.volume > 0) for (let pos = 0, k = 0; pos < n; k++) {
    const it = ordem[k % ordem.length], len = Math.max(1, Math.floor(it.dur / vel * TAXA)), a = await somDe(it, segs * vel), som = acelerar(a.pcm, vel), vol = aj.volume / 100;
    if (som) for (let i = 0; i < len && pos + i < n && i < som.length; i++) out[pos + i] += som[i] * vol;
    pos += len;
  }
  for (let i = 0; i < n; i++) out[i] = lim(out[i], -1, 1);
  const b = new AudioBuffer({ length: n, sampleRate: TAXA, numberOfChannels: 1 }); b.copyToChannel(out, 0); return b;
}

/* som da fala em 16 kHz para a transcrição; não deixa o áudio inteiro na memória */
async function som16k(f, seg) {
  const tinha = f.som, s = await somDe(f, seg); if (!tinha) f.som = null;
  if (!s.pcm) return null;
  const r = new Float32Array(Math.floor(Math.min(s.pcm.length, seg * TAXA) / 3));
  for (let i = 0; i < r.length; i++) r[i] = (s.pcm[i * 3] + s.pcm[i * 3 + 1] + s.pcm[i * 3 + 2]) / 3;
  return r;
}

/* ---------- legenda da fala: texto transcrito, encaixado nos trechos com voz ---------- */
function partesComVoz(pcm) {
  if (!pcm) return null;
  const j = TAXA / 20, e = [];
  for (let i = 0; i < pcm.length; i += j) { let s = 0; const f = Math.min(pcm.length, i + j); for (let k = i; k < f; k++) s += pcm[k] * pcm[k]; e.push(Math.sqrt(s / (f - i))); }
  const corte = [...e].sort((a, b) => a - b)[Math.floor(e.length * .9)] * .15, r = [];
  e.forEach((v, i) => { if (v <= corte) return; const a = i / 20, u = r[r.length - 1]; if (u && a - u[1] < .3) u[1] = a + .05; else r.push([a, a + .05]); });
  return r.length ? r : null;
}
function trechosDaFala(texto, pcm, dur) {
  const grupos = []; let at = [];
  for (const w of (texto || '').trim().split(/\s+/).filter(Boolean)) { at.push(w); if (at.length >= 3 || /[.!?]$/.test(w)) { grupos.push(at.join(' ')); at = []; } }
  if (at.length) grupos.push(at.join(' ')); if (!grupos.length) return [];
  const partes = partesComVoz(pcm) || [[0, dur]], total = partes.reduce((s, [a, b]) => s + b - a, 0), letras = grupos.reduce((s, x) => s + x.length, 0);
  const real = x => { for (const [a, b] of partes) { if (x <= b - a) return a + x; x -= b - a; } return partes[partes.length - 1][1]; };
  let p = 0; return grupos.map(t => { const d = total * t.length / letras, r = { a: real(p + 1e-3), b: real(p + d), t }; p += d; return r; });
}

/* ---------- gerar um vídeo ---------- */
async function* satEmendado(ordem, n, vel) {
  let i = 0, inicio = 0;
  for (let k = 0; i < n; k++) {
    const it = ordem[k % ordem.length], t = await abrir(it.arq), tempos = [];
    while (i + tempos.length < n) { const x = (i + tempos.length) / FPS * vel - inicio; if (x >= it.dur && tempos.length) break; tempos.push(t.t0 + lim(x, 0, it.dur - .001)); if (x >= it.dur) break; }
    let u = null;
    try { for await (const q of new M.CanvasSink(t.v, { ...tamanho(it.w, it.h, 1280), poolSize: 2 }).canvasesAtTimestamps(tempos)) { u = q || u; yield { q: u && u.canvas, mov: it.mov }; i++; } }
    finally { t.input.dispose(); }
    inicio += it.dur;
  }
}
let codecs = {};
async function escolherCodecs(larg) { return codecs[larg] = codecs[larg] || await testarCodecs(larg); }
async function testarCodecs(larg) {
  const bitrate = larg > 720 ? 10e6 : 6e6;
  if (!self.VideoEncoder || !self.VideoDecoder) throw Object.assign(new Error('Atualize o iOS para a versão 16.4 ou mais nova'), { fatal: true });
  const v = await M.getFirstEncodableVideoCodec(['avc', 'vp9'], { width: larg, height: larg * 16 / 9, bitrate });
  if (!v) throw Object.assign(new Error('Este aparelho não grava vídeo pelo navegador'), { fatal: true });
  const op = { numberOfChannels: 1, sampleRate: TAXA, bitrate: 128000 };
  return { v, bitrate, wasmAac: !await M.canEncodeAudio('aac', op) };
}
/* cena: {fala, ordem:[satisfatório, reservas...], layout, estilo, frase, frase2} */
let oficina = null;
const fechar = () => { oficina?.terminate(); oficina = null; };
function pixelsDe(c) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height); c.width = c.height = 1; return { w: d.width, h: d.height, px: d.data.buffer }; }
async function gerarVideo(cena, aj, logo, { progresso, parar }) {
  const larg = aj.res, f = cena.fala, cod = await escolherCodecs(larg), ini = performance.now();
  await document.fonts.ready;
  progresso(0, 'Ajustando o enquadramento');
  await analisarFala(f).catch(e => { console.warn(e); f.rostos = f.rostos || []; });
  for (const s of cena.ordem) await analisarSat(s).catch(e => console.warn(e));
  if (parar()) return null;
  progresso(.02, 'Preparando o som');
  const n = Math.max(1, Math.floor(f.dur / aj.vel * FPS)), som = await misturar(f, cena.ordem, n / FPS, aj);
  const trechos = aj.legenda ? trechosDaFala(f.texto, f.som.pcm, f.dur) : [], preparo = (performance.now() - ini) / 1e3;
  if (parar()) return null;
  progresso(.03, 'Preparando o motor');
  let motivo = '';
  if (self.OffscreenCanvas && self.Worker) {
    try { await escolherMotor(f, cena.ordem[0], larg); if (parar()) return null; const r = await naPlaca(cena, aj, logo, { larg, cod, n, som, trechos, progresso, parar }); if (r) r.medida = { ...r.medida, preparo, metodo: metodo.m, testes: metodo.r }; return r; }
    catch (e) { fechar(); if (e.travou || document.hidden) throw e; console.warn('placa', e); motivo = e.message; }
  }
  const t0 = performance.now(), r = await naTela(cena, aj, logo, { larg, cod, n, som, trechos, progresso, parar });
  if (r) r.medida = { total: (performance.now() - t0) / 1e3, preparo, fps: n / (performance.now() - t0) * 1e3, reserva: motivo || 'sem OffscreenCanvas' };
  return r;
}
/* cada iPhone tem um caminho mais rápido: mede os dois com os vídeos da pessoa, uma vez só, e guarda o melhor */
let metodo = null, medindo = null;
const chaveMotor = larg => 'ib-motor-1.2-' + larg + '-' + (navigator.userAgent.match(/OS [\d_]+/) || [''])[0];
function escolherMotor(f, s, larg) {
  if (metodo?.larg === larg) return Promise.resolve();
  try { const g = localStorage.getItem(chaveMotor(larg)); if (g) { metodo = { larg, ...JSON.parse(g) }; return Promise.resolve(); } } catch (e) { }
  return medindo = medindo || (async () => {
    const cod = await escolherCodecs(larg), r = {}, n = Math.min(50, Math.floor(f.dur * FPS)), aj = { altura: 43, pos: [{}, {}, {}], vel: 1, marca: false };
    for (const m of ['2d', 'gl']) {
      try { r[m] = (await naPlaca({ fala: f, ordem: [s], layout: 0, estilo: 0, frase: 'Teste' }, aj, null, { larg, cod, n, som: { getChannelData: () => new Float32Array(TAXA) }, trechos: [], progresso() { }, parar: () => false, teste: m, limite: r['2d'] ? 1e3 * n / r['2d'] * 1.3 + 1500 : 0 })).medida.fps; }
      catch (e) { console.warn('medida ' + m, e.message); r[m] = 0; fechar(); if (document.hidden) throw e; }
    }
    if (!r['2d'] && !r.gl) throw new Error('Motor rápido indisponível');
    metodo = { larg, m: r.gl > r['2d'] ? 'gl' : '2d', r };
    try { localStorage.setItem(chaveMotor(larg), JSON.stringify({ m: metodo.m, r })); } catch (e) { }
  })().finally(() => medindo = null);
}
function naPlaca(cena, aj, logo, { larg, cod, n, som, trechos, progresso, parar, teste, limite }) {
  const a = areas(cena.layout, aj), k = larg / W, leve = i => ({ arq: i.arq, dur: i.dur, mov: i.mov });
  const textos = trechos.map(t => { const c = novoCanvas(a.leg[2] * k, a.leg[3] * k), g = c.getContext('2d', { willReadFrequently: true }); g.scale(k, k); legendaFalada(g, t.t, [0, 0, a.leg[2], a.leg[3]]); return { a: t.a, b: t.b, ...pixelsDe(c) }; });
  const dados = { metodo: teste || metodo.m, rapido: !!teste, larg, codec: cod.v, bitrate: cod.bitrate, wasmAac: cod.wasmAac, n, vel: aj.vel, areas: a, fala: leve(cena.fala), sats: cena.ordem.map(leve), rostos: cena.fala.rostos || [], textos, camada: pixelsDe(camadaFixa(larg, cena, aj, logo)), som: som.getChannelData(0).slice().buffer };
  return new Promise((ok, erro) => {
    const w = oficina = oficina || new Worker('trabalhador.js'); let vivo = performance.now(), avisei = false; const nasceu = vivo;
    /* se o iPhone tirar o decodificador do app, nada responde: recomeça este vídeo */
    const vigia = setInterval(() => {
      if (limite && performance.now() - nasceu > limite) { fim(); fechar(); return erro(new Error('mais lento que o outro')); }
      if (document.hidden) { vivo = performance.now(); return; }
      if (parar() && !avisei) { avisei = true; w.postMessage({ tipo: 'parar' }); vivo = Math.min(vivo, performance.now() - 14000); }
      if (performance.now() - vivo > 20000) { fim(); fechar(); avisei ? ok(null) : erro(Object.assign(new Error('A geração parou de responder'), { travou: true })); }
    }, 300);
    const fim = () => { clearInterval(vigia); w.onmessage = w.onerror = null; };
    w.onerror = e => { fim(); erro(new Error(e.message || 'Falha ao abrir o motor')); };
    w.onmessage = ({ data: d }) => {
      vivo = performance.now();
      if (d.tipo === 'anda') return progresso(.04 + .95 * d.p);
      fim();
      if (d.tipo === 'erro') return erro(new Error(d.msg));
      if (d.tipo === 'parado') return ok(null);
      const r = { blob: new Blob([d.buf], { type: 'video/mp4' }), capa: null, medida: d.medida };
      if (!d.capa) return ok(r);
      const l = new FileReader(); l.onload = () => { r.capa = l.result; ok(r); }; l.onerror = () => ok(r); l.readAsDataURL(d.capa);
    };
    w.postMessage(dados, [dados.som, dados.camada.px, ...textos.map(t => t.px)]);
  });
}
/* reserva para iPhones sem placa de vídeo no processo separado (iOS 16): desenha na própria tela */
async function naTela(cena, aj, logo, { larg, cod, som, n, trechos, progresso, parar }) {
  const f = cena.fala;
  if (cod.wasmAac && !cod.pronto) { await script('lib/aac.js'); MediabunnyAacEncoder.registerAacEncoder(); cod.pronto = true; }
  const cv = novoCanvas(larg, larg * 16 / 9), g = cv.getContext('2d', { alpha: false }), camada = camadaFixa(larg, cena, aj, logo);
  const out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() });
  const video = new M.CanvasSource(cv, { codec: cod.v, bitrate: cod.bitrate, keyFrameInterval: 2 }), audio = new M.AudioBufferSource({ codec: 'aac', bitrate: 128000 });
  let tf = null, sat = null, capa = null, ok = false;
  try {
    out.addVideoTrack(video, { frameRate: FPS }); out.addAudioTrack(audio); await out.start();
    await audio.add(som); audio.close();
    tf = await abrir(f.arq); sat = satEmendado(cena.ordem, n, aj.vel);
    const tempos = Array.from({ length: n }, (_, i) => tf.t0 + Math.min(f.dur - .001, i / FPS * aj.vel));
    let i = 0, qf = null, qs = null, tique = performance.now();
    for await (const q of new M.CanvasSink(tf.v, { ...tamanho(f.w, f.h, 1280), poolSize: 2 }).canvasesAtTimestamps(tempos)) {
      if (parar()) return null;
      qf = q ? q.canvas : qf; const s = await sat.next(); qs = s.value || qs;
      const seg = i / FPS * aj.vel, tr = trechos.find(x => seg >= x.a && seg < x.b);
      compor(g, larg, cena, aj, { fala: qf, rosto: rostoNoTempo(f.rostos, seg), sat: qs && qs.q, mov: qs && qs.mov, camada, texto: tr && tr.t });
      await video.add(i / FPS, 1 / FPS);
      if (i === Math.floor(n * .3)) { const c = novoCanvas(270, 480); c.getContext('2d').drawImage(cv, 0, 0, 270, 480); capa = c.toDataURL('image/jpeg', .75); }
      i++;
      if (performance.now() - tique > 120) { progresso(.04 + .94 * i / n); await new Promise(r => setTimeout(r)); tique = performance.now(); }
    }
    video.close(); await out.finalize(); ok = true;
    return { blob: new Blob([out.target.buffer], { type: 'video/mp4' }), capa };
  } finally {
    if (!ok) try { await out.cancel(); } catch (e) { }
    try { await sat?.return(); } catch (e) { }
    tf?.input.dispose(); cv.width = camada.width = 1;
  }
}
self.Motor = { som16k, faixa, legenda: legendaFalada, areas, compor, camadaFixa, importar, escolherMotor, analisarFala, analisarSat, rostoDaPrevia, gerarVideo, W, H };
