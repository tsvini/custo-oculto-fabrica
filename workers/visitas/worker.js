// Contador de visitas do site dos cursos (tsvini.github.io/flowdesk/vida-de-qa/).
// Sem cookie e sem dado pessoal: guarda só o dia, a página, de onde a pessoa veio e em qual curso ela clicou.
// POST /v  {p: caminho da página, r: de onde veio}     -> conta +1 visita
// POST /c  {c: curso clicado, r: de onde veio}          -> conta +1 clique pra Udemy
// GET  /resumo?k=SENHA                                  -> tudo em JSON
// GET  /painel?k=SENHA                                  -> a mesma coisa numa página fácil de ler
const hoje = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);  // dia no horário de Brasília

function cors(env) {
  return { 'Access-Control-Allow-Origin': env.ORIGEM, 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
}

function limpa(s, max) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9./_-]/g, '').slice(0, max);
}

// Os números ficam num Durable Object (um só, "geral"), que atende uma visita de cada vez:
// assim duas visitas ao mesmo tempo nunca se perdem (o KV perdia, porque lia o valor velho antes de gravar).
const contador = (env) => env.CONTADOR.get(env.CONTADOR.idFromName('geral'));

async function soma(env, ...chaves) {
  await contador(env).fetch('https://contador/soma', { method: 'POST', body: JSON.stringify({ chaves }) });
}

export class Contador {
  constructor(state, env) {
    this.sql = state.storage.sql;
    state.blockConcurrencyWhile(async () => {
      this.sql.exec('CREATE TABLE IF NOT EXISTS k (chave TEXT PRIMARY KEY, n INTEGER NOT NULL)');
      this.sql.exec('CREATE TABLE IF NOT EXISTS meta (nome TEXT PRIMARY KEY, valor TEXT)');
      // na primeira vez, traz o que o KV já tinha contado
      if (!this.sql.exec("SELECT 1 FROM meta WHERE nome = 'importado'").toArray().length && env.VISITAS) {
        let cursor;
        do {
          const l = await env.VISITAS.list({ cursor });
          for (const key of l.keys) {
            const n = parseInt((await env.VISITAS.get(key.name)) || '0', 10);
            if (n > 0) this.sql.exec('INSERT INTO k (chave, n) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET n = n + excluded.n', key.name, n);
          }
          cursor = l.list_complete ? null : l.cursor;
        } while (cursor);
        this.sql.exec("INSERT INTO meta (nome, valor) VALUES ('importado', ?)", new Date().toISOString());
      }
    });
  }

  async fetch(req) {
    const u = new URL(req.url);
    if (u.pathname === '/soma') {
      const { chaves } = await req.json();
      for (const c of chaves || []) this.sql.exec('INSERT INTO k (chave, n) VALUES (?, 1) ON CONFLICT(chave) DO UPDATE SET n = n + 1', String(c).slice(0, 120));
      return new Response('ok');
    }
    if (u.pathname === '/tudo') return Response.json(this.sql.exec('SELECT chave, n FROM k').toArray());
    return new Response('?', { status: 404 });
  }
}

async function corpo(req) {
  try { return JSON.parse(await req.text()); } catch (e) { return {}; }
}

async function resumo(env) {
  const dias = {}, origens = {}, paginas = {}, cursos = {}, origem_cliques = {};
  const linhas = await (await contador(env).fetch('https://contador/tudo')).json();
  for (const { chave, n } of linhas) {
    const [tipo, dia, nome] = chave.split('|');
    // o dia conta pelas origens: cada visita soma 1 em exatamente uma origem
    // (as páginas de 15 e 16/12 ficaram com menos, do tempo em que o KV perdia contagem)
    if (tipo === 'd') paginas[nome] = (paginas[nome] || 0) + n;
    if (tipo === 'o') { dias[dia] = (dias[dia] || 0) + n; origens[nome] = (origens[nome] || 0) + n; }
    if (tipo === 'c') cursos[nome] = (cursos[nome] || 0) + n;
    if (tipo === 'x') origem_cliques[nome] = (origem_cliques[nome] || 0) + n;
  }
  const total = Object.values(dias).reduce((a, b) => a + b, 0);
  const cliques = Object.values(cursos).reduce((a, b) => a + b, 0);
  return { total, cliques_udemy: cliques, por_dia: dias, de_onde_veio: origens, cliques_por_curso: cursos, cliques_por_origem: origem_cliques, paginas };
}

// nomes legíveis pras origens
function nomeOrigem(o) {
  let m = o.match(/^yt-viniqa_lote(\d+)-(\d+)$/);
  if (m) return `YouTube · short ${m[2]} (lote ${m[1]})`;
  m = o.match(/^yt-viniqa_longos-(\d+)$/);
  if (m) return `YouTube · vídeo longo ${m[1]}`;
  const fixos = {
    'yt-canal': 'YouTube · link do canal', 'udemy-perfil': 'Udemy · seu perfil de instrutor', 'direto': 'Direto (digitou ou link sem origem)',
    'flowdesk': 'O próprio FlowDesk', 'www.youtube.com': 'YouTube (sem marca)', 'youtube.com': 'YouTube (sem marca)', 'm.youtube.com': 'YouTube (sem marca)',
    'www.linkedin.com': 'LinkedIn', 'linkedin.com': 'LinkedIn', 'lnkd.in': 'LinkedIn', 'www.udemy.com': 'Udemy (sem marca)', 'www.google.com': 'Google',
    'teste-claude': 'Teste (pode ignorar)',
    'tabnews': 'TabNews · seu post', 'www.tabnews.com.br': 'TabNews', 'tabnews.com.br': 'TabNews',
    'devto': 'dev.to · seu post', 'dev.to': 'dev.to',
    'linkedin-artigo': 'LinkedIn · seu artigo',
  };
  return fixos[o] || o;
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function tabela(titulo, obj, nome = x => x, vazio = 'Nada ainda.') {
  const l = Object.entries(obj).sort((a, b) => b[1] - a[1]);
  const max = l.length ? l[0][1] : 1;
  const linhas = l.map(([k, n]) => `<tr><td>${esc(nome(k))}</td><td class="n">${n}</td><td class="b"><i style="width:${Math.max(3, Math.round(n / max * 100))}%"></i></td></tr>`).join('');
  return `<section><h2>${titulo}</h2>${l.length ? `<table>${linhas}</table>` : `<p class="v">${vazio}</p>`}</section>`;
}

function painel(r) {
  const dias = Object.fromEntries(Object.entries(r.por_dia).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 30));
  const nomeDia = d => d.split('-').reverse().join('/');
  const ultimos = Object.entries(dias).map(([d, n]) => `<tr><td>${nomeDia(d)}</td><td class="n">${n}</td></tr>`).join('');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Visitas do site dos cursos</title><style>
body{margin:0;background:#0f0b1a;color:#ece8f6;font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
main{max-width:860px;margin:0 auto;padding:28px 20px 60px}h1{font-size:24px;margin:0 0 4px}p.s{color:#a99fc4;margin:0 0 22px}
.k{display:flex;gap:14px;flex-wrap:wrap;margin-bottom:26px}.k div{background:#1c1530;border:1px solid #33285a;border-radius:10px;padding:14px 18px;min-width:150px}
.k b{display:block;font-size:30px;color:#fff}.k span{color:#a99fc4;font-size:13px}
section{background:#16112a;border:1px solid #2c2350;border-radius:10px;padding:16px 18px;margin-bottom:16px}h2{font-size:16px;margin:0 0 10px;color:#cbb8ff}
table{width:100%;border-collapse:collapse}td{padding:5px 6px;border-top:1px solid #241c40}tr:first-child td{border-top:0}td.n{text-align:right;width:60px;font-variant-numeric:tabular-nums;color:#fff}
td.b{width:34%}td.b i{display:block;height:8px;border-radius:4px;background:#8b5cf6}p.v{color:#a99fc4;margin:0}</style></head><body><main>
<h1>Visitas do site dos cursos</h1><p class="s">tsvini.github.io/flowdesk/vida-de-qa · últimos 120 dias · cada pessoa conta uma vez por visita</p>
<div class="k"><div><b>${r.total}</b><span>visitas</span></div><div><b>${r.cliques_udemy}</b><span>cliques pra Udemy</span></div></div>
${tabela('De onde veio quem visitou', r.de_onde_veio, nomeOrigem)}
${tabela('Em qual curso clicaram', r.cliques_por_curso, x => ({ 'vida-de-qa': 'Vida de QA', cypress: 'Cypress para Leigos', playwright: 'Playwright para Leigos' }[x] || x), 'Ninguém clicou num curso ainda.')}
${tabela('De onde veio quem clicou pra Udemy', r.cliques_por_origem, nomeOrigem, 'Ninguém clicou num curso ainda.')}
<section><h2>Visitas por dia</h2>${ultimos ? `<table>${ultimos}</table>` : '<p class="v">Nada ainda.</p>'}</section>
</main></body></html>`;
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url); const h = cors(env);
    if (req.method === 'OPTIONS') return new Response(null, { headers: h });
    if (u.pathname === '/v' && req.method === 'POST') {
      const b = await corpo(req);
      const p = limpa(b.p, 60) || '/';
      const r = limpa(b.r, 40) || 'direto';
      const d = hoje();
      await soma(env, `d|${d}|${p}`, `o|${d}|${r}`);
      return new Response('ok', { headers: h });
    }
    if (u.pathname === '/c' && req.method === 'POST') {
      const b = await corpo(req);
      const c = limpa(b.c, 30);
      if (!['vida-de-qa', 'cypress', 'playwright'].includes(c)) return new Response('?', { status: 400, headers: h });
      const r = limpa(b.r, 40) || 'direto';
      const d = hoje();
      await soma(env, `c|${d}|${c}`, `x|${d}|${r}`);
      return new Response('ok', { headers: h });
    }
    if ((u.pathname === '/resumo' || u.pathname === '/painel') && req.method === 'GET') {
      if (!env.ADMIN || u.searchParams.get('k') !== env.ADMIN) return new Response('senha errada', { status: 403, headers: h });
      const r = await resumo(env);
      if (u.pathname === '/painel')
        return new Response(painel(r), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
      return new Response(JSON.stringify(r, null, 1), { headers: { ...h, 'Content-Type': 'application/json; charset=utf-8' } });
    }
    return new Response('visitas', { headers: h });
  },
};
