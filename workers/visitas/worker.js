// Contador de visitas do site dos cursos (tsvini.github.io/flowdesk/vida-de-qa/).
// Sem cookie e sem dado pessoal: guarda só o dia, a página e de qual site a pessoa veio.
// POST /v  {p: caminho da página, r: site de onde veio}   -> conta +1
// GET  /resumo?k=SENHA                                     -> visitas dos últimos 30 dias
const hoje = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);  // dia no horário de Brasília

function cors(env) {
  return { 'Access-Control-Allow-Origin': env.ORIGEM, 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
}

function limpa(s, max) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9./_-]/g, '').slice(0, max);
}

async function soma(env, chave) {
  const n = parseInt((await env.VISITAS.get(chave)) || '0', 10) + 1;
  await env.VISITAS.put(chave, String(n), { expirationTtl: 60 * 60 * 24 * 120 });
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url); const h = cors(env);
    if (req.method === 'OPTIONS') return new Response(null, { headers: h });
    if (u.pathname === '/v' && req.method === 'POST') {
      let b = {};
      try { b = await req.json(); } catch (e) { }
      const p = limpa(b.p, 60) || '/';
      const r = limpa(b.r, 40) || 'direto';
      const d = hoje();
      await soma(env, `d|${d}|${p}`);
      await soma(env, `o|${d}|${r}`);
      return new Response('ok', { headers: h });
    }
    if (u.pathname === '/resumo' && req.method === 'GET') {
      if (!env.ADMIN || u.searchParams.get('k') !== env.ADMIN) return new Response('senha errada', { status: 403, headers: h });
      const dias = {}, origens = {}, paginas = {};
      let cursor;
      do {
        const l = await env.VISITAS.list({ cursor });
        for (const k of l.keys) {
          const [tipo, dia, nome] = k.name.split('|');
          const n = parseInt((await env.VISITAS.get(k.name)) || '0', 10);
          if (tipo === 'd') { dias[dia] = (dias[dia] || 0) + n; paginas[nome] = (paginas[nome] || 0) + n; }
          if (tipo === 'o') origens[nome] = (origens[nome] || 0) + n;
        }
        cursor = l.list_complete ? null : l.cursor;
      } while (cursor);
      const total = Object.values(dias).reduce((a, b) => a + b, 0);
      return new Response(JSON.stringify({ total, por_dia: dias, de_onde_veio: origens, paginas }, null, 1),
        { headers: { ...h, 'Content-Type': 'application/json; charset=utf-8' } });
    }
    return new Response('visitas', { headers: h });
  },
};
