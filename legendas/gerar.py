import json,re,sys
from base import *
for a in A:
    ks=[]
    for m in re.finditer(r'(.+?):(\d+)(?:\s|$)',a['kw']):
        if int(m[2]): ks.append((m[1],int(m[2])))
    a['ks']=ks
    assert len(a['g'])==5 and len(a['v'])==3 and len(a['c'])==4 and len(a['t'].split())==5
for a in A:
    a['ft'],a['fc']=FAIXA.get(a['id'],([],[]))
    assert all(len(x)<=38 for x in a['ft']+a['fc']), a['id']
CURTO=dict(aluguel='Aluguel',veiculo='Carro',juros='Juros',investir='Patrimônio',contemplacao='Contemplação',construir='Construção',pesados='Pesados e agro',aposentadoria='Aposentadoria',comofunciona='Consórcio',geral='Geral')
for a in A: a['curto']=CURTO[a['id']]
txt=json.dumps([A,CTA],ensure_ascii=False); assert '—' not in txt
js='''/* Legendas do post. Gerado por legendas/gerar.py: mude o texto em legendas/base.py, não aqui. */
(() => {
const ASSUNTOS = %s;
const CTA = %s;
const ROTEIROS = %s;
const limpo = t => ' ' + (t || '').toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
/** Assunto da fala pelas palavras ditas; sem pista, planejamento em geral. */
function assunto(texto) {
  const t = limpo(texto); let melhor = 'geral', mais = 0;
  for (const a of ASSUNTOS) { let n = 0; for (const [k, p] of a.ks) n += (t.split(' ' + k).length - 1) * p; if (n > mais) { mais = n; melhor = a.id; } }
  return mais > 1 ? melhor : 'geral';
}
function tipo(frase, palavra) {
  const f = limpo(frase), p = limpo(palavra).trimEnd();
  if (f.includes(' direct') || f.includes(' dm ')) return 'direct';
  if (f.includes(' coment') || f.includes(p)) return 'comente';
  if (f.includes(' sig') || f.includes(' segu')) return 'siga';
  if (f.includes(' salv')) return 'salve';
  if (f.includes(' mand') || f.includes(' envi') || f.includes(' compartilh')) return 'manda';
  return 'comente';
}
/** n cresce a cada legenda do mesmo assunto: troca roteiro, gancho, explicação e hashtag. */
function montar(id, frase, palavra, n, hashtags = true) {
  const a = ASSUNTOS.find(x => x.id === id) || ASSUNTOS[ASSUNTOS.length - 1], P = (palavra.trim() || 'CONSÓRCIO').toUpperCase(), r = [];
  for (const c of ROTEIROS[n %% 4]) {
    if (c === 'g') r.push(a.g[n %% 5]);
    if (c === 'v') r.push(a.v[n %% 3]);
    if (c === 'c') r.push(a.c[(n + Math.floor(n / 4)) %% 4]);
    if (c === 'a') r.push(CTA[tipo(frase, P)][n %% 3].replace('{P}', P));
    if (c === 'h' && hashtags) r.push(a.t);
  }
  return r.join('\\n\\n');
}
/** Título e chamada da faixa; null quando não há assunto claro. */
function faixa(id, palavra, n) {
  const a = ASSUNTOS.find(x => x.id === id); if (!a || !a.ft.length) return null;
  return { titulo: a.ft[n %% a.ft.length], chamada: a.fc[n %% a.fc.length].replace('{P}', (palavra.trim() || 'CONSÓRCIO').toUpperCase()) };
}
self.Legendas = { ASSUNTOS: ASSUNTOS.map(a => ({ id: a.id, nome: a.nome, curto: a.curto })), assunto, montar, faixa };
})();
'''
J=lambda o:json.dumps(o,ensure_ascii=False)
lim='[\n'+',\n'.join('  '+J({k:a[k] for k in('id','nome','curto','ks','g','v','c','t','ft','fc')}) for a in A)+'\n]'
open('../legendas.js','w').write(js%(lim,J(CTA),J(ROTEIROS)))
q=lambda s:json.dumps(s)  # escapa em \uXXXX, válido em Java
arr=lambda l:'{'+', '.join(map(q,l))+'}'
jv='''package br.ethos.instaboom;

import java.text.Normalizer;

/** Legendas do post. Gerado por legendas/gerar.py: mude o texto em legendas/base.py, não aqui. */
public final class Legendas {
    private static final String[] IDS = %s;
    private static final String[][] CHAVES = {%s};
    private static final int[][] PESOS = {%s};
    private static final String[][] GANCHO = {%s};
    private static final String[][] VIDEO = {%s};
    private static final String[][] EXPLICA = {%s};
    private static final String[] TAGS = %s;
    private static final String[][] CTA = {%s}; // direct, comente, siga, salve, manda
    private static final String[][] TITULO = {%s};
    private static final String[][] CHAMADA = {%s};
    private static final String[] ROTEIROS = %s;
    private static final int[] CONTA = new int[IDS.length];
    static { java.util.Random r = new java.util.Random(); for (int i = 0; i < CONTA.length; i++) CONTA[i] = r.nextInt(60); }

    private static String limpo(String t) {
        String s = Normalizer.normalize(t == null ? "" : t.toLowerCase(java.util.Locale.ROOT), Normalizer.Form.NFD);
        return " " + s.replaceAll("[\\u0300-\\u036f]", "").replaceAll("[^a-z0-9]+", " ").trim() + " ";
    }

    /** Assunto da fala pelas palavras ditas; sem pista, planejamento em geral (o último). */
    static int assunto(String texto) {
        String t = limpo(texto);
        int melhor = IDS.length - 1, mais = 0;
        for (int i = 0; i < IDS.length; i++) {
            int n = 0;
            for (int k = 0; k < CHAVES[i].length; k++) {
                String c = " " + CHAVES[i][k];
                for (int p = t.indexOf(c); p >= 0; p = t.indexOf(c, p + c.length())) n += PESOS[i][k];
            }
            if (n > mais) { mais = n; melhor = i; }
        }
        return mais > 1 ? melhor : IDS.length - 1;
    }

    private static int tipo(String frase, String palavra) {
        String f = limpo(frase), p = " " + limpo(palavra).trim();
        if (f.contains(" direct") || f.contains(" dm ")) return 0;
        if (f.contains(" coment") || f.contains(p)) return 1;
        if (f.contains(" sig") || f.contains(" segu")) return 2;
        if (f.contains(" salv")) return 3;
        if (f.contains(" mand") || f.contains(" envi") || f.contains(" compartilh")) return 4;
        return 1;
    }

    static String montar(int i, String frase, String palavra, int n) {
        String p = palavra == null || palavra.trim().isEmpty() ? "CONS\\u00d3RCIO" : palavra.trim().toUpperCase(java.util.Locale.ROOT);
        StringBuilder r = new StringBuilder();
        String roteiro = ROTEIROS[n %% 4];
        for (int k = 0; k < roteiro.length(); k++) {
            if (k > 0) r.append("\\n\\n");
            switch (roteiro.charAt(k)) {
                case 'g': r.append(GANCHO[i][n %% 5]); break;
                case 'v': r.append(VIDEO[i][n %% 3]); break;
                case 'c': r.append(EXPLICA[i][(n + n / 4) %% 4]); break;
                case 'a': r.append(CTA[tipo(frase, p)][n %% 3].replace("{P}", p)); break;
                default: r.append(TAGS[i]);
            }
        }
        return r.toString();
    }

    /* As frases que vêm com o app. Quem escreveu as próprias continua com elas. */
    private static final String[] PADRAO = {" comente p que eu te explico como funciona ", " me mande p no direct que eu te mostro a simulacao ",
        " siga para mais estrategias financeiras ", " salve para lembrar antes de financiar ", " manda para quem esta pagando aluguel "};
    private static String titulo = "", chamada = "";
    private static boolean propria = true;

    /** Um por vídeo, na criação do lote: escolhe faixa e legenda do mesmo assunto. Depois vêm faixa() e segunda(). */
    public static synchronized String doPost(String frase, String fala, String palavra) {
        int i = assunto(fala), n = CONTA[i]++;
        String p = palavra == null || palavra.trim().isEmpty() ? "CONS\\u00d3RCIO" : palavra.trim().toUpperCase(java.util.Locale.ROOT);
        String f = limpo(frase).replace(limpo(p), " p ");
        propria = true;
        for (String s : PADRAO) if (s.equals(f)) propria = TITULO[i].length == 0;
        titulo = frase;
        if (!propria) { titulo = TITULO[i][n %% TITULO[i].length]; chamada = CHAMADA[i][n %% CHAMADA[i].length].replace("{P}", p); }
        return montar(i, propria ? frase : chamada, palavra, n);
    }

    /** Faixa principal: lado a lado (2) tem uma segunda faixa, então só leva o título. */
    public static synchronized String faixa(int layout) { return propria || layout == 2 ? titulo : titulo + " | " + chamada; }

    public static synchronized String segunda(int layout, String atual) { return propria || layout != 2 ? atual : chamada; }
}
'''
m=lambda f:', '.join(arr(a[f]) for a in A)
out=jv%(arr([a['id'] for a in A]),', '.join(arr([k for k,_ in a['ks']]) for a in A),', '.join('{'+', '.join(str(p) for _,p in a['ks'])+'}' for a in A),m('g'),m('v'),m('c'),arr([a['t'] for a in A]),', '.join(arr(CTA[k]) for k in('direct','comente','siga','salve','manda')),m('ft'),m('fc'),arr(ROTEIROS))
open('Legendas.java','w').write(out)
