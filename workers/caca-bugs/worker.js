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
  // a lista de cursos vem da API do instrutor (o token); o número de alunos de cada um, da página pública do curso na Udemy
  const pega = async (u, auth) => { try { const r = await fetch(u, { headers: { accept: 'application/json', 'user-agent': 'flowdesk-avisos', ...(auth ? { authorization: `bearer ${env.UDEMY}` } : {}) } }); return { st: r.status, j: r.ok ? await r.json().catch(() => null) : null }; } catch (x) { return { st: -1, j: null }; } };
  // a API do instrutor devolve o id embaralhado, então cada curso é lido pelo endereço dele (published_title)
  const cs = await pega('https://www.udemy.com/instructor-api/v1/taught-courses/courses/?fields[course]=title,published_title,is_published&page_size=50', true);
  const ids = cs.j && Array.isArray(cs.j.results) ? cs.j.results.filter((c) => c.is_published !== false && c.published_title).map((c) => c.published_title) : [];
  const det = []; for (const id of ids) det.push(await pega(`https://www.udemy.com/api-2.0/courses/${encodeURIComponent(id)}/?fields[course]=title,num_subscribers`, false));
  const lista = det.map((d) => d.j).filter((c) => c && typeof c.num_subscribers === 'number');
  if (!ids.length || lista.length < ids.length) {
    const err = { quando: new Date().toISOString(), status: cs.st, cursos: ids.length, ids, lidos: lista.length, status_cursos: det.map((d) => d.st) };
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
// ---------- curso de graça da Sala de Prova: quem acha a lendária escolhe um curso, e o professor recebe o pedido por email ----------
async function pedidosCtfl(env) {
  if (!env.PROGRESSO) return { ok: false, erro: 'sem-ligacao' };
  let l = null;
  try { const r = await env.PROGRESSO.fetch('https://progresso/ctfl/pedidos', { method: 'POST', headers: { origin: env.ORIGEM, 'content-type': 'application/json' }, body: '{}' }); if (r.ok) l = (await r.json()).pedidos; else return { ok: false, erro: 'servidor', status: r.status }; } catch (x) { return { ok: false, erro: 'servidor' }; }
  if (!Array.isArray(l)) return { ok: false, erro: 'resposta' };
  const ja = (await env.CACA.get('ctfl:avisados', 'json')) || [], novos = l.filter((p) => !ja.includes(p.id)); let mandados = 0;
  for (const p of novos) if ((await avisaCurso(env, p)) === 'ok') { ja.push(p.id); mandados++; }
  if (mandados) await env.CACA.put('ctfl:avisados', JSON.stringify(ja.slice(-300)));
  return { ok: mandados === novos.length, abertos: l.length, mandados };
}
async function avisaCurso(env, p) {
  if (!env.RESEND || !env.EMAIL_PROF) return 'sem-email';
  const txt = [`Alguém achou uma arte lendária na Sala de Prova e escolheu o curso ${p.nome}.`, '', `Pedido ${p.id}, feito em ${dataBR(p.quando)}.`,
    p.rede > 1 ? `Atenção: desta mesma internet já vieram pedidos de ${p.rede} inscrições diferentes. Pode ser gente da mesma casa ou alguém tentando ganhar mais de um curso.` : null, '',
    'O que fazer:', `1. Na Udemy, abra o ${p.nome}, vá em Promoções e crie um cupom gratuito do tipo "Free: Targeted" (direcionado).`,
    '2. No PowerShell, com o código do cupom e a data em que a Udemy diz que ele vence (ano-mês-dia):', '',
    'cd C:\\Projetos\\flowdesk-servidor', `.\\dar-curso.ps1 ${p.id} CODIGO-DO-CUPOM 2027-01-31`, '',
    'O cupom aparece na coleção dessa pessoa, na Sala.', '', 'A Udemy deixa criar 3 cupons por curso por mês. Se já tiver um gratuito deste curso valendo, dá pra usar o mesmo.'].filter((x) => x !== null).join('\n');
  try {
    const resp = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${env.RESEND}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: 'Sala de Prova <onboarding@resend.dev>', to: [env.EMAIL_PROF], subject: `[Sala de Prova] Acharam a lendária: cupom de graça do ${p.nome} (pedido ${p.id})`, text: txt }) });
    return resp.ok ? 'ok' : 'erro ' + resp.status;
  } catch (x) { return 'erro'; }
}
// ---------- relatório semanal (email toda segunda) ----------
const CRON_SEMANA = '17 11 * * 1';
const diaBR = (ms) => new Date(ms - 3 * 3600e3).toISOString().slice(0, 10);
const ddmm = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
function canal(o) {
  if (/^yt-viniqa_lote/.test(o)) return 'Shorts do Vini QA';
  if (/^yt-viniqa_longos/.test(o)) return 'Vídeos longos do Vini QA';
  if (/linkedin|lnkd\.in/.test(o)) return 'LinkedIn';
  if (/google\./.test(o)) return 'Google';
  if (/^devto$|dev\.to/.test(o)) return 'dev.to';
  if (/tabnews/.test(o)) return 'TabNews';
  if (/youtube/.test(o) || o === 'yt-canal') return 'YouTube (canal)';
  if (/udemy/.test(o)) return 'Udemy';
  if (o === 'flowdesk') return 'FlowDesk';
  if (o === 'direto') return 'Direto';
  return o;
}
const junta = (obj) => { const r = {}; for (const [k, n] of Object.entries(obj || {})) { if (k === 'teste-claude') continue; const c = canal(k); r[c] = (r[c] || 0) + n; } return r; };
const NOME_CURSO = { 'vida-de-qa': 'Vida de QA', cypress: 'Cypress', playwright: 'Playwright', junior: 'júnior', pleno: 'pleno' };
const renomeia = (obj) => Object.fromEntries(Object.entries(obj || {}).map(([k, n]) => [NOME_CURSO[k] || k, n]));
const lista = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(' · ');
const ordena = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1]);
const diasDe = (de, ate) => { const r = []; for (let t = Date.parse(de + 'T12:00:00Z'); t <= Date.parse(ate + 'T12:00:00Z'); t += 864e5) r.push(new Date(t).toISOString().slice(0, 10)); return r; };
const semana = (d) => `${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][new Date(d + 'T12:00:00Z').getUTCDay()]} ${ddmm(d)}`;
const sinal = (n) => (n > 0 ? `+${n}` : `${n}`);
async function relatorioSemanal(env, { enviar = true } = {}) {
  const agoraMs = Date.now(), de = diaBR(agoraMs - 7 * 864e5), ate = diaBR(agoraMs - 864e5), deA = diaBR(agoraMs - 14 * 864e5), ateA = diaBR(agoraMs - 8 * 864e5);
  const periodo = async (a, b) => {
    if (!env.VISITAS || !env.ADMIN) return null;
    try { const r = await env.VISITAS.fetch(`https://visitas/semana?k=${encodeURIComponent(env.ADMIN)}&de=${a}&ate=${b}`); return r.ok ? await r.json() : null; } catch (x) { return null; }
  };
  const [v, va] = await Promise.all([periodo(de, ate), periodo(deA, ateA)]);
  const tira = (s) => { if (!s) return null; const t = (s.origens || {})['teste-claude'] || 0, tc = (s.cliques_origem || {})['teste-claude'] || 0; return { ...s, visitas: s.visitas - t, nclq: Object.values(s.cliques || {}).reduce((a, b) => a + b, 0) - tc }; };
  const sv = tira(v), sa = tira(va);
  // Udemy: número de alunos de agora (o worker confere a cada 10 min) contra o do último relatório
  const cursos = (await env.CACA.get('vendas:cursos', 'json')) || {}, antes = await env.CACA.get('relatorio:udemy', 'json');
  const ud = Object.entries(cursos).map(([id, c]) => ({ id, t: c.t, n: c.n, d: antes && antes.cursos && antes.cursos[id] ? c.n - antes.cursos[id].n : null })).sort((a, b) => b.n - a.n);
  const novosUd = ud.reduce((s, c) => s + (c.d || 0), 0), totalUd = ud.reduce((s, c) => s + c.n, 0);
  // o número de alunos compara com o último relatório mandado: se ele foi há menos de 6 dias, diz desde quando
  const desde = antes && antes.quando && Date.now() - Date.parse(antes.quando) < 6 * 864e5 ? `desde ${ddmm(diaBR(Date.parse(antes.quando)))}` : 'na semana';
  // mural de bugs de verdade
  const m = await muralDe(env), bugsSem = m.filter((x) => { const d = diaBR(Date.parse(x.quando)); return d >= de && d <= ate; }).length;
  const ct = await decideReal(env, { acao: 'contar' });
  // dev.to: leituras dos tutoriais (se a chave estiver no worker)
  let dv = null;
  if (env.DEVTO) {
    try {
      const r = await fetch('https://dev.to/api/articles/me/published?per_page=100', { headers: { 'api-key': env.DEVTO, accept: 'application/vnd.forem.api-v1+json', 'user-agent': 'flowdesk-relatorio' } });
      if (r.ok) { const arts = await r.json(), tot = arts.reduce((s, a) => s + (a.page_views_count || 0), 0), ant = await env.CACA.get('relatorio:devto', 'json'); dv = { n: arts.length, tot, d: ant ? tot - ant.tot : null }; }
    } catch (x) { /* sem dev.to esta semana */ }
  }
  // lista de e-mails (quem pediu o desafio da semana)
  const ls = await env.CACA.list({ prefix: 'lista:' }), pessoas = (await Promise.all(ls.keys.map((x) => env.CACA.get(x.name, 'json')))).filter((x) => x && x.ativo);
  const novosLista = pessoas.filter((x) => { const d = diaBR(Date.parse(x.quando)); return d >= de && d <= ate; }).length;
  // quem pediu pra ser avisado do curso de CTFL (Sala de Prova)
  const lc = await env.CACA.list({ prefix: 'avctfl:' }), pc = (await Promise.all(lc.keys.map((x) => env.CACA.get(x.name, 'json')))).filter((x) => x && x.ativo);
  const novosCtfl = pc.filter((x) => { const d = diaBR(Date.parse(x.quando)); return d >= de && d <= ate; }).length;
  const vis = sv ? sv.visitas : null, clq = sv ? sv.nclq : null, jg = (sv && sv.jogo) || {}, sl = (sv && sv.sala) || {};
  const ant = (a, b) => (b == null ? '' : `semana anterior: ${b}`);
  const temAnt = !!(sa && (sa.visitas || sa.nclq));
  const blocos = [
    { t: 'Site do curso', sub: 'gente de verdade, sem robôs', nums: sv ? [[vis, 'visitas', temAnt ? ant(vis, sa.visitas) : ''], [clq, 'cliques pra Udemy', temAnt ? ant(clq, sa.nclq) : '']] : [['?', 'não consegui ler o contador', '']],
      barras: sv ? [{ tit: 'Visitas por dia', itens: diasDe(de, ate).map((d) => [semana(d), sv.por_dia[d] || 0]) }] : [],
      linhas: sv && clq && !((sv.cliques_origem || {})['teste-claude']) ? [['Cliques por curso', lista(renomeia(sv.cliques))]] : [] },
    { t: 'De onde vieram', barras: sv && vis ? [{ tit: 'Visitas', itens: ordena(junta(sv.origens)) }, ...(clq ? [{ tit: 'Cliques pra Udemy', itens: ordena(junta(sv.cliques_origem)) }] : [])] : [], linhas: sv && vis ? [] : [['Visitas', 'nenhuma']] },
    { t: 'Udemy', nums: [[totalUd, 'alunos no total', antes ? `${sinal(novosUd)} ${desde}` : '']],
      linhas: [...ud.map((c) => [c.t, `${c.n} alunos${c.d != null ? ` (${sinal(c.d)} ${desde})` : ''}`]), ...(antes ? [] : [['', 'A partir do próximo relatório aparece quantos alunos entraram na semana.']])],
      link: ['Quanto entrou e quantos vieram pelo seu link ou cupom', 'https://www.udemy.com/instructor/performance/revenue/'] },
    { t: 'Listas de e-mail', nums: [[pc.length, 'querem saber do curso de CTFL', `${sinal(novosCtfl)} na semana`], [pessoas.length, pessoas.length === 1 ? 'pediu o desafio da semana' : 'pediram o desafio da semana', `${sinal(novosLista)} na semana`]] },
    ...(Object.keys(sl).length ? [{ t: 'Sala de Prova do CTFL', nums: [[sl.comecou || 0, 'provas começadas', ''], [sl.entregou || 0, 'entregues', ''], [sl.passou || 0, 'aprovadas', ''], [sl.gabaritou || 0, 'gabaritos', '']] }] : []),
    ...(Object.keys(jg).length ? [{ t: 'Ache o bug', nums: [[jg.fim || 0, 'terminaram o desafio', ''], [(jg.linkedin || 0) + (jg.amigo || 0), 'compartilharam', '']] }] : []),
    { t: 'FlowDesk', linhas: [['Efetivações', sv && Object.keys(sv.efetivacoes).length ? lista(renomeia(sv.efetivacoes)) : 'nenhuma esta semana'], ['Bugs de verdade no mural', `${bugsSem} na semana, ${m.length} no total`], ...(ct.pendentes ? [['Relatos esperando você', String(ct.pendentes)]] : [])] },
    ...(dv ? [{ t: 'dev.to', linhas: [['Tutoriais publicados', String(dv.n)], ['Leituras', `${dv.tot} no total${dv.d != null ? ` (${sinal(dv.d)} na semana)` : ''}`]] }] : []),
  ];
  const esc = (x) => String(x ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const texto = [`Semana de ${ddmm(de)} a ${ddmm(ate)}`, ...blocos.flatMap((b) => ['', b.t.toUpperCase(), ...(b.nums || []).map(([n, r, c]) => `${n} ${r}${c ? ` (${c})` : ''}`), ...(b.barras || []).map((g) => `${g.tit}: ${g.itens.map(([k, n]) => `${k} ${n}`).join(' · ')}`), ...(b.linhas || []).map(([k, v]) => (k ? `${k}: ${v}` : v)), ...(b.link ? [`${b.link[0]}: ${b.link[1]}`] : [])])].join('\n');
  const html = `<div style="background:#f3f1fa;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#1b1830">
<div style="max-width:600px;margin:0 auto">
<div style="background:#4c1d95;border-radius:14px 14px 0 0;padding:18px 22px;color:#fff"><div style="font-size:13px;opacity:.85">Relatório semanal dos seus cursos</div><div style="font-size:22px;font-weight:bold;margin-top:2px">Semana de ${ddmm(de)} a ${ddmm(ate)}</div></div>
<div style="background:#fff;border-radius:0 0 14px 14px;padding:6px 22px 20px">
${blocos.map((b) => `<div style="padding:16px 0;border-bottom:1px solid #ece9f5">
<div style="font-size:15px;font-weight:bold;color:#4c1d95">${esc(b.t)}${b.sub ? ` <span style="font-weight:normal;color:#8a85a3;font-size:13px">· ${esc(b.sub)}</span>` : ''}</div>
${b.nums ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:10px"><tr>${b.nums.map(([n, r, c]) => `<td style="padding:0 26px 0 0;vertical-align:top"><div style="font-size:30px;font-weight:bold;line-height:1.1">${esc(n)}</div><div style="font-size:13px;color:#5b5675">${esc(r)}</div>${c ? `<div style="font-size:12px;color:#8a85a3">${esc(c)}</div>` : ''}</td>`).join('')}</tr></table>` : ''}
${(b.barras || []).map((g) => { const mx = Math.max(1, ...g.itens.map((x) => x[1])); return `<div style="margin-top:12px;font-size:13px;font-weight:bold;color:#5b5675">${esc(g.tit)}</div><table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin-top:4px">${g.itens.map(([k, n]) => `<tr><td style="width:150px;padding:4px 12px 4px 0;font-size:14px;white-space:nowrap">${esc(k)}</td><td style="padding:4px 0"><div style="background:#ece9f5;border-radius:5px;height:14px"><div style="background:#7c3aed;border-radius:5px;height:14px;width:${Math.round((n / mx) * 100)}%"></div></div></td><td style="width:40px;padding:4px 0 4px 12px;font-size:15px;font-weight:bold;text-align:right">${n}</td></tr>`).join('')}</table>`; }).join('')}
${(b.linhas || []).map(([k, v]) => `<div style="margin-top:8px;font-size:14px;line-height:1.5">${k ? `<span style="color:#5b5675">${esc(k)}:</span> ` : ''}${esc(v)}</div>`).join('')}
${b.link ? `<div style="margin-top:10px;font-size:14px"><a href="${b.link[1]}" style="color:#6d28d9">${esc(b.link[0])}</a></div>` : ''}
</div>`).join('')}
<div style="padding-top:14px;font-size:12px;color:#8a85a3">Chega toda segunda às 08:17. Os números do site contam só gente de verdade: robôs e testes ficam de fora.</div>
</div></div></div>`;
  const assunto = `[Cursos] Semana ${ddmm(de)} a ${ddmm(ate)}: ${vis ?? '?'} visitas, ${clq ?? '?'} cliques${antes ? `, ${sinal(novosUd)} alunos` : ''}`;
  let envio = 'nao-enviado';
  if (enviar) {
    if (!env.RESEND || !env.EMAIL_PROF) envio = 'sem-email';
    else {
      try {
        const resp = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${env.RESEND}`, 'content-type': 'application/json' },
          body: JSON.stringify({ from: 'Seus cursos <onboarding@resend.dev>', to: [env.EMAIL_PROF], subject: assunto, text: texto, html }) });
        envio = resp.ok ? 'ok' : 'erro ' + resp.status;
      } catch (x) { envio = 'erro'; }
      if (envio === 'ok') {
        await env.CACA.put('relatorio:udemy', JSON.stringify({ quando: new Date().toISOString(), cursos }));
        if (dv) await env.CACA.put('relatorio:devto', JSON.stringify({ quando: new Date().toISOString(), tot: dv.tot }));
      }
    }
  }
  // o log do workflow é público: só o resultado, nunca o conteúdo do relatório
  return { ok: !!sv, envio, contador: !!sv, devto: !!dv, udemy: ud.length, lista: pessoas.length, aviso_ctfl: pc.length };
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
  async scheduled(ev, env, ctx) { ctx.waitUntil(ev.cron === CRON_SEMANA ? relatorioSemanal(env) : Promise.allSettled([vendasUdemy(env), pedidosCtfl(env)])); },
  async fetch(req, env) {
    const url = new URL(req.url), cors = { 'access-control-allow-origin': env.ORIGEM, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST' };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });

    if (url.pathname === '/placar' && req.method === 'GET') {
      return J(await placar(env), 200, { ...cors, 'cache-control': 'public, max-age=20' });
    }

    // aviso do lançamento do curso de CTFL (Sala de Prova): um e-mail só, no dia em que o curso sair. Fica guardado só aqui
    if (url.pathname === '/aviso-ctfl' && req.method === 'POST') {
      let b = {}; try { b = await req.json(); } catch { /* vazio */ }
      if (b.site) return J({ ok: true, ja: false }, 200, cors);  // campo escondido: só robô preenche
      const email = String(b.email || '').trim().toLowerCase();
      if (!/^[^\s@<>"']{1,64}@[a-z0-9.-]{1,120}\.[a-z]{2,24}$/.test(email)) return J({ ok: false, erro: 'email' }, 400, cors);
      const ip = req.headers.get('cf-connecting-ip') || 'x', lim = `lim:avctfl:${ip}:${new Date().toISOString().slice(0, 13)}`, nlim = +(await env.CACA.get(lim)) || 0;
      if (nlim >= 15) return J({ ok: false, erro: 'muitos' }, 429, cors);
      await env.CACA.put(lim, String(nlim + 1), { expirationTtl: 3700 });
      const hh = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('fdlista|' + email)))].slice(0, 10).map((x) => x.toString(16).padStart(2, '0')).join('');
      const ja = await env.CACA.get('avctfl:' + hh, 'json');
      await env.CACA.put('avctfl:' + hh, JSON.stringify({ email, quando: (ja && ja.ativo && ja.quando) || new Date().toISOString(), origem: limpa(b.origem, 40), onde: b.onde === 'resultado' ? 'resultado' : 'cartao', ativo: true, tk: (ja && ja.tk) || crypto.randomUUID() }));
      return J({ ok: true, ja: !!(ja && ja.ativo) }, 200, cors);
    }
    // lista do desafio da semana: só com o aceite marcado; o e-mail fica guardado só aqui (nunca vai pra log nem pra página)
    if (url.pathname === '/lista' && req.method === 'POST') {
      let b = {}; try { b = await req.json(); } catch { /* vazio */ }
      const email = limpa(b.email, 120).toLowerCase();
      if (b.aceite !== true || !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) return J({ ok: false, erro: 'email' }, 400, cors);
      const ip = req.headers.get('cf-connecting-ip') || 'x', lim = `lim:lista:${ip}:${new Date().toISOString().slice(0, 13)}`, nlim = +(await env.CACA.get(lim)) || 0;
      if (nlim >= 6) return J({ ok: false, erro: 'muitos' }, 429, cors);
      await env.CACA.put(lim, String(nlim + 1), { expirationTtl: 3700 });
      const hh = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('fdlista|' + email)))].slice(0, 10).map((x) => x.toString(16).padStart(2, '0')).join('');
      const ja = await env.CACA.get('lista:' + hh, 'json');
      await env.CACA.put('lista:' + hh, JSON.stringify({ email, quando: (ja && ja.ativo && ja.quando) || new Date().toISOString(), origem: limpa(b.origem, 40), ativo: true, tk: (ja && ja.tk) || crypto.randomUUID(), aceite: new Date().toISOString() }));
      return J({ ok: true, ja: !!(ja && ja.ativo) }, 200, cors);
    }
    if (url.pathname === '/sair' && req.method === 'GET') {
      const hh = (url.searchParams.get('h') || '').replace(/[^a-f0-9]/g, ''), tk = url.searchParams.get('tk') || '', r = hh && (await env.CACA.get('lista:' + hh, 'json'));
      const pg = (t) => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lista do desafio</title><body style="margin:0;background:#0B0C12;color:#F1F2F6;font:17px/1.6 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;padding:20px;text-align:center"><div><p>${t}</p><p><a style="color:#C4B5FD" href="https://tsvini.github.io/flowdesk/vida-de-qa/ache-o-bug/">Voltar pro Ache o bug</a></p></div>`, { headers: { 'content-type': 'text/html; charset=utf-8' } });
      if (!r || r.tk !== tk) return pg('Não achei esse cadastro. Se ainda está recebendo os e-mails, responda qualquer um deles pedindo pra sair.');
      r.ativo = false; r.saiu = new Date().toISOString(); await env.CACA.put('lista:' + hh, JSON.stringify(r));
      return pg('Pronto, você saiu da lista. Não vai mais receber o desafio da semana.');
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
      // mais novo primeiro; no mesmo dia, o que entrou por último no mural vem antes
      const m = (await muralDe(env)).map((x, i) => [x, i]).sort((a, b) => b[0].quando.localeCompare(a[0].quando) || b[1] - a[1]).map(([x]) => x);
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
      if (url.pathname === '/admin/ctfl') return J({ ...(await pedidosCtfl(env)), aviso: (await env.CACA.list({ prefix: 'avctfl:' })).keys.length });
      if (url.pathname === '/admin/relatorio') return J(await relatorioSemanal(env, { enviar: url.searchParams.get('enviar') === '1' }));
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
