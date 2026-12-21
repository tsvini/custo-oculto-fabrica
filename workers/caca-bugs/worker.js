// Caça aos bugs do FlowDesk: recebe os reports, guarda e mostra o placar.
// São 3 temporadas. A próxima abre sozinha quando os 3 bugs da atual têm ganhador.
// Rotas: POST /envio · GET /placar · GET /recibo?id= · GET /admin?k=SENHA[&t=T1] · POST /admin/decidir
const J = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', ...h } });
const TOTAL = 3;
const atual = async (env) => Math.min(TOTAL, +(await env.CACA.get('atual')) || 1);
const nomeT = (n) => `T${n}`;
// prova automática: o FlowDesk registra no navegador do aluno quando o bug aconteceu de verdade
const _h = (s) => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };
const SAL = ['fl', '0w', 'd3', 'sk'].join('') + String.fromCharCode(81) + 6 * 7;
// o report também precisa mostrar que a pessoa entendeu o bug (uma palavra-chave nos passos ou no obtido)
const PISTAS = { T1: { 1: ['remov'], 2: ['filtr'], 3: ['espa'] }, T2: { 1: ['80'], 2: ['edit'], 3: ['espa'] }, T3: { 1: ['fechad'], 2: ['falh', 'passou'], 3: ['espa'] } };
function provaValida(t, bug, pv, e) {
  if (!pv || +pv.t !== +t.slice(1) || +pv.n !== bug) return false;
  const q = +pv.q, agora = Date.now();
  if (!(q > agora - 7 * 864e5 && q <= agora + 6e4)) return false;
  if (pv.tk !== _h(`${pv.t}|${pv.n}|${q}|${SAL}`)) return false;
  const txt = (e.passos + ' ' + e.obtido).toLowerCase();
  return (PISTAS[t]?.[bug] || []).some((p) => txt.includes(p));
}
// aprova um envio: entra no placar se o bug ainda não tem dono, e abre a próxima temporada quando fecha os 3
async function aprova(env, t, e) {
  e.estado = 'aprovado';
  const p = (await env.CACA.get(`placar:${t}`, 'json')) || {};
  if (!p[e.bug]) {
    e.codigo = 'VQA-' + crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase();
    p[e.bug] = { nome: curto(e.nome), quando: e.quando, id: e.id, codigo: e.codigo }; await env.CACA.put(`placar:${t}`, JSON.stringify(p));
    const n = await atual(env);
    if (t === nomeT(n) && [1, 2, 3].every((b) => p[b]) && n < TOTAL) await env.CACA.put('atual', String(n + 1));
  }
}
const limpa = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const curto = (nome) => { const p = nome.split(/\s+/).filter(Boolean); return p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : p[0] || 'Aluno'; };

const bugsDe = (p) => [1, 2, 3].map((n) => (p[n] ? { n, ganhador: p[n].nome, quando: p[n].quando } : { n, ganhador: null }));
async function placar(env, t) {
  const n = await atual(env), tt = t || nomeT(n);
  const p = (await env.CACA.get(`placar:${tt}`, 'json')) || {};
  const linha = (await env.CACA.get(`linha:${tt}`, 'json')) || [];
  const hall = [];
  for (let i = 1; i <= TOTAL; i++) { const pi = (await env.CACA.get(`placar:${nomeT(i)}`, 'json')) || {}; hall.push({ temporada: i, bugs: bugsDe(pi) }); }
  const fimTudo = hall[TOTAL - 1].bugs.every((b) => b.ganhador);
  return { temporada: n, total: TOTAL, bugs: bugsDe(p), encerrada: fimTudo, envios: linha.slice(-40), hall };
}
// linha do tempo pública: quem mandou e quando (sem o conteúdo do report)
async function marcaLinha(env, t, e) {
  const l = (await env.CACA.get(`linha:${t}`, 'json')) || [];
  const i = l.findIndex((x) => x.recibo === e.id.slice(-8));
  const item = { recibo: e.id.slice(-8), nome: curto(e.nome), bug: e.bug, quando: e.quando, estado: e.estado };
  if (i >= 0) l[i] = item; else l.push(item);
  await env.CACA.put(`linha:${t}`, JSON.stringify(l.slice(-200)));
}


// ---------- bugs de verdade (fora do bestiário) ----------
// o aluno relata, o relato vai pro email do professor, e o que for confirmado entra no mural público
// (só o título que o professor escreve, a data e o nome curto de quem escolheu aparecer)
const MURAL = 'mural:real';
const hashReal = async (id) => { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('fdreal|' + id)); return [...new Uint8Array(b)].slice(0, 8).map((x) => x.toString(16).padStart(2, '0')).join(''); };
const muralDe = async (env) => (await env.CACA.get(MURAL, 'json')) || [];
const dataBR = (iso) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
const assunto = (t) => { t = t.replace(/\s+/g, ' ').trim(); return t.length > 70 ? t.slice(0, 70).replace(/\s+\S*$/, '') + '…' : t; };
async function avisaProf(env, r, img) {
  if (!env.RESEND || !env.EMAIL_PROF) return 'sem-email';
  const txt = [`Relato de bug no FlowDesk (${dataBR(r.quando)})`, '', 'O que aconteceu:', r.texto, '', r.esperado ? `O que esperava:\n${r.esperado}\n` : '',
    `Página: ${r.pagina || '-'}`, `Sprint: ${r.sprint || '-'} · modo: ${r.modo || '-'}`, `Navegador: ${r.navegador || '-'}`,
    `Mural: ${r.mostrar ? `pode aparecer como "${curto(r.nome)}"` : `prefere aparecer só pelo ID #${r.idpub || (await hashReal(r.id)).slice(0, 6).toUpperCase()}`}`, `Email do aluno: ${r.contato || 'não informou'}`, `Relato: ${r.id}`, img ? 'Print em anexo.' : 'Sem print.',
    '', r.contato ? 'Pra responder, é só responder este email: a resposta vai direto pro aluno.' : ''].join('\n');
  try {
    const resp = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${env.RESEND}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: 'FlowDesk <onboarding@resend.dev>', to: [env.EMAIL_PROF], ...(r.contato ? { reply_to: r.contato } : {}), subject: `[FlowDesk] Bug relatado: ${assunto(r.texto)}`, text: txt,
        ...(img ? { attachments: [{ filename: `print-${r.id.slice(-8)}.jpg`, content: img.split(',')[1] }] } : {}) }) });
    return resp.ok ? 'ok' : 'erro ' + resp.status;
  } catch (x) { return 'erro'; }
}
// ---------- aviso de aluno novo na Udemy: o cron confere a cada 10 minutos e manda email quando muda ----------
const NOMES_UDEMY = { 7382571: 'Cypress para Leigos', 7408981: 'Playwright para Leigos', 7473799: 'Vida de QA' };
async function vendasUdemy(env) {
  if (!env.UDEMY) return { ok: false, erro: 'sem-token' };
  let j = null, st = 0;
  try {
    const r = await fetch('https://www.udemy.com/instructor-api/v1/taught-courses/courses/?fields[course]=title,num_subscribers&page_size=50', { headers: { authorization: `bearer ${env.UDEMY}`, accept: 'application/json', 'user-agent': 'flowdesk-avisos' } });
    st = r.status; j = r.ok ? await r.json().catch(() => null) : null;
  } catch (x) { st = -1; }
  const lista = j && Array.isArray(j.results) ? j.results.filter((c) => typeof c.num_subscribers === 'number') : null;
  if (!lista || !lista.length) {
    const err = { quando: new Date().toISOString(), status: st, campos: j && Array.isArray(j.results) && j.results[0] ? Object.keys(j.results[0]) : null };
    await env.CACA.put('vendas:erro', JSON.stringify(err), { expirationTtl: 7 * 86400 });
    return { ok: false, erro: 'udemy', ...err };
  }
  const antes = await env.CACA.get('vendas:cursos', 'json'), agora = {};
  for (const c of lista) agora[c.id] = { t: NOMES_UDEMY[c.id] || c.title, n: c.num_subscribers };
  const mud = antes ? lista.filter((c) => antes[c.id] && antes[c.id].n !== c.num_subscribers).map((c) => ({ nome: agora[c.id].t, de: antes[c.id].n, para: c.num_subscribers })) : [];
  // curso novo (ex.: o Vida de QA 2 quando sair) entra sem aviso e passa a ser acompanhado
  if (!antes || mud.length || lista.some((c) => !antes[c.id])) await env.CACA.put('vendas:cursos', JSON.stringify(agora));
  const aviso = mud.length ? await avisaVenda(env, mud, agora) : null;
  return { ok: true, primeira: !antes, mudou: mud, aviso, cursos: lista.map((c) => ({ nome: agora[c.id].t, alunos: c.num_subscribers })) };
}
async function avisaVenda(env, mud, agora) {
  if (!env.RESEND || !env.EMAIL_PROF) return 'sem-email';
  const mais = mud.filter((m) => m.para > m.de), menos = mud.filter((m) => m.para < m.de), novos = mais.reduce((s, m) => s + m.para - m.de, 0);
  const linha = (m) => `${m.nome}: ${m.para > m.de ? '+' : ''}${m.para - m.de} (${m.de} → ${m.para} alunos)`;
  const assuntoV = mais.length ? (novos === 1 ? `[Udemy] Aluno novo no ${mais[0].nome}` : `[Udemy] ${novos} alunos novos: ${mais.map((m) => m.nome).join(', ')}`) : `[Udemy] ${menos.map((m) => m.nome).join(', ')}: saiu um aluno`;
  const total = Object.values(agora).reduce((s, c) => s + c.n, 0);
  const txt = [...mais.map(linha), ...menos.map((m) => `${linha(m)}: reembolso ou saída`), '', `Total nos seus cursos: ${total} alunos.`, '',
    'Entra aqui quem comprou, quem usou cupom e quem faz pelo plano da Udemy. O valor de cada venda está no relatório de receita:', 'https://www.udemy.com/instructor/performance/revenue/'].join('\n');
  try {
    const resp = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${env.RESEND}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: 'Seus cursos <onboarding@resend.dev>', to: [env.EMAIL_PROF], subject: assuntoV, text: txt }) });
    return resp.ok ? 'ok' : 'erro ' + resp.status;
  } catch (x) { return 'erro'; }
}
async function decideReal(env, b) {
  const acao = b.acao, id = String(b.id || '').replace(/[^\w-]/g, '');
  if (acao === 'contar') {
    const l = await env.CACA.list({ prefix: 'real:' }), rs = (await Promise.all(l.keys.map((x) => env.CACA.get(x.name, 'json')))).filter(Boolean);
    const c = (e) => rs.filter((r) => r.estado === e).length;
    return { ok: true, pendentes: c('pendente'), confirmados: c('confirmado'), recusados: c('recusado'), no_mural: (await muralDe(env)).length };
  }
  if (acao === 'recusar') {
    const r = id && (await env.CACA.get(`real:${id}`, 'json')); if (!r) return { ok: false, erro: 'relato não encontrado' };
    r.estado = 'recusado'; await env.CACA.put(`real:${id}`, JSON.stringify(r)); return { ok: true, estado: r.estado };
  }
  if (acao === 'confirmar' || acao === 'adicionar') {
    const titulo = limpa(b.titulo, 120); if (titulo.length < 8) return { ok: false, erro: 'falta o título público do bug' };
    const r = acao === 'confirmar' ? id && (await env.CACA.get(`real:${id}`, 'json')) : null;
    if (acao === 'confirmar' && !r) return { ok: false, erro: 'relato não encontrado' };
    const m = await muralDe(env), h = r ? await hashReal(r.id) : 'm' + crypto.randomUUID().replace(/-/g, '').slice(0, 15);
    // nome só de quem escolheu aparecer: no relato pelo formulário, ou com autorização dada fora dele (adicionar)
    const nome = r ? (r.mostrar ? curto(r.nome) : null) : (limpa(b.nome, 60) ? curto(limpa(b.nome, 60)) : null);
    const quando = r ? r.quando : (/^\d{4}-\d\d-\d\d$/.test(b.quando || '') ? new Date(b.quando + 'T12:00:00-03:00').toISOString() : new Date().toISOString());
    const i = m.findIndex((x) => x.h === h), item = { h, titulo, quando, nome, id: (r && r.idpub) || h.replace(/^m/, '').slice(0, 6).toUpperCase() };
    if (i >= 0) m[i] = item; else m.push(item);
    await env.CACA.put(MURAL, JSON.stringify(m));
    if (r) { r.estado = 'confirmado'; r.titulo = titulo; await env.CACA.put(`real:${r.id}`, JSON.stringify(r)); }
    return { ok: true, estado: 'confirmado', no_mural: m.length };
  }
  if (acao === 'tirar') {  // tira do mural (ex.: a pessoa pediu): usa o h que aparece no /mural
    const m = (await muralDe(env)).filter((x) => x.h !== String(b.h || '')); await env.CACA.put(MURAL, JSON.stringify(m)); return { ok: true, no_mural: m.length };
  }
  if (acao === 'anonimo') {  // a pessoa pediu pra tirar o nome: o bug fica, o nome sai
    const m = await muralDe(env); m.forEach((x) => { if (x.h === String(b.h || '')) x.nome = null; }); await env.CACA.put(MURAL, JSON.stringify(m)); return { ok: true };
  }
  return { ok: false, erro: 'ação inválida' };
}

export default {
  async scheduled(ev, env, ctx) { ctx.waitUntil(vendasUdemy(env)); },
  async fetch(req, env) {
    const url = new URL(req.url), cors = { 'access-control-allow-origin': env.ORIGEM, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST' };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });

    if (url.pathname === '/placar' && req.method === 'GET') {
      return J(await placar(env), 200, { ...cors, 'cache-control': 'public, max-age=20' });
    }

    if (url.pathname === '/envio' && req.method === 'POST') {
      const ip = req.headers.get('cf-connecting-ip') || 'x';
      const chaveIp = `ip:${ip}`;
      if (await env.CACA.get(chaveIp)) return J({ ok: false, erro: 'Calma: espere um minuto antes de mandar outro.' }, 429, cors);
      let b; try { b = await req.json(); } catch { return J({ ok: false, erro: 'Envio inválido.' }, 400, cors); }
      const e = { nome: limpa(b.nome, 60), bug: +b.bug, passos: limpa(b.passos, 2000), esperado: limpa(b.esperado, 500), obtido: limpa(b.obtido, 500), evidencia: limpa(b.evidencia, 300), ambiente: limpa(b.ambiente, 200) };
      if (!e.nome || ![1, 2, 3].includes(e.bug) || e.passos.length < 15 || !e.esperado || !e.obtido) return J({ ok: false, erro: 'Preencha nome, passos, esperado e obtido.' }, 400, cors);
      const n = await atual(env), t = nomeT(n), id = `${n}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
      if ((await placar(env)).encerrada) return J({ ok: false, erro: 'A caça terminou. Obrigado por participar!' }, 400, cors);
      const novo = { ...e, id, t, quando: new Date().toISOString(), estado: 'pendente' };
      // só vale com prova do FlowDesk + report que explica o bug. Sem isso, não entra.
      if (provaValida(t, e.bug, b.prova, e)) { novo.auto = true; await aprova(env, t, novo); }
      else { novo.estado = 'recusado'; novo.motivo = 'sem prova'; }
      await env.CACA.put(`envio:${t}:${id}`, JSON.stringify(novo));
      await env.CACA.put(chaveIp, '1', { expirationTtl: 60 });
      if (novo.estado !== 'recusado') await marcaLinha(env, t, novo);
      if (novo.estado === 'recusado') return J({ ok: false, recusado: true, recibo: id.slice(-8), erro: 'Não deu pra confirmar esse bug. Reproduza ele no FlowDesk, neste mesmo navegador, e explique nos passos o que você fez.' }, 200, cors);
      return J({ ok: true, id, recibo: id.slice(-8), quando: novo.quando, estado: novo.estado, ganhou: !!novo.codigo, codigo: novo.codigo || null }, 200, cors);
    }

    // o aluno confere o próprio envio pelo id completo (só ele tem): mostra o estado e, se ganhou, o código de vitória
    if (url.pathname === '/recibo' && req.method === 'GET') {
      const id = (url.searchParams.get('id') || '').replace(/[^\w-]/g, ''), t = nomeT(+id.split('-')[0] || 1);
      const e = id && (await env.CACA.get(`envio:${t}:${id}`, 'json'));
      if (!e) return J({ ok: false }, 404, cors);
      return J({ ok: true, estado: e.estado, bug: e.bug, ganhou: !!e.codigo, codigo: e.codigo || null }, 200, cors);
    }


    // ---------- bugs de verdade ----------
    if (url.pathname === '/mural' && req.method === 'GET') {
      const m = (await muralDe(env)).slice().sort((a, b) => b.quando.localeCompare(a.quando));
      return J({ ok: true, bugs: m }, 200, { ...cors, 'cache-control': 'public, max-age=60' });
    }
    if (url.pathname === '/real' && req.method === 'POST') {
      const ip = req.headers.get('cf-connecting-ip') || 'x';
      if (await env.CACA.get(`realip:${ip}`)) return J({ ok: false, erro: 'Calma: espere um minuto antes de mandar outro relato.' }, 429, cors);
      let b; try { b = await req.json(); } catch { return J({ ok: false, erro: 'Envio inválido.' }, 400, cors); }
      const id = String(b.id || '');
      if (!/^[a-z0-9-]{16,48}$/.test(id)) return J({ ok: false, erro: 'Envio inválido.' }, 400, cors);
      if (await env.CACA.get(`real:${id}`)) return J({ ok: true, id, repetido: true }, 200, cors);
      const r = { id, texto: limpa(b.texto, 3000), esperado: limpa(b.esperado, 1000), pagina: limpa(b.pagina, 200), sprint: limpa(b.sprint, 10), modo: limpa(b.modo, 20),
        navegador: limpa(b.navegador, 160), nome: limpa(b.nome, 60), mostrar: b.mostrar === true && !!limpa(b.nome, 60), quando: new Date().toISOString(), estado: 'pendente' };
      r.idpub = /^[A-F0-9]{6}$/.test(String(b.idpub || '')) ? String(b.idpub) : '';
      const contato = limpa(b.contato, 120); r.contato = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(contato) ? contato : '';
      if (r.texto.length < 20) return J({ ok: false, erro: 'Conte o que aconteceu com um pouco mais de detalhe.' }, 400, cors);
      const img = typeof b.print === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.print) && b.print.length <= 900000 ? b.print : '';
      r.print = !!img;
      await env.CACA.put(`real:${id}`, JSON.stringify(r));
      if (img) await env.CACA.put(`realimg:${id}`, img);
      await env.CACA.put(`realip:${ip}`, '1', { expirationTtl: 60 });
      r.aviso = await avisaProf(env, r, img); await env.CACA.put(`real:${id}`, JSON.stringify(r));
      return J({ ok: true, id, quando: r.quando }, 200, cors);
    }
    if (url.pathname === '/real/estado' && req.method === 'GET') {
      const ids = (url.searchParams.get('ids') || '').split(',').map((x) => x.replace(/[^\w-]/g, '')).filter(Boolean).slice(0, 20);
      const out = {};
      for (const id of ids) { const r = await env.CACA.get(`real:${id}`, 'json'); if (r) out[id] = { estado: r.estado, titulo: r.estado === 'confirmado' ? r.titulo : undefined }; }
      return J({ ok: true, relatos: out }, 200, cors);
    }

    // ---------- painel do professor ----------
    const k = url.searchParams.get('k') || req.headers.get('x-k') || '';
    if (url.pathname.startsWith('/admin')) {
      if (!env.ADMIN || k !== env.ADMIN) return new Response('Não autorizado', { status: 401 });

      // relatos de bugs de verdade: a ação vem do workflow (cabeçalho com a senha) ou do formulário desta página
      if (url.pathname === '/admin/vendas') return J(await vendasUdemy(env));
      if (url.pathname === '/admin/vendas/sonda') {
        const tenta = async (u, auth) => { try { const r = await fetch(u, { headers: { accept: 'application/json', 'user-agent': 'flowdesk-avisos', ...(auth ? { authorization: `bearer ${env.UDEMY}` } : {}) } }); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (x) { /* não é json */ } const o = j && (j.results ? j.results[0] : j); return { status: r.status, json: !!j, campos: o && typeof o === 'object' ? Object.keys(o).slice(0, 40) : null, alunos: o && o.num_subscribers }; } catch (x) { return { status: -1 }; } };
        return J({ ok: true, v1_all: await tenta('https://www.udemy.com/instructor-api/v1/taught-courses/courses/?fields[course]=@all', true),
          api2_publica: await tenta('https://www.udemy.com/api-2.0/courses/7473799/?fields[course]=title,num_subscribers', false),
          api2_token: await tenta('https://www.udemy.com/api-2.0/courses/7473799/?fields[course]=title,num_subscribers', true) });
      }
      if (url.pathname === '/admin/real/api' && req.method === 'POST') { let b = {}; try { b = await req.json(); } catch { /* vazio */ } return J(await decideReal(env, b)); }
      if (url.pathname === '/admin/real/img') { const img = await env.CACA.get(`realimg:${(url.searchParams.get('id') || '').replace(/[^\w-]/g, '')}`); if (!img) return new Response('sem print', { status: 404 }); const bin = Uint8Array.from(atob(img.split(',')[1]), (c) => c.charCodeAt(0)); return new Response(bin, { headers: { 'content-type': 'image/jpeg' } }); }
      if (url.pathname === '/admin/real/decidir' && req.method === 'POST') { const f = await req.formData(); await decideReal(env, { acao: f.get('acao'), id: f.get('id'), titulo: f.get('titulo') }); return Response.redirect(`${url.origin}/admin/real?k=${encodeURIComponent(k)}`, 303); }
      if (url.pathname === '/admin/real') {
        const l = await env.CACA.list({ prefix: 'real:' }), rs = (await Promise.all(l.keys.map((x) => env.CACA.get(x.name, 'json')))).filter(Boolean).sort((a, b) => b.quando.localeCompare(a.quando));
        const kk = encodeURIComponent(k), m = await muralDe(env);
        const item = (r) => `<div class="e ${r.estado === 'confirmado' ? 'aprovado' : r.estado}"><div class="h">${dataBR(r.quando)} · <i>${r.estado}</i> · ${r.mostrar ? 'mural: ' + esc(curto(r.nome)) : 'mural: ID #' + esc(r.idpub || '')} · relato ${esc(r.id.slice(-8))}${r.aviso && r.aviso !== 'ok' ? ` · aviso por email: ${esc(r.aviso)}` : ''}${r.contato ? ` · <a style="color:#c4b5fd" href="mailto:${esc(r.contato)}?subject=${encodeURIComponent('Seu relato de bug no FlowDesk')}">responder ${esc(r.contato)}</a>` : ''}</div>
          <p><b>O que aconteceu</b><br>${esc(r.texto).replace(/\n/g, '<br>')}</p>${r.esperado ? `<p><b>Esperava:</b> ${esc(r.esperado)}</p>` : ''}<p class="h">Página ${esc(r.pagina || '-')} · Sprint ${esc(r.sprint || '-')} · ${esc(r.modo || '')} · ${esc(r.navegador || '')}</p>
          ${r.print ? `<a href="/admin/real/img?k=${kk}&id=${r.id}" target="_blank"><img src="/admin/real/img?k=${kk}&id=${r.id}" style="max-width:100%;border-radius:8px;border:1px solid #2a2c40"></a>` : ''}
          ${r.estado === 'confirmado' ? `<p><b>No mural:</b> ${esc(r.titulo || '')}</p>` : `<form method="post" action="/admin/real/decidir?k=${kk}"><input type="hidden" name="id" value="${r.id}"><input name="titulo" placeholder="Título público do bug (vai pro mural)" style="box-sizing:border-box;width:100%;padding:8px;border-radius:8px;border:1px solid #2a2c40;background:#0b0c12;color:#eee;margin:6px 0"><button name="acao" value="confirmar">Confirmar</button> <button name="acao" value="recusar" class="r">Não era bug</button></form>`}</div>`;
        return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bugs de verdade · FlowDesk</title>
<style>body{font-family:system-ui;background:#0b0c12;color:#eee;max-width:820px;margin:24px auto;padding:0 16px}.e{background:#14151f;border:1px solid #2a2c40;border-radius:12px;padding:14px 16px;margin:12px 0}.e.aprovado{border-color:#22c55e}.e.recusado{opacity:.5}.h{color:#a5a9bf;margin-bottom:6px}button{background:#7c3aed;color:#fff;border:0;border-radius:8px;padding:8px 14px;font-weight:700;cursor:pointer}button.r{background:#3a1218}</style>
<h1>Bugs de verdade</h1><p><a style="color:#c4b5fd" href="/admin?k=${kk}">← Caça aos bugs</a> · ${m.length} no mural</p>${rs.map(item).join('') || '<p>Nenhum relato ainda.</p>'}`, { headers: { 'content-type': 'text/html; charset=utf-8' } });
      }
      const t = /^T[1-3]$/.test(url.searchParams.get('t') || '') ? url.searchParams.get('t') : nomeT(await atual(env));
      if (url.pathname === '/admin/decidir' && req.method === 'POST') {
        const f = await req.formData(), chave = `envio:${t}:${f.get('id')}`, e = await env.CACA.get(chave, 'json');
        if (e) {
          const acao = f.get('acao');
          if (acao === 'aprovar') await aprova(env, t, e);
          else if (acao === 'revogar') {
            // tira o nome do placar (ex.: prova forjada): o bug volta a ficar livre
            const p = (await env.CACA.get(`placar:${t}`, 'json')) || {};
            if (p[e.bug] && p[e.bug].id === e.id) { delete p[e.bug]; await env.CACA.put(`placar:${t}`, JSON.stringify(p)); }
            e.estado = 'recusado'; delete e.codigo;
          } else e.estado = 'recusado';
          await env.CACA.put(chave, JSON.stringify(e));
          await marcaLinha(env, t, e);
        }
        return Response.redirect(`${url.origin}/admin?k=${encodeURIComponent(k)}&t=${t}`, 303);
      }
      const lista = await env.CACA.list({ prefix: `envio:${t}:` });
      const envios = (await Promise.all(lista.keys.map((x) => env.CACA.get(x.name, 'json')))).filter(Boolean).sort((a, b) => a.quando.localeCompare(b.quando));
      const p = await placar(env, t), na = await atual(env);
      const linha = (e) => `<div class="e ${e.estado}"><div class="h"><b>Bug #${e.bug}</b> · ${esc(e.nome)} · ${new Date(e.quando).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })} · <i>${e.estado}</i>${e.codigo ? ` · código <b>${e.codigo}</b>` : ''} · recibo ${e.id.slice(-8)}</div>
        <p><b>Passos</b><br>${esc(e.passos).replace(/\n/g, '<br>')}</p><p><b>Esperado:</b> ${esc(e.esperado)}</p><p><b>Obtido:</b> ${esc(e.obtido)}</p>${e.evidencia ? `<p><b>Evidência:</b> ${esc(e.evidencia)}</p>` : ''}${e.ambiente ? `<p><b>Ambiente:</b> ${esc(e.ambiente)}</p>` : ''}
        ${e.auto ? ' · <b style="color:#86efac">aprovado sozinho (prova do FlowDesk)</b>' : ''}${e.estado === 'aprovado' ? `<form method="post" action="/admin/decidir?k=${encodeURIComponent(k)}&t=${t}"><input type="hidden" name="id" value="${e.id}"><button name="acao" value="revogar" class="r">Revogar</button></form>` : ''}${e.estado === 'pendente' ? `<form method="post" action="/admin/decidir?k=${encodeURIComponent(k)}&t=${t}"><input type="hidden" name="id" value="${e.id}"><button name="acao" value="aprovar">Aprovar</button> <button name="acao" value="recusar" class="r">Recusar</button></form>` : ''}</div>`;
      return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Caça aos bugs · ${t}</title>
<style>body{font-family:system-ui;background:#0b0c12;color:#eee;max-width:820px;margin:24px auto;padding:0 16px}.e{background:#14151f;border:1px solid #2a2c40;border-radius:12px;padding:14px 16px;margin:12px 0}.e.aprovado{border-color:#22c55e}.e.recusado{opacity:.5}.h{color:#a5a9bf;margin-bottom:6px}button{background:#7c3aed;color:#fff;border:0;border-radius:8px;padding:8px 14px;font-weight:700;cursor:pointer}button.r{background:#3a1218}</style>
<h1>Caça aos bugs · temporada ${t.slice(1)}</h1><p><a style="color:#c4b5fd" href="/admin/real?k=${encodeURIComponent(k)}">Bugs de verdade (relatos dos alunos) →</a></p><p>Valendo agora: temporada ${na}. Ver: ${[1, 2, 3].map((i) => `<a style="color:#c4b5fd" href="/admin?k=${encodeURIComponent(k)}&t=T${i}">T${i}</a>`).join(' · ')}</p><p>${p.bugs.map((b) => `Bug #${b.n}: ${b.ganhador ? '✅ ' + esc(b.ganhador) : '🔒 livre'}`).join(' · ')}</p>${envios.map(linha).join('') || '<p>Nenhum envio ainda.</p>'}`, { headers: { 'content-type': 'text/html; charset=utf-8' } });
    }
    return new Response('FlowDesk · caça aos bugs', { headers: cors });
  },
};
