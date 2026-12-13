/* ===================== SHELL, NAVEGAÇÃO E INICIALIZAÇÃO ===================== */
const NAV = [
  ['Visão geral'], ['dashboard', 'Dashboard Executivo', 'layout-dashboard'], ['empresas', 'Empresas', 'building-2'], ['contratos', 'Clientes e Contratos', 'file-signature'],
  ['Financeiro'], ['receber', 'Contas a Receber', 'hand-coins'], ['pagar', 'Contas a Pagar', 'receipt'], ['fluxo', 'Fluxo de Caixa', 'waves'], ['faturamento', 'Faturamento', 'receipt-text'], ['notas', 'Notas Fiscais', 'file-text'],
  ['Prestação de contas e pessoal'], ['prestacao', 'Prestação de Contas', 'clipboard-check'], ['beneficios', 'Benefícios', 'gift'], ['folha', 'Folha de Pagamento', 'wallet-cards'], ['fgts', 'FGTS', 'landmark'], ['dctf', 'DCTFWeb e INSS', 'scroll-text'], ['certidoes', 'Certidões', 'shield-check'], ['rescisoes', 'Rescisões Trabalhistas', 'user-minus'],
  ['Gestão'], ['documentos', 'Gestão de Documentos', 'folder-open'], ['calendario', 'Calendário de Obrigações', 'calendar-days'], ['dre', 'DRE Gerencial', 'calculator'], ['kpis', 'Indicadores de Desempenho', 'gauge'], ['relatorios', 'Relatórios', 'file-bar-chart'], ['planos', 'Plano de Ação', 'target'],
  ['Sistema'], ['notificacoes', 'Central de Notificações', 'bell'], ['configuracoes', 'Configurações', 'settings'], ['backup', 'Backup e Segurança', 'database-backup']
];
const TITLES = Object.fromEntries(NAV.filter(n => n.length > 1).map(n => [n[0], n[1]]));
TITLES.importacao = 'Importação da planilha original';
const SUBT = { dashboard: 'Indicadores atualizados automaticamente a partir dos registros', prestacao: 'Checklists por contrato, controle mensal e acompanhamento de envio', fgts: 'Matriz anual por posto e lançamentos', fluxo: 'Previsto × realizado, contas e conciliação', notas: 'Controle de notas fiscais, boletos e retenções', importacao: 'Importação com prévia, conferência e relatório de inconsistências' };
UI.qs = {};
let CUR_PATH = '';
function go(path) { CUR_PATH = path; try { history.pushState(null, '', '#/' + path); } catch (e) { } route(path); document.body.classList.remove('mob-open'); }
function route(path) {
  const h = (typeof path === 'string' ? path : (location.hash.replace(/^#\/?/, '') || CUR_PATH)) || 'dashboard'; CUR_PATH = h; const [r, q] = h.split('?');
  if (!SESS.perfil) return;
  UI.route = (V[r] ? r : 'dashboard');
  if (!can(UI.route)) { UI.qs = {}; $('#view').innerHTML = `<div class="empty card">${icon('lock')}<b>Acesso restrito.</b><br>Este módulo não está liberado para o perfil ${esc(PERFIS[SESS.perfil])}. Solicite à Gerência.</div>`; $('#pgTitle').textContent = TITLES[UI.route] || ''; refreshIcons($('#view')); return; }
  UI.qs = Object.fromEntries(new URLSearchParams(q || ''));
  if (UI.qs.comp && UI.qs.comp !== UI.comp) { UI.comp = UI.qs.comp; PREF.set('comp', UI.comp); renderShell(); }
  PREF.set('route', h); render();
}
function render() {
  if (!SESS.perfil) return;
  UI.charts.forEach(c => { try { c.destroy(); } catch (e) { } }); UI.charts = [];
  $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.r === UI.route));
  $('#pgTitle').textContent = TITLES[UI.route] || '';
  $('#pgSub').textContent = (SUBT[UI.route] || '') + (UI.empresa ? ' · ' + empNome(UI.empresa) : ' · Grupo consolidado');
  const v = $('#view');
  try { V[UI.route](v); } catch (e) { console.error(e); v.innerHTML = `<div class="card" style="border-left:4px solid var(--err)"><b>Erro ao exibir esta tela.</b><pre class="small" style="white-space:pre-wrap">${esc(e.stack || e.message)}</pre></div>`; }
  refreshIcons(v); updateBadge();
  const demo = STORES.some(s => S[s].some(r => r.demo)); $('#demoBanner').style.display = demo ? '' : 'none';
}
function compOptions() {
  const set = new Set([curComp(), compAdd(curComp(), -1), compAdd(curComp(), 1), UI.comp].concat(S.competencias.map(c => c.id)).concat(S.prestacoes.map(p => p.comp)).filter(c => c && /^\d{4}-\d{2}$/.test(c)));
  const arr = [...set].sort().reverse().map(c => ({ v: c, l: fmtCompL(c) + (S.competencias.find(x => x.id === c && x.status === 'Encerrada') ? ' 🔒' : '') }));
  if (S.prestacoes.some(p => p.comp === 'SEM') || S.controle.some(p => p.comp === 'SEM')) arr.push({ v: 'SEM', l: 'Não informada (importação)' });
  arr.push({ v: '*', l: 'Todas as competências' }, { v: '__outra', l: 'Outra competência…' });
  return arr;
}
function renderShell() {
  const e = UI.empresa ? emp(UI.empresa) : null;
  const lgs = e && e.logo ? [e.logo] : (SESS.escopo ? logosEscopo(SESS.escopo) : []);
  const full = SESS.escopo === 'Ambas' ? lgs.length === 2 : lgs.length > 0;
  $('#side .brand').classList.toggle('has-logo', full);
  $('#brandImgs').innerHTML = full ? lgs.map(src => `<img src="${src}" alt="Logomarca">`).join('') : '';
  $('#brandLogo').innerHTML = '360°'; $('#brandLogo').style.background = e && !e.logo ? e.cor : '';
  $('#brandSub').textContent = e ? (e.nomeFantasia || e.razaoSocial).toUpperCase() : SESS.escopo && SESS.escopo !== 'Ambas' ? SESS.escopo.toUpperCase() : APP.sub;
  const ve = visEmpresas(); const lblC = SESS.escopo === 'Corin' ? 'Corin — consolidado' : SESS.escopo === 'Gradual' ? 'Gradual — consolidado' : 'Grupo — visão consolidada';
  $('#selEmp').innerHTML = optList((ve.length === 1 && UI.allowed ? [] : [{ v: '', l: lblC }]).concat(ve.map(x => ({ v: x.id, l: x.nomeFantasia || x.razaoSocial }))), UI.empresa);
  $('#userBox').innerHTML = SESS.perfil ? `<button class="tag ${isGer() ? 'g' : 'nv'}" id="userTag" style="border:0;cursor:pointer" title="${esc(SESS.nome)} · clique para alterar sua senha">${icon(isGer() ? 'shield-check' : 'user')} ${esc(SESS.nome.split(' ')[0])} · ${PERFIS[SESS.perfil]} · ${esc(ESCOPOS[SESS.escopo])}</button>` : '';
  const ut = $('#userTag'); if (ut) ut.onclick = minhaSenha;
  $('#selComp').innerHTML = optList(compOptions(), UI.comp);
  const navV = NAV.filter((n, i) => { if (n.length > 1) return can(n[0]); for (let j = i + 1; j < NAV.length && NAV[j].length > 1; j++) if (can(NAV[j][0])) return true; return false; });
  $('#nav').innerHTML = navV.map((n, i) => n.length === 1 ? `<div class="grp">${n[0]}</div>` : `<a href="#/${n[0]}" data-r="${n[0]}" title="${n[1]}"><span class="n">${pad(NAV.filter(x => x.length > 1).indexOf(n) + 1)}</span>${icon(n[2])}<span>${n[1]}</span>${n[0] === 'notificacoes' ? '<b class="bd" id="navBadge" style="display:none"></b>' : ''}</a>`).join('');
  refreshIcons($('#side')); refreshIcons($('#top')); updateBadge();
}
function updateBadge() { const n = notificacoes().filter(x => !x.lida).length; const b = $('#navBadge'), t = $('#bellBadge'); [b, t].forEach(x => { if (!x) return; x.textContent = n > 99 ? '99+' : n; x.style.display = n ? '' : 'none'; }); }
function setEmpresa(id) { UI.empresa = id; PREF.set('empresa', id); renderShell(); render(); }
function setComp(c, silent) { UI.comp = c; PREF.set('comp', c); renderShell(); if (!silent) render(); }
function setTheme(t) { document.documentElement.dataset.theme = t; PREF.set('tema', t); $('#themeBtn').innerHTML = icon(t === 'dark' ? 'sun' : 'moon'); refreshIcons($('#themeBtn')); }
function globalSearch(q) {
  const box = $('#gres'); q = norm(q).trim(); if (q.length < 2) { box.style.display = 'none'; return; }
  const out = []; const add = (ic, t, s, href) => out.length < 40 && out.push(`<a href="#/${href}">${icon(ic)} <b>${esc(t)}</b><br><small>${esc(s)}</small></a>`);
  S.contratos.filter(c => norm([c.nome, c.codigo, c.cnpj, c.administradora, c.sindico, c.emailsEnvio].join(' ')).includes(q)).forEach(c => add('file-signature', c.nome, 'Contrato · ' + (empNome(c.empresaId) || 'sem empresa') + (c.administradora ? ' · ' + c.administradora : ''), 'contratos?id=' + c.id));
  visEmpresas().filter(e => norm(e.razaoSocial + ' ' + e.nomeFantasia + ' ' + e.cnpj).includes(q)).forEach(e => add('building-2', e.razaoSocial, 'Empresa', 'empresas'));
  S.notas.filter(n => norm(n.numero + ' ' + ctNome(n.contratoId)).includes(q)).forEach(n => add('file-text', 'NF ' + (n.numero || 's/nº') + ' · ' + ctNome(n.contratoId), fmtComp(n.comp) + ' · ' + fmtBRL(n.valorBruto) + ' · ' + n.status, 'notas?id=' + n.id));
  S.receber.filter(r => norm(r.nf + ' ' + r.boleto + ' ' + ctNome(r.contratoId)).includes(q)).forEach(r => add('hand-coins', 'A receber · ' + ctNome(r.contratoId), fmtComp(r.comp) + ' · ' + fmtBRL(CALC.rec(r).liquido) + ' · ' + CALC.rec(r).st, 'receber?id=' + r.id));
  S.pagar.filter(p => norm(p.fornecedor + ' ' + p.descricao + ' ' + p.numDoc).includes(q)).forEach(p => add('receipt', 'A pagar · ' + p.fornecedor, p.categoria + ' · ' + fmtComp(p.comp) + ' · ' + fmtBRL(p.valor), 'pagar?id=' + p.id));
  S.documentos.filter(d => norm(d.nome + ' ' + d.categoria).includes(q)).forEach(d => add('file', d.nome, 'Documento · ' + (ctNome(d.contratoId) || empNome(d.empresaId)), 'documentos'));
  S.planos.filter(p => norm(p.problema + ' ' + p.oque + ' ' + p.quem).includes(q)).forEach(p => add('target', p.oque || p.problema, 'Plano de ação · ' + (p.status || ''), 'planos?id=' + p.id));
  S.certidoes.filter(c => norm(c.tipo + ' ' + c.numero).includes(q)).forEach(c => add('shield-check', c.tipo, empNome(c.empresaId) + ' · validade ' + fmtDate(c.validade), 'certidoes?id=' + c.id));
  NAV.filter(n => n.length > 1 && norm(n[1]).includes(q)).forEach(n => add(n[2], n[1], 'Módulo', n[0]));
  box.innerHTML = out.join('') || '<div class="empty small">Nenhum resultado.</div>'; box.style.display = 'block'; refreshIcons(box);
}
async function init() {
  setTheme(PREF.get('tema', window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  if (PREF.get('collapsed', false)) document.body.classList.add('collapsed');
  try { await DB.open(); }
  catch (e) { console.warn('IndexedDB indisponível, usando memória temporária:', e.message); DB.useMemory(); }
  try { await loadAll(); } catch (e) { console.error(e); DB.useMemory(); for (const s of STORES) S[s] = []; await loadAll(); }
  if (DB.mem) { const bn = $('#memBanner'); bn.style.display = ''; }
  if (UI.empresa && !emp(UI.empresa)) UI.empresa = '';
  const miss = ['Chart', 'XLSX', 'jspdf', 'PDFLib', 'lucide', 'JSZip'].filter(n => !libOk(n));
  if (miss.length) toast('Bibliotecas externas indisponíveis (sem internet?): ' + miss.join(', ') + '. Cadastros, checklists, cálculos e backup continuam funcionando.', 'warn', 9000);
  $('#selEmp').onchange = e => setEmpresa(e.target.value);
  $('#selComp').onchange = async e => { if (e.target.value === '__outra') { const v = await promptDlg('Informe a competência (AAAA-MM):', { multiline: false, def: curComp() }); if (v && /^\d{4}-\d{2}$/.test(v)) setComp(v); else { e.target.value = UI.comp; } return; } setComp(e.target.value); };
  $('#colltog').onclick = () => { document.body.classList.toggle('collapsed'); PREF.set('collapsed', document.body.classList.contains('collapsed')); };
  $('#mobtog').onclick = () => document.body.classList.toggle('mob-open');
  $('#themeBtn').onclick = () => { setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); render(); };
  $('#bellBtn').onclick = () => go('notificacoes');
  const gs = $('#gsearch'); gs.oninput = debounce(e => globalSearch(e.target.value), 200);
  gs.onkeydown = e => { if (e.key === 'Escape') { gs.value = ''; globalSearch(''); } };
  document.addEventListener('click', e => { if (!e.target.closest('.gsearch')) $('#gres').style.display = 'none'; if (e.target.closest('#gres a')) { $('#gres').style.display = 'none'; gs.value = ''; } if (e.target.closest('#nav a')) document.body.classList.remove('mob-open'); });
  document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); gs.focus(); } });
  document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g && !g.classList.contains('kpi')) { e.preventDefault(); go(g.dataset.go); } });
  window.addEventListener('popstate', () => route());
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#/"]'); if (!a || e.ctrlKey || e.metaKey) return; e.preventDefault(); go(a.getAttribute('href').slice(2)); }, true);
  window.addEventListener('beforeunload', () => { });
  sessLoad();
  if (SESS.perfil) iniciarSessao(); else telaLogin(iniciarSessao);
  ['click', 'keydown'].forEach(ev => document.addEventListener(ev, toque, { passive: true }));
  setInterval(() => { if (SESS.perfil && Date.now() - SESS.ts > acesso().inatividade * 60000) sair('inatividade'); }, 30000);
  $('#logoutBtn').onclick = () => sair();
  setInterval(updateBadge, 60000);
  markSaved();
}
document.addEventListener('DOMContentLoaded', init);
