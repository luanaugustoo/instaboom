/* Grava o MP4 fora da tela: decodifica no chip, compõe na placa de vídeo (WebGL2) e codifica no chip. */
importScripts('lib/mediabunny.js', 'motor.js');
let parou = false;
const VERT = `#version 300 es
in vec2 p; in vec2 t; out vec2 v; void main(){ gl_Position = vec4(p,0.,1.); v = t; }`;
const FRAG = `#version 300 es
precision mediump float; in vec2 v; uniform sampler2D s; uniform float b, luz; uniform bool alfa; out vec4 o;
void main(){
  if (b > 0.) { vec3 c = vec3(0.); for (int i=-2;i<=2;i++) for (int j=-2;j<=2;j++) c += texture(s, v + vec2(i,j)*b).rgb; o = vec4(c/25.*luz, 1.); }
  else { vec4 c = texture(s, v); o = alfa ? vec4(c.rgb*c.a, c.a) : vec4(c.rgb, 1.); }
}`;
class Placa {
  constructor(larg) {
    this.cv = new OffscreenCanvas(larg, larg * 16 / 9);
    const g = this.g = this.cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!g) throw new Error('sem WebGL2');
    const pr = this.pr = g.createProgram();
    for (const [t, f] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]]) { const s = g.createShader(t); g.shaderSource(s, f); g.compileShader(s); g.attachShader(pr, s); }
    g.linkProgram(pr); if (!g.getProgramParameter(pr, g.LINK_STATUS)) throw new Error('shader: ' + g.getProgramInfoLog(pr));
    g.useProgram(pr); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, 64, g.DYNAMIC_DRAW);
    for (const [n, o] of [['p', 0], ['t', 8]]) { const a = g.getAttribLocation(pr, n); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 16, o); }
    this.u = Object.fromEntries(['b', 'luz', 'alfa'].map(n => [n, g.getUniformLocation(pr, n)])); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    g.viewport(0, 0, this.cv.width, this.cv.height);
  }
  textura() { const g = this.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); for (const e of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, e, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); return t; }
  pixels(d) { const g = this.g, t = this.textura(); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, d.w, d.h, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(d.px)); return t; }
  /* destino na base 1080x1920; origem de 0 a 1, contada do alto à esquerda da imagem já em pé */
  quad(t, [x, y, w, h], o = [0, 0, 1, 1], giro = 0, { borrao = 0, luz = 1, alfa = false, espelho = false } = {}) {
    const g = this.g, f = [];
    for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      let u = o[0] + o[2] * i; const v = o[1] + o[3] * j; if (espelho) u = 1 - u;
      const [a, b] = giro === 90 ? [v, 1 - u] : giro === 180 ? [1 - u, 1 - v] : giro === 270 ? [1 - v, u] : [u, v];
      f.push((x + w * i) / 540 - 1, 1 - (y + h * j) / 960, a, b);
    }
    g.bindTexture(g.TEXTURE_2D, t); g.bufferSubData(g.ARRAY_BUFFER, 0, new Float32Array(f));
    g.uniform1f(this.u.b, borrao); g.uniform1f(this.u.luz, luz); g.uniform1i(this.u.alfa, alfa ? 1 : 0);
    alfa ? g.enable(g.BLEND) : g.disable(g.BLEND); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  }
  fim() { this.g.getExtension('WEBGL_lose_context')?.loseContext(); }
}
/* última imagem de um vídeo, na placa; só reenvia quando o quadro muda */
class Imagem {
  constructor(placa, reduzir) { this.p = placa; this.t = placa.textura(); this.reduzir = reduzir; this.ts = null; }
  receber(s, chave) {
    const k = chave + s.timestamp; if (k === this.ts) return; this.ts = k;
    const g = this.p.g, hdr = ['hlg', 'pq'].includes(s.colorSpace?.transfer); g.bindTexture(g.TEXTURE_2D, this.t);
    this.w = s.displayWidth; this.h = s.displayHeight;
    if (hdr || Imagem.via2d) {
      const m = tamanho(this.w, this.h, 1280); this.c = this.c || new OffscreenCanvas(m.width, m.height); if (this.c.width !== m.width || this.c.height !== m.height) { this.c.width = m.width; this.c.height = m.height; }
      s.draw(this.c.getContext('2d', { alpha: false }), 0, 0, m.width, m.height); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, this.c); this.giro = 0; this.espelho = false; this.hdr = hdr;
    } else {
      const f = s.toVideoFrame(); try { g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, f); } finally { f.close(); }
      this.giro = s.rotation; this.espelho = s.flip;
      if (g.getError()) { Imagem.via2d = true; this.ts = null; return this.receber(s, chave); }
      if (Math.min(this.w, this.h) > this.reduzir) { g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_NEAREST); } else g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
    }
  }
}
/* os dois jeitos de montar o quadro têm a mesma interface: receber, montar, fim */
class MontarGL {
  constructor(d) {
    const p = this.p = new Placa(d.larg); this.cv = p.cv; this.a = d.areas; this.d = d; this.fixa = p.pixels(d.camada); this.textos = d.textos.map(x => ({ ...x, t: p.pixels(x) }));
    this.F = new Imagem(p, d.larg * 1.6); this.S = new Imagem(p, d.larg * 1.6);
  }
  receber(q, v) { const im = this[q]; im.receber(v.s, v.chave); im.mov = v.it.mov; v.s.close(); }
  montar(seg) {
    const { p, a, F, S } = this, g = p.g; g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT);
    if (F.w) {
      const [x, y, w, h] = a.fala, c = cortar(F.w, F.h, w, h, rostoNoTempo(this.d.rostos, seg)), e = { espelho: F.espelho };
      if (c.close) {
        const k = Math.max(w / F.w, h / F.h), ow = w / k / F.w, oh = h / k / F.h, m = Math.min(w / F.w, h / F.h), nw = F.w * m, nh = F.h * m;
        p.quad(F.t, a.fala, [(1 - ow) / 2, (1 - oh) / 2, ow, oh], F.giro, { ...e, borrao: .012, luz: .6 }); p.quad(F.t, [x + (w - nw) / 2, y + (h - nh) / 2, nw, nh], undefined, F.giro, e);
      } else p.quad(F.t, a.fala, [c.x / F.w, c.y / F.h, c.w / F.w, c.h / F.h], F.giro, e);
    }
    if (S.w) {
      const [, , w, h] = a.sat, k = Math.max(w / S.w, h / S.h), ow = w / k / S.w, oh = h / k / S.h;
      p.quad(S.t, a.sat, [lim(S.mov.x - ow / 2, 0, 1 - ow), lim(S.mov.y - oh / 2, 0, 1 - oh), ow, oh], S.giro, { espelho: S.espelho });
    }
    p.quad(this.fixa, [0, 0, W, H], undefined, 0, { alfa: true });
    const tr = this.textos.find(x => seg >= x.a && seg < x.b); if (tr) p.quad(tr.t, a.leg, undefined, 0, { alfa: true });
  }
  get hdr() { return !!(this.F.hdr || this.S.hdr); }
  fim() { this.p.fim(); }
}
const paraCanvas = d => { const c = new OffscreenCanvas(d.w, d.h); c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(d.px), d.w, d.h), 0, 0); return c; };
class Montar2D {
  constructor(d) {
    this.d = d; this.a = d.areas; this.cv = new OffscreenCanvas(d.larg, d.larg * 16 / 9); this.g = this.cv.getContext('2d', { alpha: false }); const k = d.larg / W; this.g.setTransform(k, 0, 0, k, 0, 0);
    this.camada = paraCanvas(d.camada); this.textos = d.textos.map(x => ({ ...x, c: paraCanvas(x) }));
  }
  receber(q, v) { this[q]?.s.close(); const s = v.s; this[q] = { s, width: s.displayWidth, height: s.displayHeight, mov: v.it.mov, draw: (g, ...r) => s.draw(g, ...r) }; this.hdr = this.hdr || ['hlg', 'pq'].includes(s.colorSpace?.transfer); }
  montar(seg) {
    const { g, a, F, S } = this; g.imageSmoothingQuality = Math.min(F?.width || 0, F?.height || 0) > this.d.larg * 1.6 ? 'medium' : 'low'; g.fillStyle = '#000'; if (a.faixa2) g.fillRect(0, 0, W, H);
    if (F) desenharFala(g, F, a.fala, rostoNoTempo(this.d.rostos, seg)); if (S) desenharSat(g, S, a.sat, S.mov);
    g.drawImage(this.camada, 0, 0, W, H); const tr = this.textos.find(x => seg >= x.a && seg < x.b); if (tr) g.drawImage(tr.c, ...a.leg);
  }
  fim() { this.F?.s.close(); this.S?.s.close(); this.F = this.S = null; this.cv.width = 1; }
}
async function* amostras(ordem, n, vel) {
  let i = 0, inicio = 0;
  for (let k = 0; i < n; k++) {
    const it = ordem[k % ordem.length], t = await abrir(it.arq), tempos = [];
    while (i + tempos.length < n) { const x = (i + tempos.length) / FPS * vel - inicio; if (x >= it.dur && tempos.length) break; tempos.push(t.t0 + lim(x, 0, it.dur - .001)); if (x >= it.dur) break; }
    try { for await (const s of new M.VideoSampleSink(t.v).samplesAtTimestamps(tempos)) { yield { s, it, chave: k + '|' }; i++; } } finally { t.input.dispose(); }
    inicio += it.dur;
  }
}
async function gravar(d) {
  const tela = d.metodo === 'gl' ? new MontarGL(d) : new Montar2D(d), t = { ler: 0, montar: 0, gravar: 0 }; let ini = performance.now(), n0 = 0;
  if (d.wasmAac && !self.MediabunnyAacEncoder) { importScripts('lib/aac.js'); MediabunnyAacEncoder.registerAacEncoder(); }
  const out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() });
  const video = new M.CanvasSource(tela.cv, { codec: d.codec, bitrate: d.bitrate, keyFrameInterval: 2 }), audio = new M.AudioSampleSource({ codec: 'aac', bitrate: 128000 });
  const fF = amostras([d.fala], d.n, d.vel), fS = amostras(d.sats, d.n, d.vel);
  let ok = false, capa = null, aviso = 0;
  try {
    out.addVideoTrack(video, { frameRate: FPS }); out.addAudioTrack(audio); await out.start();
    const som = new Float32Array(d.som), somPronto = (async () => {
      for (let p = 0; p < som.length; p += TAXA) { const s = new M.AudioSample({ data: som.subarray(p, p + TAXA), format: 'f32-planar', numberOfChannels: 1, sampleRate: TAXA, timestamp: p / TAXA }); await audio.add(s); s.close(); }
      audio.close();
    })(); somPronto.catch(() => { });
    let espera = Promise.resolve(), respiro = performance.now();
    for (let i = 0; i < d.n; i++) {
      if (parou) return null;
      const m0 = performance.now(), [f, s] = await Promise.all([fF.next(), fS.next()]), m1 = performance.now(); t.ler += m1 - m0;
      if (f.value?.s) tela.receber('F', f.value); if (s.value?.s) tela.receber('S', s.value);
      tela.montar(i / FPS * d.vel);
      if (d.rapido && i === 9) { ini = performance.now(); n0 = 10; }
      if (!d.rapido && i === Math.floor(d.n * .3)) { const c = new OffscreenCanvas(270, 480); c.getContext('2d').drawImage(tela.cv, 0, 0, 270, 480); capa = c; }
      const m2 = performance.now(); t.montar += m2 - m1;
      espera = video.add(i / FPS, 1 / FPS); await espera; const m3 = performance.now(); t.gravar += m3 - m2;
      if (m3 - aviso > 150) { postMessage({ tipo: 'anda', p: i / d.n }); aviso = m3; }
      if (m3 - respiro > 250) { await new Promise(r => setTimeout(r)); respiro = performance.now(); }
    }
    if (d.rapido) return { buf: new ArrayBuffer(0), medida: { fps: (d.n - n0) / (performance.now() - ini) * 1e3 } };
    await somPronto; video.close(); await out.finalize(); ok = true;
    const total = performance.now() - ini;
    return { buf: out.target.buffer, capa: capa && await capa.convertToBlob({ type: 'image/jpeg', quality: .75 }), medida: { total: total / 1e3, ler: t.ler / 1e3, montar: t.montar / 1e3, gravar: t.gravar / 1e3, fps: d.n / total * 1e3, hdr: !!tela.hdr, via2d: !!Imagem.via2d } };
  } finally {
    if (!ok) try { await out.cancel(); } catch (e) { }
    for (const x of [fF, fS]) x.return().catch(() => { });
    tela.fim();
  }
}
onmessage = async e => {
  if (e.data.tipo === 'parar') { parou = true; return; }
  parou = false;
  try { const r = await gravar(e.data); postMessage(r ? { tipo: 'fim', ...r } : { tipo: 'parado' }, r ? [r.buf] : []); }
  catch (x) { postMessage({ tipo: 'erro', msg: (x && x.message) || String(x) }); }
};
