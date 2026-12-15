/* ===================== SHELL, NAVEGAÇÃO E INICIALIZAÇÃO ===================== */
const NAV = [
  ['Visão geral'], ['dashboard', 'Dashboard Executivo', 'layout-dashboard'], ['empresas', 'Empresas', 'building-2'], ['contratos', 'Clientes e Contratos', 'file-signature'],
  ['Financeiro'], ['receber', 'Contas a Receber', 'hand-coins'], ['pagar', 'Contas a Pagar', 'receipt'], ['fluxo', 'Fluxo de Caixa', 'waves'], ['faturamento', 'Faturamento', 'receipt-text'], ['notas', 'Notas Fiscais', 'file-text'],
  ['Prestação de contas e pessoal'], ['prestacao', 'Prestação de Contas', 'clipboard-check'], ['beneficios', 'Benefícios', 'gift'], ['folha', 'Folha de Pagamento', 'wallet-cards'], ['fgts', 'FGTS', 'landmark'], ['dctf', 'DCTFWeb e INSS', 'scroll-text'], ['certidoes', 'Certidões', 'shield-check'], ['rescisoes', 'Rescisões Trabalhistas', 'user-minus'],
  ['Gestão'], ['documentos', 'Gestão de Documentos', 'folder-open'], ['calendario', 'Calendário de Obrigações', 'calendar-days'], ['dre', 'DRE Gerencial', 'calculator'], ['kpis', 'Indicadores de Desempenho', 'gauge'], ['relatorios', 'Relatórios', 'file-bar-chart'], ['planos', 'Plano de Ação', 'target'],
  ['Estoque e Compras'], ['estoque', 'Estoque e Compras', 'package'],
  ['Gestão de Exames'], ['exdash', 'Painel de exames', 'layout-dashboard'], ['exenc', 'Encaminhamentos para ASO', 'file-plus-2'], ['exgest', 'Gestão de exames', 'clipboard-list'], ['excolab', 'Colaboradores', 'users'], ['exvenc', 'Controle de vencimentos', 'alarm-clock'], ['exfin', 'Financeiro das clínicas', 'receipt'], ['exrel', 'Relatórios de exames', 'file-bar-chart'], ['exhist', 'Histórico de exames', 'history'], ['excad', 'Cadastros de exames', 'folder-cog'],
  ['Sistema'], ['notificacoes', 'Central de Notificações', 'bell'], ['configuracoes', 'Configurações', 'settings'], ['backup', 'Backup e Segurança', 'database-backup']
];
const TITLES = Object.fromEntries(NAV.filter(n => n.length > 1).map(n => [n[0], n[1]]));
TITLES.importacao = 'Importação da planilha original';
TITLES.inicio = 'Início';
/* Áreas (grupos do menu) exibidas após o login */
const AREAS = (() => { const out = []; let cur = null; NAV.forEach(n => { if (n.length === 1) { cur = { nome: n[0], mods: [] }; out.push(cur); } else cur.mods.push(n); }); return out; })();
const AREA_INFO = {
  'Visão geral': { ic: 'layout-dashboard', cor: '#0A2D5E', desc: 'Dashboard executivo, empresas e cadastro de clientes e contratos.' },
  'Financeiro': { ic: 'wallet', cor: '#0F5A61', desc: 'Contas a receber e a pagar, fluxo de caixa, faturamento, medições e notas fiscais.' },
  'Prestação de contas e pessoal': { ic: 'clipboard-check', cor: '#1D4C86', desc: 'Checklists por contrato, benefícios, folha, FGTS, DCTFWeb, certidões e rescisões.' },
  'Gestão': { ic: 'briefcase', cor: '#2C8790', desc: 'Documentos, calendário de obrigações, DRE, indicadores, relatórios e plano de ação.' },
  'Estoque e Compras': { ic: 'package', cor: '#3E6FA8', desc: 'Uniformes, EPIs e materiais: saldo, movimentações, compras e NFs, controle de EPIs e inventário.' },
  'Gestão de Exames': { ic: 'stethoscope', cor: '#2E7D6B', desc: 'Exames ocupacionais (ASO) de Gradual e Corin: encaminhamentos, gestão dos exames, vencimentos, clínicas e relatórios.' },
  'Sistema': { ic: 'settings', cor: '#5B6670', desc: 'Notificações, configurações, usuários e acesso, importação e backup.' }
};
const areaDe = r => (AREAS.find(g => g.mods.some(m => m[0] === r)) || (r === 'importacao' ? AREAS.find(g => g.nome === 'Sistema') : null) || {}).nome || '';
UI.area = '';
function emPreparacao(host, titulo, texto) { host.innerHTML = `<div class="card" style="max-width:760px"><h3>${icon('hammer')} ${esc(titulo)} — em preparação</h3><p>${texto}</p><button class="btn" data-go="inicio">${icon('arrow-left')} Voltar ao início</button></div>`; refreshIcons(host); }
V.inicio = host => {
  const resumo = {
    'Visão geral': () => `${S.contratos.filter(c => !c.arquivado && (c.status || 'Ativo') === 'Ativo' && empOk(c.empresaId)).length} contrato(s) ativo(s)`,
    'Financeiro': () => { const n = S.receber.filter(r => matchEmp(r) && CALC.rec(r).st === 'Em atraso').length, m = S.pagar.filter(p => matchEmp(p) && CALC.pag(p).st === 'Vencido').length; return n || m ? `<span style="color:var(--err)">${n} a receber em atraso · ${m} conta(s) vencida(s)</span>` : 'Nenhum título em atraso'; },
    'Prestação de contas e pessoal': () => { const n = S.prestacoes.filter(p => matchEmp(p) && CALC.prest(p).cor === 'err').length; return n ? `<span style="color:var(--err)">${n} prestação(ões) atrasada(s)</span>` : 'Nenhuma prestação atrasada'; },
    'Gestão': () => `${S.planos.filter(p => matchEmp(p) && !['Concluído', 'Cancelado'].includes(p.status)).length} plano(s) de ação aberto(s)`,
    'Estoque e Compras': () => { if (!S.produtos.length) return '<span class="muted">Importe a planilha de estoque para começar</span>'; estCalc(); const b = S.produtos.filter(p => p.status !== 'Inativo' && has(p.minimo) && ['Abaixo do mínimo', 'Sem estoque'].includes(estDe(p.id).sit) && estDe(p.id).inv).length; const v = S.epis.filter(e => ['Vencido', 'Urgente'].includes(epiCalc(e).sit)).length; const si = S.produtos.filter(p => p.status !== 'Inativo' && !estDe(p.id).inv).length; return b || v ? `<span style="color:var(--err)">${b} item(ns) abaixo do mínimo · ${v} EPI(s) a trocar</span>` : si ? `${S.produtos.length} produto(s) · ${si} sem inventário` : `${S.produtos.length} produto(s) · estoque em dia`; },
    'Gestão de Exames': () => { const L = exVencLists(); const ab = S.exitens.filter(i => matchEmp(i) && EX_OPEN.includes(i.status)).length; return L.venc.length || L.encExp.length ? `<span style="color:var(--err)">${L.venc.length} ASO(s) vencido(s) · ${L.encExp.length} encaminhamento(s) expirado(s)</span>` : S.excolab.length ? `${S.excolab.filter(matchEmp).length} colaborador(es) · ${ab} exame(s) em aberto` : '<span class="muted">Cadastre funções, clínicas e colaboradores para começar</span>'; },
    'Sistema': () => { const n = notificacoes().filter(x => !x.lida).length; return n ? `<span style="color:var(--err)">${n} notificação(ões) não lida(s)</span>` : 'Sem notificações pendentes'; }
  };
  const areas = AREAS.map(g => Object.assign({}, g, { mods: g.mods.filter(m => can(m[0])) })).filter(g => g.mods.length);
  host.innerHTML = `<div class="ini-head"><div><h2>Olá, ${esc((SESS.nome || '').split(' ')[0])}</h2><p class="muted">Selecione a área que deseja acessar · ${esc(ESCOPOS[SESS.escopo] || '')} · ${esc(PERFIS[SESS.perfil] || '')}</p></div></div>
  <div class="ini-grid">${areas.map(g => { const i = AREA_INFO[g.nome] || {}; return `<div class="ini-card" style="--ac:${i.cor || 'var(--navy)'}" data-area="${esc(g.nome)}" tabindex="0" role="button" aria-label="Abrir ${esc(g.nome)}"><div class="ini-top"><span class="ini-ic">${icon(i.ic || 'folder')}</span><div><b>${esc(g.nome)}</b><div class="small muted">${esc(i.desc || '')}</div></div></div><div class="ini-res small">${(resumo[g.nome] || (() => ''))()}</div><div class="ini-mods">${g.mods.map(m => `<a href="#/${m[0]}" data-mod="${m[0]}">${icon(m[2])} ${esc(m[1])}</a>`).join('')}</div><span class="ini-go">${icon('arrow-right')} Entrar</span></div>`; }).join('')}</div>`;
  const abrir = nome => { const g = areas.find(x => x.nome === nome); if (!g) return; UI.area = nome; try { sessionStorage.setItem('gf360.area', nome); } catch (e) { } go(g.mods[0][0]); };
  $$('[data-area]', host).forEach(c => { c.onclick = e => { const m = e.target.closest('[data-mod]'); if (m) { e.preventDefault(); e.stopPropagation(); UI.area = c.dataset.area; go(m.dataset.mod); return; } abrir(c.dataset.area); }; c.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(c.dataset.area); } }; });
};
const SUBT = { dashboard: 'Indicadores atualizados automaticamente a partir dos registros', prestacao: 'Checklists por contrato, controle mensal e acompanhamento de envio', fgts: 'Matriz anual por posto e lançamentos', fluxo: 'Previsto × realizado, contas e conciliação', notas: 'Controle de notas fiscais, boletos e retenções', importacao: 'Importação com prévia, conferência e relatório de inconsistências' };
UI.qs = {};
let CUR_PATH = '';
function go(path) { CUR_PATH = path; try { history.pushState(null, '', '#/' + path); } catch (e) { } route(path); document.body.classList.remove('mob-open'); }
function route(path) {
  const h = (typeof path === 'string' ? path : (location.hash.replace(/^#\/?/, '') || CUR_PATH)) || 'dashboard'; CUR_PATH = h; const [r, q] = h.split('?');
  if (!SESS.perfil) return;
  UI.route = (V[r] ? r : 'inicio');
  if (UI.route !== 'inicio') { const ar = areaDe(UI.route); if (ar) UI.area = ar; } else UI.area = '';
  if (UI.navShown !== UI.area) renderNav();
  if (!can(UI.route)) { UI.qs = {}; $('#view').innerHTML = `<div class="empty card">${icon('lock')}<b>Acesso restrito.</b><br>Este módulo não está liberado para o perfil ${esc(PERFIS[SESS.perfil])}. Solicite à Gerência.</div>`; $('#pgTitle').textContent = TITLES[UI.route] || ''; refreshIcons($('#view')); return; }
  UI.qs = Object.fromEntries(new URLSearchParams(q || ''));
  if (UI.qs.comp && UI.qs.comp !== UI.comp) { UI.comp = UI.qs.comp; PREF.set('comp', UI.comp); renderShell(); }
  PREF.set('route', h); render();
}
function render() {
  if (!SESS.perfil) return;
  UI.charts.forEach(c => { try { c.destroy(); } catch (e) { } }); UI.charts = [];
  $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.r === UI.route));
  document.body.classList.toggle('on-inicio', UI.route === 'inicio');
  $('#pgTitle').textContent = TITLES[UI.route] || '';
  $('#pgSub').textContent = (UI.route === 'inicio' ? 'Escolha a área de trabalho' : (UI.area ? UI.area + (SUBT[UI.route] ? ' · ' + SUBT[UI.route] : '') : (SUBT[UI.route] || ''))) + (UI.empresa ? ' · ' + empNome(UI.empresa) : ' · Grupo consolidado');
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
  renderNav();
  refreshIcons($('#side')); refreshIcons($('#top')); updateBadge();
}
function renderNav() {
  const ar = UI.route === 'inicio' ? '' : UI.area; UI.navShown = ar;
  let html = `<a href="#/inicio" data-r="inicio" class="nav-home" title="Início — todas as áreas">${icon('layout-grid')}<span>${ar ? 'Todas as áreas' : 'Início'}</span></a>`;
  if (!ar) {
    html += `<div class="grp">Áreas</div>` + AREAS.filter(g => g.mods.some(m => can(m[0]))).map(g => `<a href="javascript:void 0" data-areanav="${esc(g.nome)}" title="${esc(g.nome)}">${icon((AREA_INFO[g.nome] || {}).ic || 'folder')}<span>${esc(g.nome)}</span>${g.nome === 'Sistema' ? '<b class="bd" id="navBadge" style="display:none"></b>' : ''}</a>`).join('');
  } else {
    const g = AREAS.find(x => x.nome === ar);
    html += `<div class="grp">${esc(ar)}</div>` + g.mods.filter(m => can(m[0])).map(n => `<a href="#/${n[0]}" data-r="${n[0]}" title="${n[1]}"><span class="n">${pad(NAV.filter(x => x.length > 1).indexOf(n) + 1)}</span>${icon(n[2])}<span>${n[1]}</span>${n[0] === 'notificacoes' ? '<b class="bd" id="navBadge" style="display:none"></b>' : ''}</a>`).join('');
  }
  $('#nav').innerHTML = html;
  $$('[data-areanav]', $('#nav')).forEach(x => x.onclick = () => { const g = AREAS.find(y => y.nome === x.dataset.areanav); const m = g.mods.find(mm => can(mm[0])); UI.area = g.nome; go(m[0]); });
  $$('#nav a').forEach(x => x.classList.toggle('on', x.dataset.r === UI.route));
  refreshIcons($('#side')); updateBadge();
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
  S.excolab.filter(c => matchEmp(c) && norm([c.nome, c.cpf, c.matricula].join(' ')).includes(q)).forEach(c => add('user', c.nome, 'Colaborador · ' + (ctNome(c.contratoId) || '') + ' · ASO: ' + exVenc(c).sit, 'excolab'));
  S.documentos.filter(d => norm(d.nome + ' ' + d.categoria).includes(q)).forEach(d => add('file', d.nome, 'Documento · ' + (ctNome(d.contratoId) || empNome(d.empresaId)), 'documentos'));
  S.planos.filter(p => norm(p.problema + ' ' + p.oque + ' ' + p.quem).includes(q)).forEach(p => add('target', p.oque || p.problema, 'Plano de ação · ' + (p.status || ''), 'planos?id=' + p.id));
  S.certidoes.filter(c => norm(c.tipo + ' ' + c.numero).includes(q)).forEach(c => add('shield-check', c.tipo, empNome(c.empresaId) + ' · validade ' + fmtDate(c.validade), 'certidoes?id=' + c.id));
  NAV.filter(n => n.length > 1 && norm(n[1]).includes(q)).forEach(n => add(n[2], n[1], 'Módulo', n[0]));
  box.innerHTML = out.join('') || '<div class="empty small">Nenhum resultado.</div>'; box.style.display = 'block'; refreshIcons(box);
}
async function posCarga(local) {
  if (!local) { try { await loadAll(); } catch (e) { console.error('Preparação dos dados:', e); } }
  try { await corrigirAliasContratos(); } catch (e) { console.warn('Correção de contratos:', e); }
  try { await separarContratosUnificados(); } catch (e) { console.warn('Contratos separados:', e); }
  try { await corrigirFGTSPorEmpresa(); } catch (e) { console.warn('Correção FGTS:', e); }
  try { await exSeed(); } catch (e) { console.warn('Cadastros base de exames:', e); }
  if (UI.empresa && !emp(UI.empresa)) UI.empresa = '';
}
async function init() {
  setTheme(PREF.get('tema', window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  if (PREF.get('collapsed', false)) document.body.classList.add('collapsed');
  try { await DB.open(); }
  catch (e) { console.warn('IndexedDB indisponível, usando memória temporária:', e.message); DB.useMemory(); }
  if (CLOUD.ativo()) {
    for (const s of STORES) S[s] = []; S.usuarios = [];
    try { await CLOUD.init(); CLOUD.patchDB(); }
    catch (e) { console.error(e); document.body.insertAdjacentHTML('beforeend', `<div id="login"><div class="lg-box"><h2>Sem conexão com o banco de dados</h2><p>Não foi possível conectar ao banco compartilhado (Firebase). Verifique a internet e recarregue a página.</p><p class="small muted">${esc(e.message || '')}</p><button class="btn p" onclick="location.reload()">Tentar de novo</button></div></div>`); return; }
    const ft = $('#footTxt'); if (ft) ft.textContent = 'Dados no banco compartilhado (Firebase) · anexos ficam no computador de quem enviou';
    CLOUD.statusRede();
  } else {
    try { await loadAll(); } catch (e) { console.error(e); DB.useMemory(); for (const s of STORES) S[s] = []; await loadAll(); }
    await posCarga(true);
    if (DB.mem) { const bn = $('#memBanner'); bn.style.display = ''; }
  }
  if (UI.empresa && !emp(UI.empresa)) UI.empresa = '';
  const miss = ['Chart', 'XLSX', 'jspdf', 'PDFLib', 'lucide', 'JSZip'].filter(n => !libOk(n));
  if (miss.length) toast('Bibliotecas externas indisponíveis (sem internet?): ' + miss.join(', ') + '. Cadastros, checklists, cálculos e backup continuam funcionando.', 'warn', 9000);
  $('#selEmp').onchange = e => setEmpresa(e.target.value);
  $('#selComp').onchange = async e => { if (e.target.value === '__outra') { const v = await promptDlg('Informe a competência (AAAA-MM):', { multiline: false, def: curComp() }); if (v && /^\d{4}-\d{2}$/.test(v)) setComp(v); else { e.target.value = UI.comp; } return; } setComp(e.target.value); };
  $('#colltog').onclick = () => { document.body.classList.toggle('collapsed'); PREF.set('collapsed', document.body.classList.contains('collapsed')); };
  $('#mobtog').onclick = () => document.body.classList.toggle('mob-open');
  $('#themeBtn').onclick = () => { setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); render(); };
  $('#bellBtn').onclick = () => go('notificacoes');
  $('#side .brand').style.cursor = 'pointer'; $('#side .brand').title = 'Início — todas as áreas'; $('#side .brand').onclick = () => go('inicio');
  const gs = $('#gsearch'); gs.oninput = debounce(e => globalSearch(e.target.value), 200);
  gs.onkeydown = e => { if (e.key === 'Escape') { gs.value = ''; globalSearch(''); } };
  document.addEventListener('click', e => { if (!e.target.closest('.gsearch')) $('#gres').style.display = 'none'; if (e.target.closest('#gres a')) { $('#gres').style.display = 'none'; gs.value = ''; } if (e.target.closest('#nav a')) document.body.classList.remove('mob-open'); });
  document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); gs.focus(); } });
  document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g && !g.classList.contains('kpi')) { e.preventDefault(); go(g.dataset.go); } });
  window.addEventListener('popstate', () => route());
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#/"]'); if (!a || e.ctrlKey || e.metaKey) return; e.preventDefault(); go(a.getAttribute('href').slice(2)); }, true);
  window.addEventListener('beforeunload', () => { });
  if (CLOUD.on) {
    const user = await CLOUD.authPronto(); let s0 = null; try { s0 = JSON.parse(sessionStorage.getItem('gf360.sess') || 'null'); } catch (e) { }
    if (user && s0 && s0.userId === user.uid && Date.now() - s0.ts < 30 * 60000) {
      try { const u = await CLOUD.perfilDe(user.uid); if (!u || !u.ativo || !escoposUsuario(u).includes(s0.escopo)) throw new Error('acesso'); await CLOUD.carregar(); await posCarga(); Object.assign(SESS, s0, { perfil: u.perfil, nome: u.nome }); if (Date.now() - s0.ts >= acesso().inatividade * 60000) throw new Error('inatividade'); iniciarSessao(); }
      catch (e) { console.warn(e); Object.assign(SESS, { userId: null, nome: '', perfil: null, escopo: null, ts: 0 }); await CLOUD.sairAuth(); telaLogin(iniciarSessao); }
    } else { if (user) await CLOUD.sairAuth(); telaLogin(iniciarSessao); }
  } else { sessLoad(); if (SESS.perfil) iniciarSessao(); else telaLogin(iniciarSessao); }
  ['click', 'keydown'].forEach(ev => document.addEventListener(ev, toque, { passive: true }));
  setInterval(() => { if (SESS.perfil && Date.now() - SESS.ts > acesso().inatividade * 60000) sair('inatividade'); }, 30000);
  $('#logoutBtn').onclick = () => sair();
  setInterval(updateBadge, 60000);
  markSaved();
}
document.addEventListener('DOMContentLoaded', init);
