/* Telas, ajustes, fila de geração e entrega dos vídeos. */
const $ = id => document.getElementById(id);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const PLAY = '<svg viewBox="0 0 24 24"><path d="M4 2v20l18-10z"/></svg>';
const ESTILOS = ['Dourado Ethos', 'Faixa vermelha', 'Faixa preta', 'Pílula cinza'];
const FRASES = ['Comente CONSÓRCIO que eu te explico como funciona', 'Me mande CONSÓRCIO no direct que eu te mostro a simulação', 'Siga para mais estratégias financeiras', 'Salve para lembrar antes de financiar', 'Manda para quem está pagando aluguel'];
const PADRAO = { altura: 43, pos: [{}, {}, {}], layouts: [0, 1, 2], estilos: [0, 1, 2, 3], vel: 1, volume: 5, res: 720, marca: true, legenda: false, faixaAuto: true, ouvir: null, frases: FRASES.join('\n'), palavra: 'CONSÓRCIO', hashtags: true };
const ler = (k, p) => { try { return JSON.parse(localStorage.getItem(k)) ?? p; } catch (e) { return p; } };
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
const aj = { ...PADRAO, ...ler('ib-ajustes', {}) };
const salvarAj = () => gravar('ib-ajustes', aj);
let falas = [], sats = [], usados = new Set(ler('ib-pares', [])), textos = ler('ib-textos', {}), numero = ler('ib-numero', 1), assuntos = ler('ib-assuntos', {}), voltas = ler('ib-voltas', {}), inteiros = new Set(ler('ib-inteiros', null) ?? Object.keys(textos).filter(k => textos[k]));
let tarefas = [], rodando = false, pausado = false, cancelado = false, importando = 0, tela = 'inicio', logo = null, baixador = null;
let layoutPrevia = 0, nFrase = 0, qtd = null;

/* ---------- avisos e telas ---------- */
let tAviso = 0;
function avisar(t, ms = 4500) { $('aviso').textContent = t; $('aviso').hidden = false; clearTimeout(tAviso); tAviso = setTimeout(() => $('aviso').hidden = true, ms); }
function ir(t) {
  tela = t;
  for (const x of ['inicio', 'videos', 'ajustes', 'lote']) $(x).hidden = x !== t;
  $('topo').hidden = t === 'inicio'; $('voltar').hidden = t === 'videos'; $('abrirAjustes').hidden = t !== 'videos';
  scrollTo(0, 0);
  if (t === 'videos') pintarVideos(); if (t === 'ajustes') pintarAjustes(); if (t === 'lote') pintarLote();
}
$('comecar').onclick = () => ir('videos');
$('voltar').onclick = () => ir('videos');
$('abrirAjustes').onclick = () => ir('ajustes');
$('fechaAjustes').onclick = () => ir('videos');
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d || e.target.dataset.fecha != null) d.close(); });

/* ---------- escolher vídeos ---------- */
const plural = n => n + (n === 1 ? ' vídeo' : ' vídeos');
function cartoes(lista, alvo, letra, entrada) {
  alvo.textContent = '';
  lista.forEach((v, i) => {
    const c = el('div', 'cartao'); c.style.backgroundImage = `url(${v.capa})`;
    const x = el('button'); x.setAttribute('aria-label', 'Remover ' + v.nome);
    x.onclick = () => { if (rodando) return avisar('Espere o lote terminar para mudar os vídeos.'); lista.splice(i, 1); qtd = null; pintarVideos(); };
    c.append(el('em', '', letra + String(i + 1).padStart(2, '0')), x);
    const seg = v.preparado ? Math.round(v.dur) + ' s · Pronto' : 'Analisando';
    if (letra === 'C') {
      const a = el('button', 'assunto', v.ouvindo ? 'Ouvindo...' : falta(v) && aj.ouvir ? 'Vai ouvir' : curto(assuntoDe(v))); a.append(el('small', '', seg));
      a.setAttribute('aria-label', 'Assunto de ' + letra + (i + 1) + ': ' + nomeAssunto(assuntoDe(v)) + '. Tocar para mudar'); a.onclick = () => escolherAssunto(v); c.append(a);
    } else c.append(el('span', '', seg));
    alvo.append(c);
  });
  const m = el('button', 'cartao mais'); m.append(el('i'), document.createTextNode(importando && entrada.dataset.lendo ? 'Abrindo...' : 'Adicionar')); m.onclick = () => rodando ? avisar('Espere o lote terminar para mudar os vídeos.') : entrada.click(); alvo.append(m);
}
const parDe = (f, s) => f.id + '|' + s.id;
/* espalha as duplas: evita repetir a mesma fala ou o mesmo satisfatório em sequência */
function duplas() {
  const r = [];
  for (let d = 0; d < sats.length; d++) falas.forEach((f, i) => r.push([f, sats[(i + d) % sats.length]]));
  const novas = r.filter(([f, s]) => !usados.has(parDe(f, s)));
  return { lista: novas.length ? novas : r, repetindo: !novas.length && r.length > 0 };
}
function trilho(e) { e.style.setProperty('--p', (e.max > e.min ? (e.value - e.min) / (e.max - e.min) * 100 : 100) + '%'); }
function pintarVideos() {
  $('nf').textContent = falas.length ? plural(falas.length) : ''; $('ns').textContent = sats.length ? plural(sats.length) : '';
  cartoes(falas, $('lf'), 'C', $('arqF')); cartoes(sats, $('ls'), 'B', $('arqS'));
  const d = duplas(), max = d.lista.length; if (qtd == null || qtd > max) qtd = Math.min(max, qtd ?? 3); if (max) qtd = Math.max(1, qtd);
  $('q').max = Math.max(1, max); $('q').value = qtd; $('q').disabled = max < 2; trilho($('q'));
  $('qn').textContent = qtd; $('menos').disabled = qtd < 2; $('mais').disabled = qtd >= max;
  $('qInfo').textContent = !falas.length ? 'Adicione pelo menos uma fala.' : !sats.length ? 'Agora adicione um satisfatório.' : d.repetindo ? 'Você já usou todas as duplas. Este lote vai repetir.' : 'Máximo ' + max + ' · duplas diferentes de fala e satisfatório';
  $('gerar').disabled = !rodando && (!max || importando > 0); $('gerar').textContent = rodando ? 'Ver andamento' : importando ? 'Abrindo vídeos...' : max ? 'Gerar ' + plural(qtd) : 'Gerar';
  const p = tarefas.filter(t => t.blob).length; $('verProntos').hidden = !p || rodando; $('verProntos').textContent = p === 1 ? 'Ver 1 vídeo pronto' : `Ver ${p} vídeos prontos`;
}
$('verProntos').onclick = () => ir('lote');
$('q').oninput = e => { qtd = +e.target.value; pintarVideos(); };
$('menos').onclick = () => { qtd--; pintarVideos(); }; $('mais').onclick = () => { qtd++; pintarVideos(); };
async function receber(e, lista, outra) {
  const arqs = [...e.target.files], entrada = e.target; entrada.value = ''; if (!arqs.length) return;
  importando++; entrada.dataset.lendo = 1; pintarVideos(); const falhas = []; let repetidos = 0;
  for (const a of arqs) {
    try {
      const v = await Motor.importar(a);
      if (lista.some(x => x.id === v.id)) { repetidos++; continue; }
      if (outra.some(x => x.id === v.id)) throw new Error('já está na outra lista');
      const c = el('canvas'), k = Math.max(236 / v.w, 360 / v.h); c.width = 236; c.height = 360; c.getContext('2d').drawImage(v.quadro, (236 - v.w * k) / 2, (360 - v.h * k) / 2, v.w * k, v.h * k);
      v.capa = c.toDataURL('image/jpeg', .75); v.texto = textos[v.id] || ''; lista.push(v); qtd = null;
    } catch (x) { console.warn(a.name, x); falhas.push(a.name + ': ' + x.message); }
    if (tela === 'videos') pintarVideos();
  }
  preparar(); importando--; delete entrada.dataset.lendo; if (tela === 'videos') pintarVideos();
  if (falhas.length) avisar('Não abriu ' + falhas.slice(0, 2).join('; ') + (falhas.length > 2 ? ` e mais ${falhas.length - 2}` : ''), 8000); else if (repetidos) avisar('Vídeos repetidos ficaram de fora.');
}
/* ---------- ouvir a fala (no próprio aparelho) para saber o assunto ---------- */
const falta = f => aj.legenda ? !inteiros.has(f.id) : !assuntos[f.id] && !(f.id in textos);
let ouvinte = null, pedidos = {}, nPedido = 0, baixado = {}, filaOuvir = Promise.resolve();
const MB_OUVIR = 95;
function fecharOuvinte(erro) { ouvinte?.terminate(); ouvinte = null; for (const k in pedidos) pedidos[k].nao(new Error(erro || 'parado')); pedidos = {}; gravar('ib-ouvindo', 0); }
function transcrever(som) {
  if (!ouvinte) {
    ouvinte = new Worker('ouvinte.js', { type: 'module' }); baixado = {}; ouvinte.onerror = () => fecharOuvinte('não abriu');
    ouvinte.onmessage = ({ data: d }) => {
      if (d.arquivo) { baixado[d.arquivo] = d.baixou; const mb = Object.values(baixado).reduce((a, b) => a + b, 0) / 1e6; if (!ler('ib-ouvir-baixou', 0) && tela === 'videos') $('qInfo').textContent = `Baixando o ouvido do app: ${Math.round(mb)} de ${MB_OUVIR - 14} MB. Só na primeira vez.`; return; }
      const p = pedidos[d.id]; delete pedidos[d.id]; if (!p) return; if (d.erro) p.nao(new Error(d.erro)); else { gravar('ib-ouvir-baixou', 1); p.ok(d.texto); }
    };
  }
  gravar('ib-ouvindo', 1);
  return new Promise((ok, nao) => { const id = ++nPedido; pedidos[id] = { ok, nao }; ouvinte.postMessage({ id, som }, [som.buffer]); });
}
/* uma fala por vez; o texto fica guardado, então cada vídeo só é ouvido uma vez */
function ouvir(f) {
  return filaOuvir = filaOuvir.then(async () => {
    if (!aj.ouvir || !falta(f)) return;
    f.ouvindo = true; if (tela === 'videos') pintarVideos();
    try {
      const todo = aj.legenda || f.dur <= 20, som = await Motor.som16k(f, todo ? f.dur : 20), t0 = performance.now();
      const t = som ? await transcrever(som) : '';
      f.escuta = (performance.now() - t0) / 1e3; f.texto = textos[f.id] = t; gravar('ib-textos', textos);
      if (todo) { inteiros.add(f.id); gravar('ib-inteiros', [...inteiros].slice(-500)); }
    } catch (e) { console.warn('ouvir', e); f.surdo = true; f.falhaOuvir = e.message; }
    f.ouvindo = false; gravar('ib-ouvindo', 0); if (tela === 'videos') pintarVideos();
  });
}
let ouvindoTodas = false;
async function ouvirFalas() {
  if (ouvindoTodas || !aj.ouvir) return; ouvindoTodas = true;
  for (let f; !rodando && aj.ouvir && (f = falas.find(x => x.preparado && !x.surdo && falta(x)));) await ouvir(f);
  ouvindoTodas = false; if (!rodando) fecharOuvinte();
  if (tela === 'videos') pintarVideos(); if (tela === 'ajustes') pintarAjustes();
}
function perguntarOuvir() { if (aj.ouvir === null && falas.length && !$('ouvido').open) $('ouvido').showModal(); }
function ligarOuvir(sim) { aj.ouvir = sim; salvarAj(); $('ouvido').close(); if (sim) { navigator.storage?.persist?.().catch(() => { }); for (const f of falas) f.surdo = false; ouvirFalas(); } if (tela === 'videos') pintarVideos(); if (tela === 'ajustes') pintarAjustes(); }
$('ouvidoSim').onclick = () => ligarOuvir(true); $('ouvidoNao').onclick = () => ligarOuvir(false);
/* se o Safari fechou a página duas vezes seguidas no meio da escuta, o aparelho não aguenta: desliga */
if (ler('ib-ouvindo', 0)) { const n = ler('ib-ouvir-caiu', 0) + 1; gravar('ib-ouvir-caiu', n); gravar('ib-ouvindo', 0); if (n >= 2 && aj.ouvir) { aj.ouvir = false; salvarAj(); setTimeout(() => avisar('Este iPhone não aguentou ouvir as falas. Toque no assunto embaixo de cada fala para escolher.', 9000), 800); } }
addEventListener('pagehide', () => gravar('ib-ouvindo', 0));
function escolherAssunto(f) {
  if (rodando) return avisar('Espere o lote terminar para mudar o assunto.');
  const g = $('temas'); g.textContent = '';
  const op = [['', 'Automático'], ...Legendas.ASSUNTOS.map(a => [a.id, a.nome])];
  for (const [id, nome] of op) {
    const b = el('button', '', nome); b.setAttribute('aria-pressed', (assuntos[f.id] || '') === id);
    b.onclick = () => { if (id) assuntos[f.id] = id; else delete assuntos[f.id]; gravar('ib-assuntos', assuntos); $('tema').close(); pintarVideos(); ouvirFalas(); }; g.append(b);
  }
  $('temaOuvi').textContent = f.texto ? 'O app ouviu: “' + f.texto.slice(0, 160) + (f.texto.length > 160 ? '...' : '') + '”' : 'A faixa e a legenda combinam com o assunto.'; $('tema').showModal();
}
/* adianta o trabalho: enquadramento e som ficam prontos enquanto a pessoa escolhe os vídeos */
let preparando = false;
async function preparar() {
  if (preparando) return; preparando = true;
  for (let v; (v = [...falas, ...sats].find(x => !x.preparado));) {
    try { await (falas.includes(v) ? Motor.analisarFala(v) : Motor.analisarSat(v)); } catch (e) { console.warn(e); }
    v.preparado = true; if (tela === 'videos') pintarVideos();
  }
  if (falas.length && sats.length && !rodando) await Motor.escolherMotor(falas[0], sats[0], aj.res).catch(e => console.warn(e));
  preparando = false; if ([...falas, ...sats].some(x => !x.preparado)) preparar(); else { perguntarOuvir(); ouvirFalas(); }
}
$('arqF').onchange = e => receber(e, falas, sats); $('arqS').onchange = e => receber(e, sats, falas);

/* ---------- ajustes ---------- */
const comPalavra = t => t.replace(/CONSÓRCIO/g, (aj.palavra.trim() || 'CONSÓRCIO').toUpperCase());
const frases = () => aj.frases.split('\n').map(s => s.trim()).filter(Boolean).map(comPalavra);
const fraseN = n => { const f = frases(); return f.length ? f[n % f.length] : ''; };
let quadroPedido = 0;
function pintarPrevia() {
  cancelAnimationFrame(quadroPedido); quadroPedido = requestAnimationFrame(() => {
    const c = $('previa'), g = c.getContext('2d'), a = Motor.areas(layoutPrevia, aj), f = falas[0], s = sats[0];
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    const auto = aj.faixaAuto && falas[0] && Legendas.faixa(assuntoDe(falas[0]), aj.palavra, nFrase);
    const cena = { layout: layoutPrevia, estilo: aj.estilos[0] ?? 0, frase: !auto ? fraseN(nFrase) : layoutPrevia === 2 ? auto.titulo : auto.titulo + '|' + auto.chamada, frase2: auto ? auto.chamada : fraseN(nFrase + 1) };
    g.setTransform(.5, 0, 0, .5, 0, 0);
    for (const [v, r, t, cor] of [[f, a.fala, 'Sua fala', '#231e15'], [s, a.sat, 'Satisfatório', '#3a2c12']]) if (!v) { g.fillStyle = cor; g.fillRect(...r); g.fillStyle = '#CFC6B2'; g.font = '600 44px Montserrat,sans-serif'; g.textAlign = 'center'; g.fillText(t, r[0] + r[2] / 2, r[1] + r[3] * .62); }
    const cam = Motor.camadaFixa(c.width, cena, aj, logo);
    Motor.compor(g, c.width, cena, aj, { fala: f && f.quadro, rosto: f && f.rostoPrevia, sat: s && s.quadro, mov: s && s.mov, camada: cam });
    if (aj.legenda) { g.setTransform(.5, 0, 0, .5, 0, 0); Motor.legenda(g, 'Sua legenda aqui', a.leg); }
    for (const [d, r] of [[$('aFaixa'), a.faixa], [$('aLeg'), a.leg]]) { d.style.left = r[0] / 10.8 + '%'; d.style.width = r[2] / 10.8 + '%'; d.style.top = r[1] / 19.2 + '%'; d.style.height = r[3] / 19.2 + '%'; d.setAttribute('aria-valuenow', Math.round(r[1] / 19.2)); }
    $('aLeg').hidden = !aj.legenda;
  });
}
function arrastar(d, chave) {
  const mover = y => { aj.pos[layoutPrevia] = { ...aj.pos[layoutPrevia], [chave]: Math.round(Math.max(0, Math.min(1920 - (chave === 'faixa' ? Motor.areas(layoutPrevia, aj).faixa[3] : 170), y))) }; pintarPrevia(); };
  const atual = () => Motor.areas(layoutPrevia, aj)[chave][1];
  let y0 = 0, ini = 0, on = false;
  d.onpointerdown = e => { e.preventDefault(); d.setPointerCapture(e.pointerId); on = true; y0 = e.clientY; ini = atual(); d.classList.add('pega'); };
  d.onpointermove = e => { if (on) mover(ini + (e.clientY - y0) * 1920 / $('previa').clientHeight); };
  d.onpointerup = d.onpointercancel = () => { on = false; d.classList.remove('pega'); salvarAj(); };
  d.onkeydown = e => { const k = { ArrowUp: -20, ArrowDown: 20 }[e.key]; if (k) { e.preventDefault(); mover(atual() + k); salvarAj(); } };
}
arrastar($('aFaixa'), 'faixa'); arrastar($('aLeg'), 'leg');
function grupo(id, itens, valor, aoTrocar) {
  $(id).textContent = ''; itens.forEach(([v, t]) => { const b = el('button', '', t); b.setAttribute('aria-pressed', v === valor()); b.onclick = () => { aoTrocar(v); salvarAj(); grupo(id, itens, valor, aoTrocar); }; $(id).append(b); });
}
const alternar = (l, v) => l.includes(v) ? (l.length > 1 ? l.filter(x => x !== v) : l) : [...l, v].sort();
function pintarAjustes() {
  [...$('abas').children].forEach((b, i) => { b.setAttribute('aria-pressed', i === layoutPrevia); b.onclick = () => { layoutPrevia = i; pintarAjustes(); }; });
  $('usaLayout').checked = aj.layouts.includes(layoutPrevia); $('blocoAltura').hidden = layoutPrevia === 2;
  $('altura').value = aj.altura; $('altN').textContent = aj.altura + '%'; trilho($('altura'));
  $('volume').value = aj.volume; $('volN').textContent = aj.volume ? aj.volume + '%' : 'desligado'; trilho($('volume'));
  for (const k of ['marca', 'legenda', 'hashtags', 'faixaAuto', 'ouvir']) $(k).checked = !!aj[k];
  $('frases').value = aj.frases; $('palavra').value = aj.palavra;
  grupo('vels', [[1, '1×'], [1.1, '1,1×'], [1.2, '1,2×'], [1.3, '1,3×'], [1.5, '1,5×']], () => aj.vel, v => aj.vel = v);
  grupo('ress', [[720, 'HD, mais rápido'], [1080, 'Full HD']], () => aj.res, v => aj.res = v);
  $('estilos').textContent = '';
  ESTILOS.forEach((n, i) => {
    const b = el('button'), c = el('canvas'); c.width = 540; c.height = 90; const g = c.getContext('2d'); g.scale(.5, .5); Motor.faixa(g, 'Comente ' + comPalavra('CONSÓRCIO'), [0, 0, 1080, 180], i);
    b.append(c, document.createTextNode(n)); b.setAttribute('aria-pressed', aj.estilos.includes(i)); b.onclick = () => { aj.estilos = alternar(aj.estilos, i); salvarAj(); pintarAjustes(); }; $('estilos').append(b);
  });
  $('textos').textContent = '';
  if (aj.legenda) falas.forEach((f, i) => {
    const l = el('label', 'campo', 'Fala ouvida em C' + String(i + 1).padStart(2, '0')), t = el('textarea'); t.rows = 3; t.id = 'tx' + i; l.htmlFor = t.id; t.value = f.texto;
    t.oninput = () => { f.texto = textos[f.id] = t.value; inteiros.add(f.id); gravar('ib-inteiros', [...inteiros].slice(-500)); gravar('ib-textos', textos); }; $('textos').append(l, t);
  });
  pintarPrevia();
  if (falas[0] && falas[0].rostoPrevia === undefined) Motor.rostoDaPrevia(falas[0]).then(() => tela === 'ajustes' && pintarPrevia());
}
$('usaLayout').onchange = () => { const n = alternar(aj.layouts, layoutPrevia); if (n === aj.layouts) avisar('Deixe pelo menos uma posição ligada.'); aj.layouts = n; salvarAj(); pintarAjustes(); };
for (const k of ['altura', 'volume']) $(k).oninput = e => { aj[k] = +e.target.value; $(k === 'altura' ? 'altN' : 'volN').textContent = aj[k] || k === 'altura' ? aj[k] + '%' : 'desligado'; trilho(e.target); salvarAj(); if (k === 'altura') pintarPrevia(); };
$('ouvir').onchange = e => { gravar('ib-ouvir-caiu', 0); ligarOuvir(e.target.checked); };
for (const k of ['marca', 'legenda', 'hashtags', 'faixaAuto']) $(k).onchange = e => { aj[k] = e.target.checked; salvarAj(); if (k !== 'hashtags') pintarAjustes(); if (k === 'legenda' && aj.legenda) { if (!aj.ouvir) { aj.ouvir = null; perguntarOuvir(); } else ouvirFalas(); } };
$('frases').oninput = e => { aj.frases = e.target.value; salvarAj(); pintarPrevia(); };
$('palavra').oninput = e => { aj.palavra = e.target.value; salvarAj(); pintarPrevia(); };
$('outraFrase').onclick = () => { nFrase++; pintarPrevia(); };
$('zerar').onclick = () => { aj.pos[layoutPrevia] = {}; aj.altura = PADRAO.altura; salvarAj(); pintarAjustes(); };

/* ---------- guardar os prontos no aparelho ---------- */
const banco = new Promise(ok => { try { const r = indexedDB.open('instaboom', 1); r.onupgradeneeded = () => r.result.createObjectStore('prontos', { keyPath: 'cod' }); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch (e) { ok(null); } });
async function tx(modo, f) {
  const b = await banco; if (!b) return null;
  return new Promise(ok => { try { const t = b.transaction('prontos', modo), r = f(t.objectStore('prontos')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => ok(null); } catch (e) { ok(null); } });
}
const ficha = t => ({ cod: t.cod, capa: t.capa, blob: t.blob, legenda: t.legenda, frase: t.frase, assunto: t.assunto, chamada: t.chamada, salvo: !!t.salvo, em: t.em, info: t.info });

/* ---------- lote ---------- */
const assuntoDe = f => assuntos[f.id] || Legendas.assunto(f.texto + ' ' + f.arq.name.replace(/\.\w+$/, ''));
const curto = id => Legendas.ASSUNTOS.find(a => a.id === id)?.curto || 'Geral';
const nomeAssunto = id => Legendas.ASSUNTOS.find(a => a.id === id)?.nome || '';
/* cada legenda do mesmo assunto sai com outro roteiro; a conta continua de um lote para o outro */
function proxima(id) { const n = voltas[id] ?? Math.floor(Math.random() * 60); voltas[id] = (n + 1) % 60; gravar('ib-voltas', voltas); return n; }
const legendaPost = (id, frase, n) => Legendas.montar(id, frase, aj.palavra, n, aj.hashtags);
/* faixa e legenda saem do mesmo assunto; decididas quando chega a vez do vídeo, já com a fala ouvida */
function vestir(t) {
  const c = t.cena, id = assuntoDe(c.fala), n = proxima(id), auto = aj.faixaAuto && Legendas.faixa(id, aj.palavra, n);
  c.frase = !auto ? fraseN(t.i) : c.layout === 2 ? auto.titulo : auto.titulo + ' | ' + auto.chamada; c.frase2 = auto ? auto.chamada : fraseN(t.i + 1);
  Object.assign(t, { assunto: id, frase: c.frase, chamada: auto ? auto.chamada : c.frase, legenda: legendaPost(id, auto ? auto.chamada : c.frase, n) });
}
$('gerar').onclick = () => {
  if (rodando) return ir('lote');
  if (!window.VideoEncoder || !window.VideoDecoder) return avisar('Este iPhone precisa do iOS 16.4 ou mais novo. Atualize em Ajustes, Geral, Atualização de Software.', 9000);
  const d = duplas(), base = Math.floor(Math.random() * 60), novas = d.lista.slice(0, qtd).map(([f, s], i) => {
    const ordem = [s]; let seg = s.dur; for (const o of sats) { if (seg >= f.dur) break; if (o !== s) { ordem.push(o); seg += o.dur; } }
    const n = numero++;
    return { cod: 'IB-' + String(n).padStart(4, '0'), par: parDe(f, s), i: base + i, cena: { fala: f, ordem, layout: aj.layouts[i % aj.layouts.length], estilo: aj.estilos[(i + Math.floor(i / aj.layouts.length)) % aj.estilos.length] }, frase: '', estado: 'fila', prog: 0 };
  });
  gravar('ib-numero', numero);
  tarefas = [...novas, ...tarefas.filter(t => t.blob)]; ir('lote'); trabalhar();
};
const visivel = () => new Promise(ok => { if (!document.hidden) return ok(); const f = () => { if (!document.hidden) { document.removeEventListener('visibilitychange', f); setTimeout(ok, 600); } }; document.addEventListener('visibilitychange', f); });
async function trabalhar() {
  if (rodando) return; rodando = true; cancelado = pausado = false; let trava = null;
  const travar = async () => { try { if (!document.hidden) trava = await navigator.wakeLock?.request('screen'); } catch (e) { } };
  await travar(); document.addEventListener('visibilitychange', travar);
  let saiu = false; const viu = () => { if (document.hidden) saiu = true; }; document.addEventListener('visibilitychange', viu);
  const cfg = JSON.parse(JSON.stringify(aj));
  for (const t of tarefas.filter(t => t.estado === 'fila')) {
    for (let vez = 0; vez < 3 && !cancelado; vez++) {
      while (pausado && !cancelado) await new Promise(r => setTimeout(r, 250));
      await visivel(); if (cancelado) break; saiu = false;
      t.estado = 'agora'; t.erro = ''; t.prog = 0; pintarLote();
      try {
        if (!t.frase) {
          const f = t.cena.fala;
          if (aj.ouvir && falta(f) && !f.surdo) { t.etapa = 'Ouvindo a fala'; andamento(t); await ouvir(f); if (!Object.keys(pedidos).length) fecharOuvinte(); }
          vestir(t); t.etapa = '';
        }
        const r = await Motor.gerarVideo(t.cena, cfg, logo, { progresso: (p, etapa) => { t.prog = p; t.etapa = etapa || ''; andamento(t); }, parar: () => cancelado });
        if (!r) break;
        Object.assign(t, r, { estado: 'pronto', em: Date.now(), info: velocidade(t, r.medida) }); usados.add(t.par); gravar('ib-pares', [...usados].slice(-3000));
        await tx('readwrite', s => s.put(ficha(t))); const g = await tx('readonly', s => s.get(t.cod)); if (g?.blob?.size === t.blob.size) t.blob = g.blob;
        break;
      } catch (e) {
        console.warn(t.cod, e); t.estado = 'erro'; t.erro = (e && e.message) || String(e); if (e.fatal) { cancelado = true; break; }
        if (!saiu && vez >= 1) break; // saiu do app no meio: tenta de novo; erro comum: uma segunda chance
      }
    }
    if ([...falas, ...sats].reduce((s, v) => s + (v.som?.pcm?.length || 0), 0) > 48000 * 240) for (const v of [...falas, ...sats]) if (v !== t.cena.fala) v.som = null;
    if (cancelado) break;
  }
  document.removeEventListener('visibilitychange', viu); document.removeEventListener('visibilitychange', travar);
  if (cancelado) tarefas = tarefas.filter(t => t.blob || t.estado === 'erro');
  for (const v of [...falas, ...sats]) v.som = null;
  try { await trava?.release(); } catch (e) { }
  rodando = false; qtd = null; ouvirFalas(); pintarLote(); if (tela === 'videos') pintarVideos();
  if (!cancelado) avisar(tarefas.some(t => t.estado === 'erro') ? 'O lote terminou, mas houve falha. Veja o erro no cartão.' : 'Tudo pronto. Agora salve em Fotos.');
}
function andamento(t) {
  const lote = tarefas.filter(x => x.cena), feitos = lote.filter(x => x.blob).length;
  $('lBarra').firstChild.style.width = lote.length ? (feitos + (t && !t.blob ? t.prog : 0)) / lote.length * 100 + '%' : '0';
  if (t?.rotulo) t.rotulo.textContent = t.etapa || 'Gerando ' + Math.round(t.prog * 100) + '%';
}
function acoes(t, d) {
  const b = el('button', 'ouro', baixador ? 'Baixar' : 'Postar'), c = el('button', 'linha', 'Copiar legenda');
  b.onclick = () => entregar([t]); c.onclick = () => copiar(t.legenda); d.append(b, c);
}
function pintarLote() {
  if (tela !== 'lote') return;
  const lote = tarefas.filter(t => t.cena), feitos = lote.filter(t => t.blob).length, prontos = tarefas.filter(t => t.blob);
  $('lTit').textContent = rodando ? `${feitos} de ${lote.length}` : prontos.length ? 'Vídeos prontos' : 'Nenhum vídeo pronto';
  $('lSub').textContent = rodando ? (pausado ? 'Pausado. O vídeo atual termina antes de parar.' : 'Deixe o INSTABOOM aberto e a tela ligada. Se sair, ele retoma quando você voltar.') : prontos.length ? (baixador ? 'Baixe os vídeos e salve em Fotos.' : 'Toque em Postar e escolha Salvar Vídeo ou o Instagram. A legenda já vai copiada.') : 'Volte e gere um lote.';
  $('lBarra').hidden = !rodando; $('lista').textContent = '';
  for (const t of tarefas) {
    const d = el('article', 'item' + (t.blob ? ' ok' : t.estado === 'agora' ? ' agora' : '')), v = el('button', 'capa'); t.rotulo = null;
    const capa = t.capa || t.cena?.fala.capa; if (capa) v.style.backgroundImage = `url(${capa})`;
    if (t.blob) { v.innerHTML = PLAY; v.setAttribute('aria-label', 'Assistir ' + t.cod); v.onclick = () => assistir(t); }
    else { const b = el('b', '', { fila: 'Na fila', agora: 'Gerando', erro: 'Falhou' }[t.estado]); v.append(b); v.disabled = true; if (t.estado === 'agora') t.rotulo = b; }
    d.append(v);
    if (t.blob) acoes(t, d); else if (t.estado === 'erro') { d.append(el('p', '', t.erro)); const c = el('button', 'linha', 'Copiar erro'); c.onclick = () => copiar(diagnostico(t)); d.append(c); } else d.append(el('p', '', t.frase || nomeAssunto(assuntoDe(t.cena.fala))));
    $('lista').append(d);
  }
  andamento(tarefas.find(t => t.estado === 'agora'));
  const b = $('lBase'); b.textContent = '';
  if (rodando) {
    const g = el('div', 'dupla'), p = el('button', 'linha', pausado ? 'Continuar' : 'Pausar'), c = el('button', 'linha', 'Cancelar'); g.style.margin = 0;
    p.onclick = () => { pausado = !pausado; pintarLote(); }; c.onclick = () => duasVezes(c, 'Tocar de novo para cancelar', () => { cancelado = true; c.textContent = 'Cancelando...'; }); g.append(p, c); b.append(g);
  } else if (prontos.length) {
    const falta = prontos.filter(t => !t.salvo), g = el('div', 'dupla'), s = el('button', 'ouro', rotuloSalvar(falta)), a = el('button', 'linha', 'Apagar daqui'), n = el('button', 'linha', 'Novo lote');
    s.disabled = !falta.length; s.onclick = () => entregar(parte(falta)); n.onclick = () => ir('videos');
    a.onclick = () => duasVezes(a, 'Tocar de novo para apagar', async () => { tarefas = []; await tx('readwrite', x => x.clear()); ir('videos'); });
    g.append(n, a); if (!baixador) b.append(s); b.append(g);
    if (baixador) g.style.margin = 0;
  } else { const n = el('button', 'ouro', 'Escolher vídeos'); n.onclick = () => ir('videos'); b.append(n); }
}
function rotuloSalvar(l) { const n = parte(l).length; return !l.length ? 'Todos salvos' : l.length === 1 ? 'Salvar 1 vídeo em Fotos' : n < l.length ? `Salvar ${n} de ${l.length} em Fotos` : `Salvar todos os ${n} em Fotos`; }
function duasVezes(b, txt, f) { if (b.dataset.certo) return f(); const t = b.textContent; b.dataset.certo = 1; b.textContent = txt; setTimeout(() => { if (b.isConnected && b.textContent === txt) { b.textContent = t; delete b.dataset.certo; } }, 3500); }
const seg1 = n => (n || 0).toFixed(1).replace('.', ',');
const velocidade = (t, m) => m && ({ s: m.total + m.preparo, texto: `INSTABOOM iPhone 1.4 | vídeo de ${Math.round(t.cena.fala.dur / aj.vel)}s em ${seg1(m.total + m.preparo)}s (${Math.round(m.fps)} quadros/s) | preparo ${seg1(m.preparo)} ler ${seg1(m.ler)} montar ${seg1(m.montar)} gravar ${seg1(m.gravar)}${m.metodo ? ` | motor ${m.metodo} (2d ${Math.round(m.testes['2d'])}, gl ${Math.round(m.testes.gl)})` : ''}${m.reserva ? ' | reserva: ' + m.reserva : ''}${m.hdr ? ' | HDR' : ''}${m.via2d ? ' | 2D' : ''} | fala ${t.cena.fala.w}x${t.cena.fala.h} | satisfatório ${t.cena.ordem.map(s => s.w + 'x' + s.h).join(' ')} | ${aj.res}p | ouvir ${t.cena.fala.escuta ? seg1(t.cena.fala.escuta) + 's' : t.cena.fala.falhaOuvir || 'não'} | ${navigator.userAgent}` });
const diagnostico = t => `INSTABOOM iPhone 1.4 | ${t.cod} | ${t.erro} | posição ${t.cena.layout}, ${aj.res}p | fala ${t.cena.fala.w}x${t.cena.fala.h} ${Math.round(t.cena.fala.dur)}s ${t.cena.fala.arq.type} | ${navigator.userAgent}`;
/* a folha de compartilhar aceita vários arquivos; acima de ~250 MB é mais seguro dividir */
function parte(l) { const r = []; let p = 0; for (const t of l) { if (r.length && p + t.blob.size > 250e6) break; r.push(t); p += t.blob.size; } return r; }

/* ---------- entregar: compartilhar, baixar, copiar ---------- */
async function copiar(t, calado) {
  try { await navigator.clipboard.writeText(t); if (!calado) avisar('Copiado.'); return true; }
  catch (e) { const a = el('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0;top:0'; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); if (!calado) avisar(ok ? 'Copiado.' : 'Não consegui copiar.'); return ok; }
}
async function entregar(l) {
  if (!l.length) return;
  const arqs = l.map(t => new File([t.blob], t.cod + '.mp4', { type: 'video/mp4' }));
  try {
    if (baixador) { await baixador.save({ filename: arqs[0].name, data: l[0].blob }); await copiar(l[0].legenda, true); }
    else if (!window.claude && navigator.canShare?.({ files: arqs })) { if (l.length === 1) copiar(l[0].legenda, true); await navigator.share({ files: arqs }); }
    else if (window.claude) return avisar('Esta página não deixa salvar aqui. Abra no Safari, com a sua conta do Claude.', 8000);
    else { for (const a of arqs) { const u = URL.createObjectURL(a), k = el('a'); k.href = u; k.download = a.name; k.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); } if (l.length === 1) copiar(l[0].legenda, true); }
    for (const t of l) { t.salvo = true; await tx('readwrite', s => s.put(ficha(t))); } pintarLote();
  } catch (e) {
    if (e.name === 'AbortError' || e.code === 'declined') return;
    console.warn(e); avisar(l.length > 1 ? 'Não deu para enviar todos juntos. Salve um por um.' : 'O iPhone não abriu a janela de compartilhar. Toque de novo.');
  }
}
function assistir(t) {
  const v = $('vv'); if (v.src) URL.revokeObjectURL(v.src); v.src = URL.createObjectURL(t.blob); $('vAcoes').textContent = ''; acoes(t, $('vAcoes'));
  const p = el('p', 'texto', t.legenda), o = el('button', 'linha', 'Outra legenda'); o.classList.add('meia'); $('vAcoes').lastChild.classList.add('meia'); $('vAcoes').prepend(p); $('vAcoes').append(o);
  o.onclick = async () => { const id = t.assunto || 'geral'; t.legenda = legendaPost(id, t.chamada || t.frase || '', proxima(id)); p.textContent = t.legenda; p.scrollTop = 0; await tx('readwrite', s => s.put(ficha(t))); };
  if (t.info) { const i = el('button', 'linha', `Gerado em ${seg1(t.info.s)} s · copiar medição`); i.onclick = () => copiar(t.info.texto); $('vAcoes').append(i); }
  const f = el('button', 'linha', 'Fechar'); f.onclick = () => $('ver').close(); $('vAcoes').append(f); $('ver').showModal(); v.play().catch(() => { });
}
$('ver').addEventListener('close', () => $('vv').pause());

/* ---------- abertura ---------- */
{
  const c = $('faiscas'), g = c.getContext('2d'); let ps = [];
  const medir = () => { c.width = c.clientWidth; c.height = c.clientHeight; ps = Array.from({ length: 26 }, () => ({ x: Math.random() * c.width, y: Math.random() * c.height, r: .5 + Math.random() * 1.3, v: .15 + Math.random() * .4, f: Math.random() * 6 })); };
  const passo = t => { if (tela !== 'inicio') return; g.clearRect(0, 0, c.width, c.height); for (const p of ps) { p.y -= p.v; if (p.y < -4) p.y = c.height + 4; g.globalAlpha = .35 + .35 * Math.sin(t / 700 + p.f); g.fillStyle = '#F8D965'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); } requestAnimationFrame(passo); };
  medir(); if (!matchMedia('(prefers-reduced-motion:reduce)').matches) requestAnimationFrame(passo);
}
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
$('instalar').hidden = !iphone || navigator.standalone || window.top !== window; $('instalar').onclick = () => $('ajuda').showModal();
{ const i = new Image(); i.src = 'img/ethos.png'; i.decode().then(() => { logo = i; if (tela === 'ajustes') pintarPrevia(); }).catch(() => { }); }
Promise.all(['700 40px Cardo', '800 40px Montserrat', '900 40px Montserrat'].map(f => document.fonts.load(f))).then(() => tela === 'ajustes' && pintarAjustes()).catch(() => { });
tx('readonly', s => s.getAll()).then(l => { if (l?.length) { tarefas.push(...l.sort((a, b) => b.em - a.em).map(t => ({ ...t, estado: 'pronto' }))); if (tela === 'videos') pintarVideos(); } });
window.claude?.use?.('downloads').then(d => { baixador = d; }).catch(() => { });
if ('serviceWorker' in navigator && window.top === window && !window.claude) navigator.serviceWorker.register('sw.js').catch(() => { });
addEventListener('beforeunload', e => { if (rodando) e.preventDefault(); });
