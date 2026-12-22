// Contador de visitas do site dos cursos (tsvini.github.io/flowdesk/vida-de-qa/).
// Sem cookie e sem dado pessoal: guarda só o dia, a página, de onde a pessoa veio e em qual curso ela clicou.
// POST /v  {p: caminho da página, r: de onde veio}     -> conta +1 visita
// POST /c  {c: curso clicado, r: de onde veio}          -> conta +1 clique pra Udemy
// POST /e  {n: 'junior' | 'pleno'}                      -> um aluno acabou de ser efetivado (só o nível, sem nome)
// GET  /efetivacoes                                    -> as últimas efetivações (público, sem nome) pra página do curso
// GET  /resumo?k=SENHA                                  -> tudo em JSON
// GET  /painel?k=SENHA                                  -> a mesma coisa numa página fácil de ler
// Robô: navegador automatizado, nome de robô no navegador ou acesso vindo de rede de servidor (Google, Amazon...).
// Gente de verdade vem da rede da operadora de internet de casa ou do celular.
const UA_ROBO = /bot|crawl|spider|slurp|headless|lighthouse|inspectiontool|google-|bingpreview|facebookexternalhit|preview|python|curl|wget|httpclient|axios|node-fetch|go-http/i;
const REDE_SERVIDOR = /google|amazon|aws|microsoft|azure|digitalocean|ovh|hetzner|linode|akamai|oracle|alibaba|tencent|facebook|meta platforms|cloudflare|fastly|vultr|choopa|leaseweb|scaleway|contabo|m247|datacamp/i;
function eRobo(req, b) {
  const ua = req.headers.get('user-agent') || '';
  const rede = (req.cf && req.cf.asOrganization) || '';
  return !!(b.w || !ua || UA_ROBO.test(ua) || REDE_SERVIDOR.test(rede));
}
function registro(req, b, tipo, pagina, origem, robo) {
  const ua = req.headers.get('user-agent') || '';
  const nav = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : (ua.slice(0, 30) || '?');
  const so = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '?';
  return { quando: new Date().toISOString(), tipo, pagina, origem, pais: (req.cf && req.cf.country) || '?', rede: ((req.cf && req.cf.asOrganization) || '?').slice(0, 40), nav: `${nav}/${so}`, robo: robo ? 1 : 0 };
}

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

async function soma(env, chaves, log) {
  await contador(env).fetch('https://contador/soma', { method: 'POST', body: JSON.stringify({ chaves, log }) });
}

export class Contador {
  constructor(state, env) {
    this.sql = state.storage.sql;
    state.blockConcurrencyWhile(async () => {
      this.sql.exec('CREATE TABLE IF NOT EXISTS k (chave TEXT PRIMARY KEY, n INTEGER NOT NULL)');
      this.sql.exec('CREATE TABLE IF NOT EXISTS meta (nome TEXT PRIMARY KEY, valor TEXT)');
      this.sql.exec('CREATE TABLE IF NOT EXISTS log (id INTEGER PRIMARY KEY AUTOINCREMENT, quando TEXT, tipo TEXT, pagina TEXT, origem TEXT, pais TEXT, rede TEXT, nav TEXT, robo INTEGER)');
      // efetivações no FlowDesk: só o nível e quando (nada de nome); efet_vez evita contar duas vezes a mesma pessoa no mesmo dia
      this.sql.exec('CREATE TABLE IF NOT EXISTS efet (id INTEGER PRIMARY KEY AUTOINCREMENT, quando TEXT NOT NULL, nivel TEXT NOT NULL)');
      this.sql.exec('CREATE TABLE IF NOT EXISTS efet_vez (h TEXT PRIMARY KEY, dia TEXT NOT NULL)');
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
      // 15 e 16/12: as visitas pelos links dos shorts antigos foram robôs lendo os links novos das descrições
      // (shorts com 1 visualização na vida "mandaram" 3 visitas, e o canal tem 1 inscrito); passam pra robôs
      if (!this.sql.exec("SELECT 1 FROM meta WHERE nome = 'robos_1516'").toArray().length) {
        for (const { chave, n } of this.sql.exec("SELECT chave, n FROM k WHERE chave LIKE 'o|2026-12-15|yt-viniqa_lote%' OR chave LIKE 'o|2026-12-16|yt-viniqa_lote%'").toArray()) {
          this.sql.exec('INSERT INTO k (chave, n) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET n = n + excluded.n', 'r' + chave.slice(1), n);
          this.sql.exec('DELETE FROM k WHERE chave = ?', chave);
        }
        this.sql.exec("INSERT INTO meta (nome, valor) VALUES ('robos_1516', ?)", new Date().toISOString());
      }
      // 17/12: as visitas "do YouTube" chegaram no mesmo minuto em que o vídeo foi publicado (12h e 19h), com o vídeo ainda com 0 visualizações: robô
      if (!this.sql.exec("SELECT 1 FROM meta WHERE nome = 'robos_1712'").toArray().length) {
        let tirou = 0;
        for (const { chave, n } of this.sql.exec("SELECT chave, n FROM k WHERE chave LIKE 'o|2026-12-17|yt-viniqa_%'").toArray()) {
          this.sql.exec('INSERT INTO k (chave, n) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET n = n + excluded.n', 'r' + chave.slice(1), n);
          this.sql.exec('DELETE FROM k WHERE chave = ?', chave); tirou += n;
        }
        if (tirou) this.sql.exec("UPDATE k SET n = MAX(0, n - ?) WHERE chave = 'd|2026-12-17|/flowdesk/vida-de-qa/'", tirou);
        this.sql.exec("UPDATE log SET robo = 1 WHERE origem LIKE 'yt-viniqa_%' AND quando LIKE '2026-12-17%'");
        this.sql.exec("INSERT INTO meta (nome, valor) VALUES ('robos_1712', ?)", new Date().toISOString());
      }
    });
  }

  async fetch(req) {
    const u = new URL(req.url);
    if (u.pathname === '/soma') {
      const { chaves, log } = await req.json();
      for (const c of chaves || []) this.sql.exec('INSERT INTO k (chave, n) VALUES (?, 1) ON CONFLICT(chave) DO UPDATE SET n = n + 1', String(c).slice(0, 120));
      if (log) {
        this.sql.exec('INSERT INTO log (quando, tipo, pagina, origem, pais, rede, nav, robo) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', log.quando, log.tipo, log.pagina, log.origem, log.pais, log.rede, log.nav, log.robo);
        this.sql.exec('DELETE FROM log WHERE id <= (SELECT MAX(id) - 300 FROM log)');
      }
      return new Response('ok');
    }
    if (u.pathname === '/efet') {
      const { nivel, h, dia } = await req.json();
      this.sql.exec('DELETE FROM efet_vez WHERE dia < ?', dia.slice(0, 8) + '00');
      if (this.sql.exec('SELECT 1 FROM efet_vez WHERE h = ?', h).toArray().length) return new Response('repetida');
      this.sql.exec('INSERT INTO efet_vez (h, dia) VALUES (?, ?)', h, dia);
      this.sql.exec('INSERT INTO efet (quando, nivel) VALUES (?, ?)', new Date().toISOString(), nivel);
      return new Response('ok');
    }
    // efetivações de antes do contador existir (17/12): vêm com a data de verdade, tiradas do progresso salvo na nuvem; repetir não duplica
    if (u.pathname === '/efet-importa') {
      const { itens = [] } = await req.json(); let novos = 0, ja = 0; const ag = new Date().toISOString();
      for (const x of itens) {
        const n = x.nivel === 'junior' || x.nivel === 'pleno' ? x.nivel : null, q = /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(x.quando || '') ? x.quando : null;
        if (!n || !q || q > ag) continue;
        if (this.sql.exec('SELECT 1 FROM efet WHERE quando = ? AND nivel = ?', q, n).toArray().length) { ja++; continue; }
        this.sql.exec('INSERT INTO efet (quando, nivel) VALUES (?, ?)', q, n); novos++;
      }
      return Response.json({ ok: true, novos, ja });
    }
    if (u.pathname === '/efet-lista') {
      const desde = new Date(Date.now() - 30 * 864e5).toISOString(), mes = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 7);
      const ultimas = this.sql.exec('SELECT quando, nivel FROM efet WHERE quando >= ? ORDER BY quando DESC LIMIT 15', desde).toArray();
      const conta = (onde, ...v) => Object.fromEntries(['junior', 'pleno'].map((n) => [n, this.sql.exec(`SELECT COUNT(*) AS n FROM efet WHERE nivel = ?${onde}`, n, ...v).one().n]));
      // o mês conta no horário de Brasília
      return Response.json({ ultimas, mes, no_mes: conta(" AND substr(datetime(quando, '-3 hours'), 1, 7) = ?", mes), total: conta('') });
    }
    if (u.pathname === '/tudo') return Response.json(this.sql.exec('SELECT chave, n FROM k').toArray());
    if (u.pathname === '/ultimas') return Response.json(this.sql.exec('SELECT quando, tipo, pagina, origem, pais, rede, nav, robo FROM log ORDER BY id DESC LIMIT 60').toArray());
    return new Response('?', { status: 404 });
  }
}

async function corpo(req) {
  try { return JSON.parse(await req.text()); } catch (e) { return {}; }
}

async function resumo(env) {
  const dias = {}, origens = {}, paginas = {}, cursos = {}, origem_cliques = {}, robos = {}, efetivacoes = {}, sala = {}, sala_origem = {};
  const detalhe = {};  // dia -> {origem: n, 'página X': n}
  const linhas = await (await contador(env).fetch('https://contador/tudo')).json();
  for (const { chave, n } of linhas) {
    const [tipo, dia, nome] = chave.split('|');
    // o dia conta pelas origens: cada visita soma 1 em exatamente uma origem
    // (as páginas de 15 e 16/12 ficaram com menos, do tempo em que o KV perdia contagem)
    if (tipo === 'd') paginas[nome] = (paginas[nome] || 0) + n;
    if (tipo === 'd' || tipo === 'o') { const k = tipo === 'd' ? 'página ' + nome : 'origem ' + nome; detalhe[dia] = detalhe[dia] || {}; detalhe[dia][k] = (detalhe[dia][k] || 0) + n; }
    if (tipo === 'o') { dias[dia] = (dias[dia] || 0) + n; origens[nome] = (origens[nome] || 0) + n; }
    if (tipo === 'c') cursos[nome] = (cursos[nome] || 0) + n;
    if (tipo === 'x') origem_cliques[nome] = (origem_cliques[nome] || 0) + n;
    if (tipo === 'r') robos[nome] = (robos[nome] || 0) + n;
    if (tipo === 'e') efetivacoes[nome] = (efetivacoes[nome] || 0) + n;
    if (tipo === 's') sala[nome] = (sala[nome] || 0) + n;
    if (tipo === 'so') sala_origem[nome] = (sala_origem[nome] || 0) + n;
  }
  const ultimas = await (await contador(env).fetch('https://contador/ultimas')).json();
  const total = Object.values(dias).reduce((a, b) => a + b, 0);
  const cliques = Object.values(cursos).reduce((a, b) => a + b, 0);
  const robos_total = Object.values(robos).reduce((a, b) => a + b, 0);
  return { total, cliques_udemy: cliques, por_dia: dias, de_onde_veio: origens, cliques_por_curso: cursos, cliques_por_origem: origem_cliques, paginas, robos_total, robos_por_origem: robos, efetivacoes, sala, sala_origem, ultimas, detalhe_por_dia: detalhe };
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
<div class="k"><div><b>${r.total}</b><span>visitas de gente</span></div><div><b>${r.cliques_udemy}</b><span>cliques pra Udemy</span></div><div><b>${r.robos_total}</b><span>robôs (não contam)</span></div></div>
${tabela('De onde veio quem visitou', r.de_onde_veio, nomeOrigem)}
${tabela('Em qual curso clicaram', r.cliques_por_curso, x => ({ 'vida-de-qa': 'Vida de QA', cypress: 'Cypress para Leigos', playwright: 'Playwright para Leigos' }[x] || x), 'Ninguém clicou num curso ainda.')}
${tabela('De onde veio quem clicou pra Udemy', r.cliques_por_origem, nomeOrigem, 'Ninguém clicou num curso ainda.')}
${tabela('Robôs (não entram nas contas acima)', r.robos_por_origem, nomeOrigem, 'Nenhum robô.')}
<section><h2>Últimas visitas</h2>${(r.ultimas || []).length ? `<table>${r.ultimas.slice(0, 30).map(v => `<tr><td>${v.quando.slice(8, 10)}/${v.quando.slice(5, 7)} ${v.quando.slice(11, 16)}</td><td>${v.tipo}${v.pagina ? ' ' + v.pagina.replace('/flowdesk/vida-de-qa', '') : ''}</td><td>${nomeOrigem(v.origem)}</td><td>${v.pais} · ${v.nav}</td><td>${v.robo ? 'robô' : 'gente'}</td></tr>`).join('')}</table>` : '<p class="v">Nada ainda.</p>'}</section>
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
      const d = hoje(); const robo = eRobo(req, b);
      await soma(env, robo ? [`r|${d}|${r}`] : [`d|${d}|${p}`, `o|${d}|${r}`], registro(req, b, 'visita', p, r, robo));
      return new Response('ok', { headers: h });
    }
    if (u.pathname === '/c' && req.method === 'POST') {
      const b = await corpo(req);
      const c = limpa(b.c, 30);
      if (!['vida-de-qa', 'cypress', 'playwright'].includes(c)) return new Response('?', { status: 400, headers: h });
      const r = limpa(b.r, 40) || 'direto';
      const d = hoje(); const robo = eRobo(req, b);
      await soma(env, robo ? [`rc|${d}|${c}`] : [`c|${d}|${c}`, `x|${d}|${r}`], registro(req, b, 'clique ' + c, '', r, robo));
      return new Response('ok', { headers: h });
    }
    // Ache o bug: alguém terminou, compartilhou, desafiou um amigo ou baixou o cartão (só a ação e o número do desafio)
    if (u.pathname === '/j' && req.method === 'POST') {
      const b = await corpo(req);
      const a = ['fim', 'linkedin', 'amigo', 'baixou', 'lista'].includes(b.a) ? b.a : null, n = Math.max(0, Math.min(999, parseInt(b.n, 10) || 0));
      if (!a) return new Response('?', { status: 400, headers: h });
      const d = hoje(); const robo = eRobo(req, b);
      await soma(env, robo ? [`rj|${d}|${a}`] : [`j|${d}|${a}`, `j|${d}|${a}-${n}`], registro(req, b, 'ache-o-bug ' + a + ' ' + n, '', '', robo));
      return new Response('ok', { headers: h });
    }
    // Sala de Prova: alguém começou, entregou, passou, gabaritou ou girou a roleta (só a ação e de onde veio)
    if (u.pathname === '/s' && req.method === 'POST') {
      const b = await corpo(req);
      const a = ['comecou', 'entregou', 'passou', 'gabaritou', 'girou'].includes(b.a) ? b.a : null;
      if (!a) return new Response('?', { status: 400, headers: h });
      const r = limpa(b.r, 40) || 'direto';
      const d = hoje(); const robo = eRobo(req, b);
      await soma(env, robo ? [`rs|${d}|${a}`] : [`s|${d}|${a}`, `so|${d}|${a} ${r}`], registro(req, b, 'sala ' + a, '', r, robo));
      return new Response('ok', { headers: h });
    }
    if (u.pathname === '/e' && req.method === 'POST') {
      const b = await corpo(req);
      const n = b.n === 'junior' || b.n === 'pleno' ? b.n : null;
      if (!n) return new Response('?', { status: 400, headers: h });
      const d = hoje(); const robo = eRobo(req, b);
      if (robo) { await soma(env, [`re|${d}|${n}`], registro(req, b, 'efetivação ' + n, '', '', true)); return new Response('ok', { headers: h }); }
      const ip = req.headers.get('cf-connecting-ip') || 'x';
      const hh = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${ip}|${d}|${n}`)))].map((x) => x.toString(16).padStart(2, '0')).join('');
      const nova = (await (await contador(env).fetch('https://contador/efet', { method: 'POST', body: JSON.stringify({ nivel: n, h: hh, dia: d }) })).text()) === 'ok';
      if (nova) await soma(env, [`e|${d}|${n}`], registro(req, b, 'efetivação ' + n, '', '', false));
      return new Response('ok', { headers: h });
    }
    if (u.pathname === '/admin/efet-importa' && req.method === 'POST') {
      if (!env.ADMIN || req.headers.get('x-k') !== env.ADMIN) return new Response('senha errada', { status: 403, headers: h });
      const r = await (await contador(env).fetch('https://contador/efet-importa', { method: 'POST', body: await req.text() })).text();
      return new Response(r, { headers: { ...h, 'Content-Type': 'application/json; charset=utf-8' } });
    }
    if (u.pathname === '/efetivacoes' && req.method === 'GET') {
      const r = await (await contador(env).fetch('https://contador/efet-lista')).text();
      return new Response(r, { headers: { ...h, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60' } });
    }
    // números de um período (pro relatório semanal que o worker da caça aos bugs manda por email)
    if (u.pathname === '/semana' && req.method === 'GET') {
      if (!env.ADMIN || u.searchParams.get('k') !== env.ADMIN) return new Response('senha errada', { status: 403, headers: h });
      const de = (u.searchParams.get('de') || '').slice(0, 10), ate = (u.searchParams.get('ate') || '').slice(0, 10);
      const s = { visitas: 0, robos: 0, origens: {}, paginas: {}, cliques: {}, cliques_origem: {}, efetivacoes: {}, por_dia: {}, jogo: {}, sala: {} };
      const mais = (o, k, n) => { o[k] = (o[k] || 0) + n; };
      for (const { chave, n } of await (await contador(env).fetch('https://contador/tudo')).json()) {
        const [tipo, dia, nome] = chave.split('|');
        if (!dia || dia < de || dia > ate) continue;
        if (tipo === 'o') { s.visitas += n; mais(s.origens, nome, n); mais(s.por_dia, dia, n); }
        else if (tipo === 'd') mais(s.paginas, nome, n);
        else if (tipo === 'c') mais(s.cliques, nome, n);
        else if (tipo === 'x') mais(s.cliques_origem, nome, n);
        else if (tipo === 'e') mais(s.efetivacoes, nome, n);
        else if (tipo === 'j') mais(s.jogo, nome, n);
        else if (tipo === 's') mais(s.sala, nome, n);
        else if (tipo === 'r' || tipo === 'rc' || tipo === 're' || tipo === 'rj' || tipo === 'rs') s.robos += n;
      }
      return new Response(JSON.stringify(s), { headers: { ...h, 'Content-Type': 'application/json; charset=utf-8' } });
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
