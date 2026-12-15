/* ===================== VIEWS: Dashboard, Empresas, Contratos, Prestação ===================== */
const V = {};
function kpiHTML(items) { return items.map(([l, v, ic, c, sub, goTo]) => `<div class="kpi" style="--c:${c || 'var(--navy)'}" ${goTo ? `data-go="${goTo}"` : ''}><div class="l">${icon(ic)} ${l}</div><div class="v">${v}</div>${sub ? `<div class="s">${sub}</div>` : ''}</div>`).join(''); }
function bindKpiGo(root) { $$('[data-go]', root).forEach(k => k.onclick = () => go(k.dataset.go)); }

V.dashboard = host => {
  const D = UI.f.dash = UI.f.dash || {};
  const ate = D.ate || (UI.comp && /^\d{4}-\d{2}$/.test(UI.comp) ? UI.comp : curComp());
  const de = D.de || ate;
  const P = compRange(de, ate);
  const R = P.length > 1 ? P : last12(ate);
  const F = r => matchEmp(r) && (!D.ct || r.contratoId === D.ct);
  const inP = r => P.includes(r.comp);
  const rec = S.receber.filter(r => F(r) && inP(r) && r.status !== 'Cancelado').map(r => Object.assign({ r }, CALC.rec(r)));
  const pag = S.pagar.filter(p => F(p) && inP(p) && p.status !== 'Cancelado').map(p => Object.assign({ p }, CALC.pag(p)));
  const nfs = S.notas.filter(n => F(n) && inP(n));
  const pre = S.prestacoes.filter(p => F(p) && inP(p)).map(p => CALC.prest(p));
  const ben = S.beneficios.filter(b => F(b) && inP(b));
  const fg = S.fgts.filter(f => F(f) && P.includes(f.comp));
  const dc = S.dctf.filter(d => empOk(d.empresaId) && inP(d));
  const certs = S.certidoes.filter(c => empOk(c.empresaId)).map(CALC.cert);
  const dr = dre({ comps: P, contratoId: D.ct, agrupar: 'total' }).TOTAL || { resultado: 0, margem: null, liquida: 0 };
  const prev = sum(rec, 'liquido'), receb = sum(rec, 'recebido'), atr = sum(rec.filter(x => x.st === 'Em atraso'), 'saldo'), pago = sum(pag, 'pago');
  const ativos = S.contratos.filter(c => !c.arquivado && (c.status || 'Ativo') === 'Ativo' && empOk(c.empresaId) && (!D.ct || c.id === D.ct)).length;
  const per = P.length === 1 ? fmtCompL(P[0]) : fmtComp(P[0]) + ' a ' + fmtComp(P[P.length - 1]);
  const vazio = !S.contratos.length;
  host.innerHTML = `${vazio ? `<div class="card" style="margin-bottom:14px;border-left:4px solid var(--verde)"><h3>${icon('rocket')} Primeiros passos</h3><p class="muted" style="margin-top:0">Nenhum contrato cadastrado. Importe a planilha <b>CHECKLIST PRESTAÇÃO DE CONTAS</b> para carregar clientes, postos, checklists individuais, regras de envio e controles de FGTS, com prévia e conferência antes de gravar.</p><div class="row"><button class="btn p" data-go="importacao">${icon('file-up')} Importar planilha original</button><button class="btn" data-go="contratos">${icon('plus')} Cadastrar contrato manualmente</button><button class="btn" id="dDemo">${icon('flask-conical')} Ativar modo demonstração</button></div></div>` : ''}
  <div class="toolbar"><b>${icon('calendar-range')} Período:</b><input type="month" id="dDe" value="${de}"><span>até</span><input type="month" id="dAte" value="${ate}"><select id="dCt" style="max-width:240px">${optList(ctOpts('Todos os clientes/contratos', true), D.ct)}</select><button class="btn sm" id="dReset">${icon('rotate-ccw')} Competência atual</button><span class="sp"></span><span class="muted small">${esc(per)} · ${UI.empresa ? esc(empNome(UI.empresa)) : 'Grupo consolidado'}</span><button class="btn sm" id="dPrint">${icon('printer')} Imprimir</button></div>
  <div class="kpis">${kpiHTML([
    ['Contratos ativos', ativos, 'file-check-2', 'var(--verde)', '', 'contratos'],
    ['Faturamento (NF emitidas)', fmtBRL(sum(nfs.filter(n => ['Emitida', 'Enviada'].includes(n.status)), 'valorBruto')), 'receipt-text', 'var(--navy)', nfs.length + ' nota(s) no período', 'notas'],
    ['Receita prevista', fmtBRL(prev), 'trending-up', 'var(--info)', 'Valor líquido dos títulos', 'receber'],
    ['Receita recebida', fmtBRL(receb), 'circle-dollar-sign', 'var(--ok)', prev ? fmtPct(receb / prev * 100) + ' do previsto' : '', 'receber'],
    ['Contas a receber', fmtBRL(sum(rec, 'saldo')), 'hand-coins', 'var(--info)', '', 'receber'],
    ['Contas a pagar', fmtBRL(sum(pag, 'saldo')), 'receipt', 'var(--warn)', '', 'pagar'],
    ['Despesas pagas', fmtBRL(pago), 'wallet', 'var(--err)', '', 'pagar'],
    ['Saldo financeiro', fmtBRL(receb - pago), 'scale', receb - pago >= 0 ? 'var(--ok)' : 'var(--err)', 'Recebido − pago no período', 'fluxo'],
    ['Inadimplência', fmtPct(prev ? atr / prev * 100 : null), 'alert-triangle', 'var(--err)', fmtBRL(atr) + ' em atraso', 'receber'],
    ['Resultado operacional', fmtBRL(dr.resultado), 'line-chart', dr.resultado >= 0 ? 'var(--ok)' : 'var(--err)', 'DRE gerencial', 'dre'],
    ['Margem de rentabilidade', fmtPct(dr.margem), 'percent', 'var(--verde)', 'Resultado ÷ receita líquida', 'dre'],
    ['NF emitidas', nfs.filter(n => ['Emitida', 'Enviada'].includes(n.status)).length, 'file-check', 'var(--ok)', '', 'notas'],
    ['NF pendentes', nfs.filter(n => n.status === 'Pendente').length, 'file-clock', 'var(--warn)', '', 'faturamento'],
    ['Prestações concluídas', pre.filter(x => x.cor === 'ok').length, 'clipboard-check', 'var(--ok)', 'Concluídas e enviadas', 'prestacao'],
    ['Prestações pendentes', pre.filter(x => x.apl && x.cor !== 'ok' && x.cor !== 'err').length, 'clipboard-list', 'var(--warn)', '', 'prestacao'],
    ['Prestações atrasadas', pre.filter(x => x.cor === 'err').length, 'clipboard-x', 'var(--err)', '', 'prestacao'],
    ['Benefícios processados', `${ben.filter(b => ['Concluído', 'Enviado'].includes(b.status)).length}/${ben.length}`, 'gift', 'var(--verde)', '', 'beneficios'],
    ['FGTS regularizados', `${fg.filter(f => ['Concluído', 'Enviado'].includes(f.status)).length}/${fg.length}`, 'landmark', 'var(--navy)', S.fgts.some(f => !f.ano) ? 'Há registros sem ano informado' : '', 'fgts'],
    ['Obrigações fiscais pendentes', dc.filter(d => !['Concluído', 'Enviado', 'Não aplicável'].includes(d.status)).length + fg.filter(f => !['Concluído', 'Enviado', 'Não aplicável'].includes(f.status)).length, 'scroll-text', 'var(--err)', 'DCTFWeb/INSS + FGTS', 'dctf'],
    ['Certidões a vencer', certs.filter(c => c.st === 'Próxima do vencimento').length, 'shield-alert', 'var(--warn)', certs.filter(c => c.st === 'Vencida').length + ' vencida(s)', 'certidoes']
  ])}</div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h3>${icon('bar-chart-3')} Receitas × despesas</h3><div class="chart-box"><canvas id="c1"></canvas></div></div>
    <div class="card"><h3>${icon('trending-up')} Evolução do faturamento mensal</h3><div class="chart-box"><canvas id="c2"></canvas></div></div>
    <div class="card"><h3>${icon('waves')} Fluxo de caixa realizado</h3><div class="chart-box"><canvas id="c3"></canvas></div></div>
    <div class="card"><h3>${icon('pie-chart')} Distribuição das despesas</h3><div class="chart-box"><canvas id="c6"></canvas></div></div>
    <div class="card"><h3>${icon('award')} Rentabilidade por contrato</h3><div class="chart-box" style="height:320px"><canvas id="c4"></canvas></div></div>
    <div class="card"><h3>${icon('user-x')} Inadimplência por cliente</h3><div class="chart-box" style="height:320px"><canvas id="c5"></canvas></div></div>
    <div class="card"><h3>${icon('clipboard-check')} Evolução das prestações de contas</h3><div class="chart-box"><canvas id="c7"></canvas></div></div>
    <div class="card"><h3>${icon('badge-check')} Conformidade documental</h3><div class="chart-box"><canvas id="c8"></canvas></div></div>
    <div class="card" style="grid-column:1/-1"><h3>${icon('building-2')} Comparativo financeiro entre empresas</h3><div class="chart-box"><canvas id="c9"></canvas></div></div>
  </div>`;
  bindKpiGo(host);
  const upd = () => { D.de = $('#dDe').value; D.ate = $('#dAte').value; if (D.de > D.ate) { const t = D.de; D.de = D.ate; D.ate = t; } D.ct = $('#dCt').value; render(); };
  $('#dDe').onchange = upd; $('#dAte').onchange = upd; $('#dCt').onchange = upd;
  $('#dReset').onclick = () => { UI.f.dash = {}; render(); };
  $('#dPrint').onclick = () => window.print();
  const dm = $('#dDemo'); if (dm) dm.onclick = () => go('configuracoes?tab=demo');
  const lbl = R.map(fmtComp);
  const recR = c => sum(S.receber.filter(r => F(r) && r.comp === c && r.status !== 'Cancelado'), r => CALC.rec(r).liquido);
  const pagR = c => sum(S.pagar.filter(p => F(p) && p.comp === c && p.status !== 'Cancelado'), p => CALC.pag(p).valor);
  const any = R.some(c => recR(c) || pagR(c));
  if (any) chart('c1', { type: 'bar', data: { labels: lbl, datasets: [{ label: 'Receitas', data: R.map(recR), backgroundColor: '#0F5A61', borderRadius: 4 }, { label: 'Despesas', data: R.map(pagR), backgroundColor: '#8A9299', borderRadius: 4 }] }, options: { scales: { y: { ticks: moneyTicks } } } }); else $('#c1').parentElement.innerHTML = noData();
  const fat = R.map(c => sum(S.notas.filter(n => F(n) && n.comp === c && ['Emitida', 'Enviada'].includes(n.status)), 'valorBruto'));
  if (fat.some(Boolean)) chart('c2', { type: 'line', data: { labels: lbl, datasets: [{ label: 'Faturamento bruto', data: fat, borderColor: '#2C8790', backgroundColor: 'rgba(15,90,97,.14)', fill: true, tension: .3 }] }, options: { scales: { y: { ticks: moneyTicks } } } }); else $('#c2').parentElement.innerHTML = noData('Sem notas fiscais emitidas no período.');
  const mv = movimentos().filter(m => !m.prev && (!D.ct || (S[m.ref.store].find(x => x.id === m.ref.id) || {}).contratoId === D.ct));
  const ent = R.map(c => sum(mv.filter(m => m.tipo === 'E' && m.data.slice(0, 7) === c), 'valor')), sai = R.map(c => sum(mv.filter(m => m.tipo === 'S' && m.data.slice(0, 7) === c), 'valor'));
  let acc = saldoInicialContas(); const sal = R.map((c, i) => acc += ent[i] - sai[i]);
  if (ent.some(Boolean) || sai.some(Boolean)) chart('c3', { type: 'bar', data: { labels: lbl, datasets: [{ type: 'line', label: 'Saldo acumulado', data: sal, borderColor: '#2563eb', tension: .3, yAxisID: 'y' }, { label: 'Entradas', data: ent, backgroundColor: '#2C8790' }, { label: 'Saídas', data: sai.map(v => -v), backgroundColor: '#f87171' }] }, options: { scales: { y: { ticks: moneyTicks } } } }); else $('#c3').parentElement.innerHTML = noData('Sem recebimentos/pagamentos realizados.');
  const cat = {}; pag.forEach(x => { const k = x.p.grupo || grupoTipo(x.p.categoria) || x.p.categoria || 'Outras'; cat[k] = (cat[k] || 0) + x.valor; });
  if (Object.keys(cat).length) chart('c6', { type: 'doughnut', data: { labels: Object.keys(cat), datasets: [{ data: Object.values(cat), backgroundColor: PAL }] }, options: { plugins: { legend: { position: 'right' } } } }); else $('#c6').parentElement.innerHTML = noData();
  const dc2 = dre({ comps: P, contratoId: D.ct, agrupar: 'contrato' }); const ks = Object.keys(dc2).filter(k => k !== '—' && dc2[k].liquida).sort((a, b) => dc2[b].resultado - dc2[a].resultado).slice(0, 15);
  if (ks.length) chart('c4', { type: 'bar', data: { labels: ks.map(ctNome), datasets: [{ label: 'Resultado operacional', data: ks.map(k => dc2[k].resultado), backgroundColor: ks.map(k => dc2[k].resultado >= 0 ? '#0F5A61' : '#dc2626') }] }, options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => fmtBRL(c.raw) + ' · margem ' + fmtPct(dc2[ks[c.dataIndex]].margem) } } }, scales: { x: { ticks: moneyTicks } } } }); else $('#c4').parentElement.innerHTML = noData('Rentabilidade requer receitas e despesas vinculadas a contratos.');
  const ina = {}; S.receber.filter(r => F(r) && r.status !== 'Cancelado').forEach(r => { const c = CALC.rec(r); if (c.st === 'Em atraso') ina[r.contratoId] = (ina[r.contratoId] || 0) + c.saldo; });
  const ik = Object.keys(ina).sort((a, b) => ina[b] - ina[a]).slice(0, 12);
  if (ik.length) chart('c5', { type: 'bar', data: { labels: ik.map(k => ctNome(k) || '—'), datasets: [{ label: 'Saldo em atraso', data: ik.map(k => ina[k]), backgroundColor: '#dc2626' }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { ticks: moneyTicks } } } }); else $('#c5').parentElement.innerHTML = noData('Nenhum título em atraso.');
  const pr = c => S.prestacoes.filter(p => F(p) && p.comp === c).map(CALC.prest);
  if (R.some(c => pr(c).length)) chart('c7', { type: 'bar', data: { labels: lbl, datasets: [{ label: 'Concluídas e enviadas', data: R.map(c => pr(c).filter(x => x.cor === 'ok').length), backgroundColor: '#16a34a' }, { label: 'Em andamento / pendentes', data: R.map(c => pr(c).filter(x => x.apl && !['ok', 'err'].includes(x.cor)).length), backgroundColor: '#d4a106' }, { label: 'Atrasadas', data: R.map(c => pr(c).filter(x => x.cor === 'err').length), backgroundColor: '#dc2626' }] }, options: { scales: { x: { stacked: true }, y: { stacked: true, ticks: { precision: 0 } } } } }); else $('#c7').parentElement.innerHTML = noData('Nenhum checklist gerado no período.');
  const its = S.prestacoes.filter(p => F(p) && inP(p)).flatMap(p => p.itens);
  const okN = its.filter(i => CALC.itemAplicavel(i) && i.status === 'ok').length, apN = its.filter(CALC.itemAplicavel).length;
  if (its.length) chart('c8', { type: 'doughnut', data: { labels: ['Concluídos', 'Pendentes', 'Não aplicáveis/dispensados'], datasets: [{ data: [okN, apN - okN, its.length - apN], backgroundColor: ['#16a34a', '#d4a106', '#94a3b8'] }] }, options: { cutout: '62%', plugins: { title: { display: true, text: 'Conformidade: ' + fmtPct(apN ? okN / apN * 100 : null) } } } }); else $('#c8').parentElement.innerHTML = noData('Nenhum checklist no período.');
  const es = visEmpresas().concat(UI.allowed ? [] : [{ id: '', nomeFantasia: 'Empresa não atribuída' }]); const er = es.map(e => sum(S.receber.filter(r => recEmp(r) === e.id && inP(r) && r.status !== 'Cancelado'), r => CALC.rec(r).liquido)), ed = es.map(e => sum(S.pagar.filter(p => recEmp(p) === e.id && inP(p) && p.status !== 'Cancelado'), p => CALC.pag(p).valor));
  if (er.some(Boolean) || ed.some(Boolean)) chart('c9', { type: 'bar', data: { labels: es.map(e => e.nomeFantasia || e.razaoSocial), datasets: [{ label: 'Receitas', data: er, backgroundColor: '#0F5A61' }, { label: 'Despesas', data: ed, backgroundColor: '#8A9299' }, { label: 'Resultado', data: er.map((v, i) => v - ed[i]), backgroundColor: '#2C8790' }] }, options: { scales: { y: { ticks: moneyTicks } } } }); else $('#c9').parentElement.innerHTML = noData('Sem lançamentos financeiros por empresa no período.');
};

V.empresas = host => {
  const per = UI.comp && /^\d{4}-\d{2}$/.test(UI.comp) ? [UI.comp] : null;
  host.innerHTML = `<div class="toolbar"><span class="muted">Gestão independente e consolidada. Use o seletor de empresa no topo para filtrar todo o sistema.</span><span class="sp"></span><button class="btn p" id="eNew">${icon('plus')} Nova empresa</button></div><div class="grid g3">${visEmpresas().map(e => {
    const cts = S.contratos.filter(c => c.empresaId === e.id && !c.arquivado);
    const inP = r => !per || per.includes(r.comp);
    const rec = sum(S.receber.filter(r => recEmp(r) === e.id && inP(r)), r => CALC.rec(r).recebido), des = sum(S.pagar.filter(p => recEmp(p) === e.id && inP(p)), p => CALC.pag(p).pago);
    const obr = S.dctf.filter(d => d.empresaId === e.id && !['Concluído', 'Enviado', 'Não aplicável'].includes(d.status)).length + S.certidoes.filter(c => c.empresaId === e.id && CALC.cert(c).st !== 'Válida').length;
    const d = dre({ comps: per || [...new Set(S.receber.map(r => r.comp))], empresaId: e.id, agrupar: 'total' }).TOTAL;
    return `<div class="card"><div class="row" style="align-items:flex-start;gap:12px"><div class="emp-logo ${e.logo || LOGO_PADRAO[grupoEmp(e)] ? 'has-img' : ''}" style="background:${e.logo || LOGO_PADRAO[grupoEmp(e)] ? 'transparent' : esc(e.cor || '#0A2D5E')}">${e.logo || LOGO_PADRAO[grupoEmp(e)] ? `<img src="${e.logo || LOGO_PADRAO[grupoEmp(e)]}" alt="">` : esc((e.nomeFantasia || e.razaoSocial || '?').slice(0, 2).toUpperCase())}</div><div style="flex:1;min-width:0"><b>${esc(e.razaoSocial)}</b><div class="small muted">${esc(e.nomeFantasia || '')} · CNPJ ${esc(e.cnpj || 'pendente')}</div><div style="margin-top:4px">${tag(e.status || 'Ativo')}</div></div></div>
    <dl class="kv" style="margin-top:12px"><dt>Responsável</dt><dd>${esc(e.responsavel || '—')}</dd><dt>Contatos</dt><dd>${esc([e.telefone, e.email].filter(Boolean).join(' · ') || '—')}</dd><dt>Endereço</dt><dd>${esc(e.endereco || '—')}</dd><dt>Contratos vinculados</dt><dd><a href="#/contratos" data-fe="${e.id}">${cts.length}</a></dd><dt>Receitas recebidas${per ? ' (' + fmtComp(per[0]) + ')' : ''}</dt><dd>${fmtBRL(rec)}</dd><dt>Despesas pagas</dt><dd>${fmtBRL(des)}</dd><dt>Margem operacional</dt><dd>${fmtPct(d ? d.margem : null)}</dd><dt>Obrigações/certidões pendentes</dt><dd>${obr ? `<span class="tag warn">${obr}</span>` : '<span class="tag ok">0</span>'}</dd></dl>
    <div class="row" style="margin-top:12px"><button class="btn sm" data-ee="${e.id}">${icon('pencil')} Editar</button><button class="btn sm" data-ef="${e.id}">${icon('filter')} Filtrar sistema</button><button class="btn sm d" data-ed="${e.id}">${icon('trash-2')}</button></div></div>`;
  }).join('')}</div>`;
  $('#eNew').onclick = () => empForm({});
  $$('[data-ee]', host).forEach(b => b.onclick = () => empForm(emp(b.dataset.ee)));
  $$('[data-ef], [data-fe]', host).forEach(b => b.onclick = e => { e.preventDefault(); setEmpresa(b.dataset.ef || b.dataset.fe); if (b.dataset.fe) go('contratos'); });
  $$('[data-ed]', host).forEach(b => b.onclick = async () => { const id = b.dataset.ed; const n = S.contratos.filter(c => c.empresaId === id).length; if (n) return toast(`Empresa possui ${n} contrato(s) vinculado(s). Reatribua-os antes de excluir.`, 'warn'); if (await confirmDlg('Excluir a empresa ' + esc(empNome(id)) + '?', { danger: true, ok: 'Excluir' })) { await removeRec('empresas', id); if (UI.empresa === id) setEmpresa(''); render(); } });
};
function empForm(e) {
  const fields = [{ k: 'razaoSocial', l: 'Razão social', req: true, w: 'w6' }, { k: 'nomeFantasia', l: 'Nome fantasia', w: 'w6' }, { k: 'cnpj', l: 'CNPJ', t: 'cnpj', w: 'w4' }, { k: 'status', l: 'Situação cadastral', t: 'select', opts: ['Ativo', 'Pendente de confirmação cadastral', 'Inativo'], def: 'Ativo', w: 'w4' }, { k: 'grupo', l: 'Grupo (acesso)', t: 'select', opts: ['Gradual', 'Corin'], req: true, def: () => SESS.escopo === 'Corin' ? 'Corin' : 'Gradual', w: 'w2' }, { k: 'cor', l: 'Cor', t: 'color', def: '#0A2D5E', w: 'w2' }, { k: 'endereco', l: 'Endereço', w: 'w12' }, { k: 'responsavel', l: 'Responsável', w: 'w4' }, { k: 'telefone', l: 'Telefone', t: 'tel', w: 'w4' }, { k: 'email', l: 'E-mail', t: 'email', w: 'w4' }, { k: 'obs', l: 'Observações', t: 'textarea', w: 'w12' }];
  openForm({ title: e.id ? 'Editar empresa' : 'Nova empresa', fields, rec: e, ic: 'building-2', extraBody: `<div class="f w12" style="margin-top:12px"><label>Logomarca (PNG/JPG até 400 KB) — exibida na tela de login e no menu</label><div class="row"><div class="emp-logo" id="lgPrev">${e.logo ? `<img src="${e.logo}">` : ''}</div><input type="file" id="lgFile" accept="image/png,image/jpeg,image/svg+xml"><button class="btn sm" id="lgRm" type="button">Remover</button></div></div>`,
    after: m => { let logo = e.logo || ''; m.logo = () => logo; $('#lgFile', m.el).onchange = ev => { const f = ev.target.files[0]; if (!f) return; if (f.size > 400 * 1024) { toast('Imagem acima de 400 KB.', 'warn'); return; } const rd = new FileReader(); rd.onload = () => { logo = rd.result; $('#lgPrev', m.el).innerHTML = `<img src="${logo}">`; }; rd.readAsDataURL(f); }; $('#lgRm', m.el).onclick = () => { logo = ''; $('#lgPrev', m.el).innerHTML = ''; }; },
    onSave: async (o, m) => { o.logo = m.logo(); await save('empresas', Object.assign(e, o)); aplicarEscopo(); toast('Empresa salva.', 'ok'); renderShell(); render(); } });
}
V.contratos = host => {
  host.innerHTML = `<div class="tabs"><button data-tab="lista" class="${(UI.qs.tab || 'lista') === 'lista' ? 'on' : ''}">Contratos</button><button data-tab="conf" class="${UI.qs.tab === 'conf' ? 'on' : ''}">Conferência de nomes e duplicidades</button></div><div id="ctb"></div>`;
  $$('[data-tab]', host).forEach(b => b.onclick = () => go('contratos?tab=' + b.dataset.tab));
  if (UI.qs.tab === 'conf') return conferenciaView($('#ctb', host));
  crudView('contratos', $('#ctb', host));
};
function conferenciaView(host) {
  const cs = S.contratos.filter(c => !c.arquivado); const pares = [];
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) { const s = Math.max(IMP.score(cs[i].nome, cs[j].nome), IMP.score(cs[j].nome, cs[i].nome)); if (s >= 0.5) pares.push({ a: cs[i], b: cs[j], s }); }
  const sem = cs.filter(c => !c.empresaId);
  host.innerHTML = `<div class="grid g2"><div class="card"><h3>${icon('git-compare')} Nomes semelhantes (${pares.length})</h3><p class="small muted" style="margin-top:0">O sistema não unifica contratos automaticamente. Confirme se são postos distintos ou unifique manualmente (o histórico é transferido para o contrato mantido).</p>${pares.length ? `<div class="tw"><table class="t"><thead><tr><th>Contrato A</th><th>Contrato B</th><th class="num">Similaridade</th><th></th></tr></thead><tbody>${pares.sort((x, y) => y.s - x.s).map((p, i) => { const ok = (p.a.distintos || []).includes(p.b.id); return `<tr><td>${esc(p.a.nome)}<div class="small muted">${esc(empNome(p.a.empresaId) || 'sem empresa')}</div></td><td>${esc(p.b.nome)}<div class="small muted">${esc(empNome(p.b.empresaId) || 'sem empresa')}</div></td><td class="num">${Math.round(p.s * 100)}%</td><td class="act">${ok ? '<span class="tag ok">Confirmados distintos</span>' : `<button class="btn sm" data-dist="${i}">Distintos</button><button class="btn sm" data-uni="${i}">Unificar…</button>`}</td></tr>`; }).join('')}</tbody></table></div>` : '<div class="empty">Nenhuma semelhança relevante.</div>'}</div>
  <div class="card"><h3>${icon('help-circle')} Contratos sem empresa atribuída (${sem.length})</h3><p class="small muted" style="margin-top:0">A empresa não é atribuída automaticamente quando não está claramente identificada. Sugestões vindas da importação aparecem abaixo para confirmação.</p>${sem.length ? `<div class="tw"><table class="t"><thead><tr><th>Contrato</th><th>Sugestão</th><th>Atribuir</th></tr></thead><tbody>${sem.map(c => `<tr><td>${esc(c.nome)}</td><td class="small">${c.sugestaoEmpresa ? esc(c.sugestaoEmpresa.nome) + '<div class="muted">' + esc(c.sugestaoEmpresa.motivo) + '</div>' : '<span class="muted">—</span>'}</td><td><select data-atr="${c.id}">${optList(empOpts('Selecione…'), (S.empresas.find(e => c.sugestaoEmpresa && norm(e.razaoSocial) === norm(c.sugestaoEmpresa.nome)) || {}).id || '')}</select> <button class="btn sm p" data-atrok="${c.id}">OK</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Todos os contratos possuem empresa.</div>'}</div></div>`;
  refreshIcons(host);
  $$('[data-dist]', host).forEach(b => b.onclick = async () => { const p = pares[+b.dataset.dist]; p.a.distintos = [...new Set((p.a.distintos || []).concat(p.b.id))]; await save('contratos', p.a, { desc: 'Confirmados distintos: ' + p.a.nome + ' × ' + p.b.nome }); render(); });
  $$('[data-uni]', host).forEach(b => b.onclick = async () => { const p = pares[+b.dataset.uni]; const m = modal({ title: 'Unificar contratos', size: 'sm', body: `<p>Qual contrato deve ser <b>mantido</b>? Todos os registros (checklists, financeiro, documentos) do outro serão transferidos e ele será arquivado.</p><label class="row"><input type="radio" name="keep" value="a" checked> ${esc(p.a.nome)}</label><label class="row"><input type="radio" name="keep" value="b"> ${esc(p.b.nome)}</label>`, foot: `<button class="btn" data-x>Cancelar</button><button class="btn d" id="unok">Unificar</button>` }); $('#unok', m.el).onclick = async () => { const keep = $('input[name=keep]:checked', m.el).value === 'a' ? p.a : p.b, drop = keep === p.a ? p.b : p.a; await unificar(keep, drop); m.close(); render(); }; });
  $$('[data-atrok]', host).forEach(b => b.onclick = async () => { const c = ct(b.dataset.atrok), v = $(`[data-atr="${c.id}"]`, host).value; if (!v) return toast('Selecione a empresa.', 'warn'); c.empresaId = v; await save('contratos', c, { desc: 'Empresa atribuída na conferência: ' + c.nome }); S.prestacoes.filter(p => p.contratoId === c.id).forEach(p => p.empresaId = v); await saveMany('prestacoes', S.prestacoes.filter(p => p.contratoId === c.id)); toast('Empresa atribuída.', 'ok'); render(); });
}
async function unificar(keep, drop, silent) {
  for (const st of ['prestacoes', 'controle', 'receber', 'pagar', 'notas', 'beneficios', 'folha', 'fgts', 'rescisoes', 'planos', 'documentos', 'medicoes']) {
    const arr = S[st].filter(r => r.contratoId === drop.id);
    for (const r of arr) {
      if (st === 'prestacoes' || st === 'controle') { const nid = keep.id + '|' + r.comp; if (S[st].some(x => x.id === nid)) { r.obs = (r.obs || '') + ' [unificado de ' + drop.nome + ']'; await DB.del(st, r.id); S[st] = S[st].filter(x => x !== r); r.id = nid + '|' + drop.id.slice(0, 4); } else { await DB.del(st, r.id); S[st] = S[st].filter(x => x !== r); r.id = nid; } }
      r.contratoId = keep.id; await save(st, r, { silent: true });
    }
  }
  drop.arquivado = true; drop.unificadoEm = keep.id; drop.obs = (drop.obs || '') + `\nUnificado em ${keep.nome} em ${fmtDate(today())}.`; await save('contratos', drop, { desc: 'Unificação: ' + drop.nome + ' → ' + keep.nome });
  if (!silent) toast('Contratos unificados.', 'ok');
}
/* Contratos do controle geral (Planilha1) confirmados pelo usuário: TRADE CENTER CORIN = CT-025, TRADE CENTER = CT-026 */
async function corrigirAliasContratos() {
  let n = 0;
  for (const [nome, cod] of [['TRADE CENTER CORIN', 'CT-025'], ['TRADE CENTER', 'CT-026']]) {
    const keep = S.contratos.find(c => !c.arquivado && c.codigo && IMP.normI(c.codigo) === IMP.normI(cod));
    const drop = S.contratos.find(c => !c.arquivado && !c.codigo && c !== keep && IMP.normI(c.nome) === nome);
    if (keep && drop) { await unificar(keep, drop, true); n++; }
  }
  return n;
}
/* Contrato arquivado por unificação → contrato ativo em que foi unificado (campo unificadoEm ou texto "Unificado em NOME em dd/mm/aaaa") */
function alvoUnificacao(c) {
  if (!c || !c.arquivado) return null;
  if (c.unificadoEm) { const k = S.contratos.find(x => x.id === c.unificadoEm && !x.arquivado); if (k) return k; }
  const m = /Unificado em (.+?) em \d{2}\/\d{2}\/\d{4}/.exec(c.obs || ''); if (!m) return null;
  return S.contratos.find(x => !x.arquivado && x !== c && IMP.normI(x.nome) === IMP.normI(m[1])) || null;
}
/* Contratos que o usuário pediu para manter separados (CT-025 Trade Center Corin / CT-026 Trade Center).
   Se um backup ou dados antigos trouxerem a unificação de volta, desfaz: reativa o contrato e devolve os lançamentos
   importados pelo código de contrato escrito na planilha. O FGTS depois segue a empresa do lançamento. */
const MANTER_SEPARADOS = [['CT-025', 'CT-026']];
const codPlanilha = r => { const seg = String(r.importKey || '').split('|')[5] || ''; const m = /^CT\s*-?\s*0*(\d+)/i.exec(seg.trim()); return m ? 'CT-' + m[1].padStart(3, '0') : ''; };
async function separarContratosUnificados() {
  let n = 0;
  for (const par of MANTER_SEPARADOS) {
    for (const cod of par) {
      if (S.contratos.some(c => !c.arquivado && c.codigo === cod)) continue;
      const c = S.contratos.find(x => x.arquivado && x.codigo === cod && alvoUnificacao(x) && par.includes(alvoUnificacao(x).codigo));
      if (!c) continue;
      const alvo = alvoUnificacao(c);
      c.arquivado = false; delete c.unificadoEm; c.obs = (c.obs || '').split('\n').filter(l => !/^Unificado em /.test(l.trim())).join('\n').trim();
      await save('contratos', c, { desc: `Contrato ${cod} reativado: mantido separado de ${alvo.codigo} (a unificação tinha voltado com dados antigos)` });
      for (const st of ['pagar', 'receber', 'notas']) {
        const mov = S[st].filter(r => r.contratoId === alvo.id && codPlanilha(r) === cod && !(st === 'pagar' && /^FGTS/i.test(r.categoria || '')));
        mov.forEach(r => { r.contratoId = c.id; });
        if (mov.length) await saveMany(st, mov, `${mov.length} lançamento(s) devolvido(s) ao ${cod} pelo código da planilha`);
      }
      // FGTS: vale a empresa do lançamento
      const fg = S.pagar.filter(r => r.contratoId === alvo.id && /^FGTS/i.test(r.categoria || '') && r.empresaId === c.empresaId && r.empresaId !== alvo.empresaId);
      fg.forEach(r => { r.contratoId = c.id; }); if (fg.length) await saveMany('pagar', fg, `FGTS devolvido ao ${cod} pela empresa do lançamento`);
      n++;
    }
  }
  if (n && typeof sincronizarFGTS === 'function') await sincronizarFGTS();
  return n;
}

/* ---------- Prestação de contas ---------- */
V.prestacao = host => {
  const tab = UI.qs.ct ? 'ck' : (UI.qs.tab || 'acomp');
  host.innerHTML = `<div class="tabs"><button data-tab="acomp" class="${tab === 'acomp' ? 'on' : ''}">${icon('layout-list')} Acompanhamento</button><button data-tab="controle" class="${tab === 'controle' ? 'on' : ''}">${icon('table-2')} Controle geral mensal</button><button data-tab="ck" class="${tab === 'ck' ? 'on' : ''}">${icon('list-checks')} Checklist por contrato</button></div><div id="pcb"></div>`;
  $$('[data-tab]', host).forEach(b => b.onclick = () => go('prestacao?tab=' + b.dataset.tab));
  const b = $('#pcb', host);
  if (tab === 'controle') return controleView(b);
  if (tab === 'ck') return checklistView(b);
  acompView(b);
};
function compAtual() { return UI.comp && UI.comp !== '*' ? UI.comp : curComp(); }
function compReal() { return /^\d{4}-\d{2}$/.test(UI.comp || '') ? UI.comp : curComp(); }
function compBar(host, extra = '', c = compAtual()) { const rec = S.competencias.find(x => x.id === c);
  return `<div class="toolbar"><b>${icon('calendar')} ${esc(fmtCompL(c))}</b>${rec ? tag(rec.status) : (c === 'SEM' ? '<span class="tag warn">Dados importados sem competência</span>' : '<span class="tag warn">Competência não aberta</span>')}${!rec && c !== 'SEM' ? `<button class="btn sm p" data-opencomp="${c}">${icon('calendar-plus')} Abrir competência</button>` : ''}${extra}</div>`;
}
function bindCompBar(host) { $$('[data-opencomp]', host).forEach(b => b.onclick = () => abrirCompetencia(b.dataset.opencomp)); }
function acompView(host) {
  const c = compAtual();
  const F = UI.f.acomp = UI.f.acomp || {};
  let rows = S.prestacoes.filter(p => p.comp === c && matchEmp(p)).map(p => Object.assign({ id: p.id, p }, CALC.prest(p)));
  const all = rows;
  if (F.cor) rows = rows.filter(r => F.cor === 'none' ? (r.cor === '' && r.apl) : r.cor === F.cor);
  if (F.q) rows = rows.filter(r => norm(ctNome(r.p.contratoId)).includes(norm(F.q)));
  host.innerHTML = compBar(host, `<span class="sp"></span><div class="gsearch"><i data-lucide="search"></i><input id="aq" placeholder="Buscar cliente…" value="${esc(F.q || '')}"></div><select id="acor"><option value="">Todas as situações</option>${optList([{ v: 'err', l: 'Vermelho — vencida e não enviada' }, { v: 'warn', l: 'Amarelo — parcial / próxima do vencimento' }, { v: 'info', l: 'Azul — em andamento / aguardando envio' }, { v: 'ok', l: 'Verde — concluída e enviada' }, { v: 'none', l: 'Não iniciada' }], F.cor)}</select>${exportMenu()}`) +
    `<div class="kpis" style="margin-bottom:14px">${kpiHTML([['Checklists na competência', all.length, 'clipboard-list', 'var(--navy)'], ['Concluídas e enviadas', all.filter(r => r.cor === 'ok').length, 'clipboard-check', 'var(--ok)'], ['Preparadas aguardando envio', all.filter(r => r.st.startsWith('Preparada')).length, 'send', 'var(--info)'], ['Parciais / próximas', all.filter(r => r.cor === 'warn').length, 'clock', 'var(--warn)'], ['Atrasadas', all.filter(r => r.cor === 'err').length, 'alarm-clock', 'var(--err)'], ['Conformidade média', fmtPct(all.filter(r => r.pct !== null).length ? sum(all.filter(r => r.pct !== null), 'pct') / all.filter(r => r.pct !== null).length : null), 'gauge', 'var(--verde)']])}</div>
    <div id="atb"></div>${!all.length ? `<div class="card" style="margin-top:12px">${c === 'SEM' ? 'Sem checklists importados sem competência.' : 'Nenhum checklist gerado nesta competência. Clique em <b>Abrir competência</b> para gerar os checklists de todos os contratos ativos a partir de seus modelos e regras.'}</div>` : ''}`;
  bindCompBar(host);
  $('#aq', host).oninput = debounce(e => { F.q = e.target.value; acompView(host); refreshIcons(host); $('#aq', host).focus(); $('#aq', host).setSelectionRange(99, 99); }, 350);
  $('#acor', host).onchange = e => { F.cor = e.target.value; acompView(host); };
  const cols = [{ k: 'sem', l: '', sort: false, f: r => `<span class="sem ${r.cor}" title="${esc(r.st)}"></span>` }, { k: 'cli', l: 'Cliente', f: r => `<a href="#/prestacao?ct=${r.p.contratoId}&comp=${r.p.comp}"><b>${esc(ctNome(r.p.contratoId))}</b></a>`, v: r => ctNome(r.p.contratoId), x: r => ctNome(r.p.contratoId) }, { k: 'emp', l: 'Empresa', f: r => esc(empNome(recEmp(r.p)) || '—'), v: r => empNome(recEmp(r.p)), x: r => empNome(recEmp(r.p)) }, { k: 'comp', l: 'Competência', f: r => fmtComp(r.p.comp), x: r => fmtComp(r.p.comp) }, { k: 'limite', l: 'Data limite', f: r => fmtDate(r.limite) + (r.dl !== null && !r.enviado ? `<div class="small ${r.dl < 0 ? '' : 'muted'}" style="${r.dl < 0 ? 'color:var(--err)' : ''}">${r.dl < 0 ? -r.dl + ' dia(s) de atraso' : r.dl === 0 ? 'vence hoje' : 'em ' + r.dl + ' dia(s)'}</div>` : ''), v: r => r.limite, x: r => fmtDate(r.limite) }, { k: 'apl', l: 'Aplicáveis', num: true }, { k: 'ok', l: 'Concluídos', num: true }, { k: 'pend', l: 'Pendentes', num: true }, { k: 'pct', l: '% conclusão', f: r => r.pct === null ? '<span class="tag">N/A</span>' : `<div class="row" style="gap:6px;flex-wrap:nowrap"><div class="bar" style="flex:1"><i style="width:${r.pct}%;background:${r.pct === 100 ? 'var(--ok)' : r.pct > 0 ? 'var(--warn)' : 'var(--mute)'}"></i></div><span class="small">${fmtNum(r.pct, 0)}%</span></div>`, v: r => r.pct ?? -1, x: r => r.pct === null ? 'N/A' : round2(r.pct) }, { k: 'resp', l: 'Responsável', f: r => esc(r.p.resp || '—'), x: r => r.p.resp || '' }, { k: 'env', l: 'Envio', f: r => tag(r.p.envioStatus || 'Não enviado') + (r.p.dataEnvio ? `<div class="small muted">${fmtDate(r.p.dataEnvio)}</div>` : ''), v: r => r.p.envioStatus, x: r => (r.p.envioStatus || 'Não enviado') + (r.p.dataEnvio ? ' ' + fmtDate(r.p.dataEnvio) : '') }, { k: 'comprov', l: 'Comprovante', f: r => r.p.comprovanteEnvio && r.p.comprovanteEnvio.length ? `<button class="btn sm" data-vd="${r.p.comprovanteEnvio[0]}">${icon('eye')}</button>` : '—', x: r => r.p.comprovanteEnvio && r.p.comprovanteEnvio.length ? 'Sim' : 'Não' }, { k: 'st', l: 'Situação', f: r => `<span class="tag ${r.cor === '' ? '' : r.cor}">${esc(r.st)}</span>`, x: r => r.st }];
  renderTable($('#atb', host), { id: 'acomp', rows, cols, defSort: { k: 'limite', d: 'asc' }, actions: r => `<button class="btn sm" data-ck="${r.p.contratoId}">${icon('list-checks')} Abrir</button><button class="btn sm" data-pdf="${r.id}" title="Checklist em PDF">${icon('file-down')}</button>`,
    bind: h => { $$('[data-ck]', h).forEach(b => b.onclick = () => go(`prestacao?ct=${b.dataset.ck}&comp=${c}`)); $$('[data-pdf]', h).forEach(b => b.onclick = () => checklistPDF(S.prestacoes.find(p => p.id === b.dataset.pdf))); $$('[data-vd]', h).forEach(b => b.onclick = () => viewDoc(b.dataset.vd)); } });
  bindExport(host, () => ({ title: 'Acompanhamento das prestações de contas', cols: cols.filter(x => x.k !== 'sem'), rows: TABLES.acomp.sorted, periodo: fmtCompL(c), filtros: [UI.empresa ? 'Empresa: ' + empNome(UI.empresa) : '', F.cor ? 'Situação: ' + F.cor : '', F.q ? 'Busca: ' + F.q : ''].filter(Boolean).join(' · ') }));
  refreshIcons(host);
}
const CTRL_COLS = [['nf', 'Nota fiscal'], ['pc', 'Prestação de contas'], ['va', 'VA'], ['cesta', 'Cesta básica'], ['vt', 'VT'], ['fgts', 'FGTS'], ['inss', 'INSS'], ['folha', 'Folha de pagamento']];
function controleView(host) {
  const c = compAtual(); const F = UI.f.ctrl = UI.f.ctrl || {};
  let rows = S.controle.filter(r => r.comp === c && matchEmp(r)).map(r => Object.assign(r, { _c: CALC.ctrl(r) }));
  if (F.q) rows = rows.filter(r => norm(ctNome(r.contratoId)).includes(norm(F.q)));
  if (F.st) rows = rows.filter(r => r._c.st === F.st);
  const fechada = compFechada(c);
  host.innerHTML = compBar(host, `<span class="sp"></span><div class="gsearch"><i data-lucide="search"></i><input id="cq" placeholder="Buscar cliente…" value="${esc(F.q || '')}"></div><select id="cst"><option value="">Status geral: todos</option>${optList(STATUS8, F.st)}</select><span id="cbat"></span>${exportMenu()}<button class="btn" id="cadd">${icon('plus')} Linha</button>`) +
    `${fechada ? '<div class="card" style="margin-bottom:10px;border-left:4px solid var(--mute)">Competência encerrada — edição bloqueada. Reabra em Configurações › Competências mediante justificativa.</div>' : ''}<p class="small muted" style="margin:0 0 8px">Valores booleanos importados da planilha original: VERDADEIRO → <b>Concluído</b>, FALSO → <b>Não iniciado</b> (nenhum item é presumido como atrasado). Edite o status diretamente nas células.</p><div id="ctb2"></div>`;
  bindCompBar(host);
  const sel = st => `<select class="st" ${fechada ? 'disabled' : ''} data-fld>${STATUS8.map(s => `<option ${s === st ? 'selected' : ''}>${s}</option>`).join('')}</select>`;
  const cols = [empCol, { k: 'cli', l: 'Cliente / posto', f: r => `<b>${esc(ctNome(r.contratoId))}</b>`, v: r => ctNome(r.contratoId), x: r => ctNome(r.contratoId) }, compCol]
    .concat(CTRL_COLS.map(([k, l]) => ({ k, l, f: r => sel(r[k] || 'Não iniciado').replace('data-fld', `data-fld="${k}"`).replace('class="st"', `class="st tag ${stClass(r[k] || 'Não iniciado')}"`), x: r => r[k] || 'Não iniciado' })))
    .concat([{ k: 'prazo', l: 'Prazo de entrega', f: r => `<input type="date" data-fld="prazo" value="${esc(r.prazo || '')}" ${fechada ? 'disabled' : ''} style="width:130px">`, v: r => r.prazo, x: r => fmtDate(r.prazo) }, { k: 'resp', l: 'Responsável', f: r => `<input data-fld="resp" list="dl_resp2" value="${esc(r.resp || '')}" ${fechada ? 'disabled' : ''} style="width:120px">`, x: r => r.resp || '' }, { k: 'pct', l: '% conclusão', f: r => r._c.pct === null ? 'N/A' : `<div class="bar" title="${fmtNum(r._c.pct, 0)}%"><i style="width:${r._c.pct}%"></i></div><span class="small">${fmtNum(r._c.pct, 0)}%</span>`, v: r => r._c.pct ?? -1, x: r => r._c.pct === null ? 'N/A' : round2(r._c.pct) }, { k: 'stg', l: 'Status geral', f: r => tag(r._c.st), v: r => r._c.st, x: r => r._c.st }, { k: 'obs', l: 'Observações', f: r => `<input data-fld="obs" value="${esc(r.obs || '')}" ${fechada ? 'disabled' : ''} style="width:160px">`, x: r => r.obs || '' }, { k: 'ck', l: 'Checklist', f: r => { const p = S.prestacoes.find(x => x.id === r.contratoId + '|' + r.comp); const k = p ? CALC.prest(p) : null; return k ? `<a href="#/prestacao?ct=${r.contratoId}&comp=${r.comp}">${fmtPct(k.pct)}</a>` : '—'; }, x: r => { const p = S.prestacoes.find(x => x.id === r.contratoId + '|' + r.comp); return p ? fmtPct(CALC.prest(p).pct) : ''; } }]);
  renderTable($('#ctb2', host), { id: 'ctrl', rows, cols, select: !fechada, pageSize: 50, actions: r => `<button class="btn sm" data-plano="${r.id}" title="Gerar plano de ação">${icon('target')}</button><button class="btn sm d" data-cdel="${r.id}">${icon('trash-2')}</button>`,
    onSel: s => drawBat(s),
    bind: h => {
      h.addEventListener('change', async e => { const el = e.target.closest('[data-fld]'); if (!el || !el.dataset.fld) return; const r = S.controle.find(x => x.id === el.closest('tr').dataset.id); const k = el.dataset.fld; const de = r[k]; r[k] = el.value; (r.hist = r.hist || []).push({ ts: Date.now(), campo: k, de, para: el.value }); await save('controle', r, { desc: `Controle ${ctNome(r.contratoId)} ${fmtComp(r.comp)}: ${k} ${de || '—'} → ${el.value}` }); if (k === 'resp') addResp(el.value); const tr = el.closest('tr'); r._c = CALC.ctrl(r); if (el.tagName === 'SELECT') el.className = 'st tag ' + stClass(el.value); tr.querySelector('td:nth-last-child(4)') && null; controleRefreshRow(tr, r); });
      $$('[data-cdel]', h).forEach(b => b.onclick = async () => { if (await confirmDlg('Excluir esta linha do controle mensal?', { danger: true, ok: 'Excluir' })) { await removeRec('controle', b.dataset.cdel); render(); } });
      $$('[data-plano]', h).forEach(b => b.onclick = () => { const r = S.controle.find(x => x.id === b.dataset.plano); const pend = CTRL_COLS.filter(([k]) => r[k] && !['Concluído', 'Enviado', 'Não aplicável'].includes(r[k])).map(([, l]) => l); editRec('planos', { problema: `Pendências no controle mensal ${fmtComp(r.comp)} — ${ctNome(r.contratoId)}: ${pend.join(', ') || 'verificar'}`, contratoId: r.contratoId, empresaId: recEmp(r), origemTxt: 'Controle geral mensal ' + fmtComp(r.comp), prazo: r.prazo, quem: r.resp, prioridade: 'Média' }); });
    } });
  const drawBat = s => { const el = $('#cbat', host); if (!s || !s.size) { el.innerHTML = ''; return; } el.innerHTML = `<span class="row"><span class="tag info">${s.size} selecionada(s)</span><select id="bcol">${optList(CTRL_COLS.map(([v, l]) => ({ v, l })))}</select><select id="bval">${optList(STATUS8)}</select><button class="btn sm p" id="bapl">Aplicar em lote</button></span>`; $('#bapl', el).onclick = async () => { const k = $('#bcol', el).value, v = $('#bval', el).value; const arr = [...s].map(id => S.controle.find(x => x.id === id)).filter(Boolean); arr.forEach(r => { (r.hist = r.hist || []).push({ ts: Date.now(), campo: k, de: r[k], para: v }); r[k] = v; }); await saveMany('controle', arr, `Controle em lote: ${k} → ${v} (${arr.length})`); s.clear(); toast('Atualização em lote concluída.', 'ok'); render(); }; };
  $('#cq', host).oninput = debounce(e => { F.q = e.target.value; controleView(host); const i = $('#cq', host); i.focus(); i.setSelectionRange(99, 99); }, 350);
  $('#cst', host).onchange = e => { F.st = e.target.value; controleView(host); };
  $('#cadd', host).onclick = () => { if (fechada) return toast('Competência encerrada.', 'warn'); const m = modal({ title: 'Adicionar contrato ao controle', size: 'sm', body: `<select id="nct" style="width:100%">${optList(ctOpts('Selecione', false).filter(o => !o.v || !S.controle.some(r => r.id === o.v + '|' + c)))}</select>`, foot: `<button class="btn" data-x>Cancelar</button><button class="btn p" id="nok">Adicionar</button>` }); $('#nok', m.el).onclick = async () => { const v = $('#nct', m.el).value; if (!v) return; await save('controle', novaLinhaCtrl(ct(v), c)); m.close(); render(); }; };
  bindExport(host, () => ({ title: 'Controle geral mensal', cols, rows: TABLES.ctrl.sorted, periodo: fmtCompL(c), filtros: [F.q ? 'Busca: ' + F.q : '', F.st ? 'Status: ' + F.st : ''].filter(Boolean).join(' · ') }));
  host.insertAdjacentHTML('beforeend', `<datalist id="dl_resp2">${(cfg().responsaveis || []).map(r => `<option value="${esc(r)}">`).join('')}</datalist>`);
  refreshIcons(host);
}
function controleRefreshRow(tr, r) { const cells = tr.children; const off = TABLES.ctrl.select ? 1 : 0; const idx = TABLES.ctrl.cols.findIndex(c => c.k === 'pct') + off; const idx2 = TABLES.ctrl.cols.findIndex(c => c.k === 'stg') + off; cells[idx].innerHTML = TABLES.ctrl.cols.find(c => c.k === 'pct').f(r); cells[idx2].innerHTML = tag(r._c.st); }
const novaLinhaCtrl = (c, comp) => ({ id: c.id + '|' + comp, contratoId: c.id, empresaId: c.empresaId || '', comp, nf: 'Não iniciado', pc: 'Não iniciado', va: 'Não iniciado', cesta: 'Não iniciado', vt: 'Não iniciado', fgts: 'Não iniciado', inss: 'Não iniciado', folha: 'Não iniciado', prazo: CALC.prazoPrest(c, comp), resp: c.respInterno || '', obs: '' });

function checklistView(host) {
  const cid = UI.qs.ct || UI.f.ckct || ''; const comp = UI.qs.comp || compAtual();
  UI.f.ckct = cid;
  const lista = S.contratos.filter(c => !c.arquivado && empOk(c.empresaId)).sort((a, b) => a.nome.localeCompare(b.nome));
  const head = `<div class="toolbar"><select id="kct" style="min-width:260px">${optList([{ v: '', l: 'Selecione o contrato…' }].concat(lista.map(c => ({ v: c.id, l: c.nome }))), cid)}</select><input type="month" id="kcomp" value="${comp === 'SEM' ? '' : comp}">${S.prestacoes.some(p => p.contratoId === cid && p.comp === 'SEM') ? `<button class="btn sm ${comp === 'SEM' ? 'n' : ''}" id="ksem">Importado sem competência</button>` : ''}<span class="sp"></span><span id="kact"></span></div>`;
  host.innerHTML = head + '<div id="kbody"></div>';
  const nav = (c2, cp) => go(`prestacao?ct=${c2}&comp=${cp}`);
  $('#kct', host).onchange = e => nav(e.target.value, comp); $('#kcomp', host).onchange = e => e.target.value && nav(cid, e.target.value);
  const ks = $('#ksem', host); if (ks) ks.onclick = () => nav(cid, 'SEM');
  const body = $('#kbody', host);
  if (!cid) { body.innerHTML = `<div class="empty">${icon('list-checks')}Selecione um contrato para visualizar o checklist de prestação de contas.</div>`; refreshIcons(host); return; }
  const c = ct(cid); const p = S.prestacoes.find(x => x.id === cid + '|' + comp);
  if (!p) { body.innerHTML = `<div class="card"><p>Não há checklist de <b>${esc(c.nome)}</b> para <b>${esc(fmtCompL(comp))}</b>.</p><button class="btn p" id="kgen">${icon('list-plus')} Gerar checklist a partir do modelo do contrato</button></div>`; $('#kgen', host).onclick = async () => { await getPrest(cid, comp); render(); }; refreshIcons(host); return; }
  drawChecklist(body, p, c);
  $('#kact', host).innerHTML = `<button class="btn sm" id="kreg">${icon('settings-2')} Regras</button>${c.portal ? `<a class="btn sm" href="${esc(c.portal)}" target="_blank" rel="noopener">${icon('external-link')} Acessar portal</a>` : ''}<button class="btn sm" id="kpdf">${icon('file-down')} Checklist PDF</button><button class="btn sm" id="kpac">${icon('package')} Pacote documental</button><button class="btn sm p" id="kenv">${icon('send')} Registrar envio</button>`;
  refreshIcons(host);
  $('#kreg', host).onclick = () => editRegras(c); $('#kpdf', host).onclick = () => checklistPDF(p); $('#kpac', host).onclick = () => pacoteDlg(p); $('#kenv', host).onclick = () => envioDlg(p);
}
function drawChecklist(body, p, c) {
  const k = CALC.prest(p); const fechada = compFechada(p.comp) || p.envioStatus === 'Enviado';
  const emCat = cat => (c.emailsCat || {})[cat] || c.emailsEnvio || '';
  const grupos = {}; p.itens.forEach(it => (grupos[it.cat] = grupos[it.cat] || []).push(it));
  body.innerHTML = `<div class="grid g4" style="margin-bottom:14px">
    <div class="card"><div class="small muted">Cliente</div><b>${esc(c.nome)}</b><div class="small">${esc(empNome(c.empresaId) || 'Empresa não atribuída')}</div><div class="small muted">${esc([c.administradora, c.sindico].filter(Boolean).join(' · '))}</div></div>
    <div class="card"><div class="small muted">Competência · data limite</div><b>${esc(fmtCompL(p.comp))}</b><div>${fmtDate(k.limite)} ${k.dl !== null && !k.enviado ? (k.dl < 0 ? `<span class="tag err">${-k.dl} dia(s) de atraso</span>` : `<span class="tag ${k.dl <= 3 ? 'warn' : 'info'}">em ${k.dl} dia(s)</span>`) : ''}</div><div class="small muted">Envio: ${esc(c.envio || '—')}${c.unificado ? ' · arquivo unificado' : ''}${c.impresso ? ' · via impressa' : ''}</div></div>
    <div class="card"><div class="small muted">Conclusão (${k.ok}/${k.apl} aplicáveis · ${k.na} N/A)</div><b style="font-size:20px">${fmtPct(k.pct)}</b><div class="bar" style="margin-top:6px"><i style="width:${k.pct || 0}%;background:${k.pct === 100 ? 'var(--ok)' : 'var(--warn)'}"></i></div><div class="small" style="margin-top:4px"><span class="tag ${k.cor}">${esc(k.st)}</span></div></div>
    <div class="card"><div class="small muted">Envio da prestação</div>${tag(p.envioStatus || 'Não enviado')} <span class="small">${p.dataEnvio ? fmtDate(p.dataEnvio) : ''}</span><div class="small muted" style="margin-top:4px">Responsável</div><input id="kresp" list="dl_resp3" value="${esc(p.resp || '')}" style="width:100%" ${fechada ? 'disabled' : ''}></div></div>
    ${c.regrasObs ? `<div class="card" style="margin-bottom:12px;border-left:4px solid var(--info)"><b>${icon('info')} Regras do cliente:</b> ${esc(c.regrasObs)}</div>` : ''}
    ${fechada ? `<div class="card" style="margin-bottom:12px;border-left:4px solid var(--mute)">${p.envioStatus === 'Enviado' ? 'Prestação registrada como enviada — itens bloqueados. Use "Registrar envio" para reabrir.' : 'Competência encerrada — edição bloqueada.'}</div>` : ''}
    <div class="toolbar"><span class="small muted">OK e Pendente são mutuamente exclusivos. "N/A" exige justificativa e exclui o item do cálculo.</span><span class="sp"></span>${fechada ? '' : `<button class="btn sm" id="kallok">Marcar aplicáveis selecionados como OK</button><button class="btn sm" id="kadd">${icon('plus')} Documento</button>`}</div>
    <div class="tw"><table class="t"><thead><tr><th style="width:24px"><input type="checkbox" id="kselall"></th><th>Item</th><th>Documento</th><th>Ref.</th><th>Obrigatoriedade</th><th style="text-align:center">OK</th><th style="text-align:center">Pendente</th><th style="text-align:center">N/A</th><th>Responsável</th><th>Conclusão</th><th>Envio</th><th>Anexos</th><th>Observações</th><th></th></tr></thead><tbody>
    ${Object.keys(grupos).sort((a, b) => a - b).map(cat => `<tr class="ck-cat"><td colspan="14">${cat}. ${esc(CATS[cat] || 'Outros')} ${emCat(cat) ? `<span class="small" style="font-weight:400;margin-left:8px">${icon('mail')} ${esc(emCat(cat))}</span>` : ''}${grupos[cat].some(i => i.unificado) ? ' <span class="tag info">arquivo unificado</span>' : ''}${grupos[cat].some(i => i.impresso) ? ' <span class="tag nv">impresso</span>' : ''} ${!fechada ? `<button class="btn sm" data-catna="${cat}" style="float:right">Categoria N/A</button>` : ''}</td></tr>` + grupos[cat].map(it => {
      const i = p.itens.indexOf(it); const na = it.status === 'na' || it.obrig === 'dispensado';
      const refC = refItemComp(p, it);
      return `<tr class="${na ? 'na' : ''}" data-i="${i}"><td><input type="checkbox" data-ks="${i}" ${fechada || na ? 'disabled' : ''}></td><td class="b">${esc(it.code)}</td><td style="min-width:260px">${esc(it.desc)}${it.statusOriginal ? ` <span class="muted" title="Planilha original: ${esc(it.statusOriginal)}${it.origem ? ' (' + esc(it.origem) + ')' : ''}">${icon('file-input')}</span>` : ''}${it.obsModelo ? `<div class="small muted">${esc(it.obsModelo)}</div>` : ''}${it.just && na && it.just !== 'Dispensado conforme planilha original: ' + it.obsModelo ? `<div class="small" style="color:var(--text-2)">${icon('message-square')} ${esc(it.just)}</div>` : ''}</td><td class="small">${refC === 'SEM' ? (it.refComp === 'anterior' ? 'Mês anterior' : 'Própria') : fmtComp(refC)}</td><td>${it.obrig === 'obrigatorio' ? '<span class="tag nv">Obrigatório</span>' : it.obrig === 'dispensado' ? '<span class="tag">Dispensado</span>' : '<span class="tag info">Quando necessário</span>'}</td>
      <td style="text-align:center"><input type="checkbox" data-st="ok" ${it.status === 'ok' ? 'checked' : ''} ${fechada || na ? 'disabled' : ''}></td><td style="text-align:center"><input type="checkbox" data-st="pendente" ${it.status === 'pendente' ? 'checked' : ''} ${fechada || na ? 'disabled' : ''}></td><td style="text-align:center"><input type="checkbox" data-st="na" ${it.status === 'na' ? 'checked' : ''} ${fechada || it.obrig === 'dispensado' ? 'disabled' : ''}></td>
      <td><input data-f="resp" list="dl_resp3" value="${esc(it.resp || '')}" style="width:110px" ${fechada ? 'disabled' : ''}></td><td><input type="date" data-f="dataConclusao" value="${esc(it.dataConclusao || '')}" style="width:128px" ${fechada ? 'disabled' : ''}></td><td><input type="date" data-f="dataEnvio" value="${esc(it.dataEnvio || '')}" style="width:128px" ${fechada ? 'disabled' : ''}></td>
      <td><button class="btn sm" data-anx="${i}">${icon('paperclip')} ${(it.anexos || []).length || ''}</button></td><td><input data-f="obs" value="${esc(it.obs || '')}" style="width:150px" ${fechada ? 'disabled' : ''}>${it.status === 'pendente' ? `<input data-f="just" placeholder="Justificativa da pendência" value="${esc(it.just || '')}" style="width:150px;margin-top:3px" ${fechada ? 'disabled' : ''}>` : ''}</td>
      <td class="act"><button class="btn sm" data-hist="${i}" title="Histórico de alterações">${icon('history')}</button>${it.status === 'pendente' ? `<button class="btn sm" data-pl="${i}" title="Criar plano de ação">${icon('target')}</button>` : ''}${!fechada ? `<button class="btn sm d" data-rm="${i}" title="Remover item deste checklist">${icon('x')}</button>` : ''}</td></tr>`;
    }).join('')).join('')}</tbody></table></div><datalist id="dl_resp3">${(cfg().responsaveis || []).map(r => `<option value="${esc(r)}">`).join('')}</datalist>`;
  refreshIcons(body);
  const persist = async desc => { await save('prestacoes', p, { desc }); };
  const redraw = () => drawChecklist(body, p, c);
  const kr = $('#kresp', body); if (kr) kr.onchange = async () => { p.resp = kr.value; addResp(kr.value); await persist('Responsável da prestação: ' + kr.value); };
  body.onchange = async e => {
    const tr = e.target.closest('tr[data-i]'); if (!tr) return; const it = p.itens[+tr.dataset.i];
    if (e.target.dataset.st) {
      const st = e.target.dataset.st; const on = e.target.checked; const de = it.status;
      if (st === 'na' && on) { const j = await promptDlg(`Justifique por que o item ${it.code} — ${esc(it.desc)} não se aplica:`, { title: 'Item não aplicável' }); if (!j) { e.target.checked = false; return; } it.just = j; }
      it.status = on ? st : '';
      if (it.status === 'ok') it.dataConclusao = it.dataConclusao || today();
      if (it.status !== 'ok' && de === 'ok') it.dataConclusao = '';
      if (st === 'na' && !on) it.just = '';
      (it.hist = it.hist || []).push({ ts: Date.now(), de, para: it.status, motivo: 'Manual' });
      await persist(`Checklist ${c.nome} ${fmtComp(p.comp)} · ${it.code}: ${stLbl(de)} → ${stLbl(it.status)}`); redraw();
    } else if (e.target.dataset.f) {
      const f = e.target.dataset.f; const de = it[f]; it[f] = e.target.value; (it.hist = it.hist || []).push({ ts: Date.now(), campo: f, de, para: e.target.value });
      if (f === 'resp') addResp(e.target.value);
      await persist(`Checklist ${c.nome} ${fmtComp(p.comp)} · ${it.code}: ${f}`);
    }
  };
  body.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.anx !== undefined) { const it = p.itens[+b.dataset.anx]; itemAnexos(p, it, c, redraw); }
    if (b.dataset.hist !== undefined) { const it = p.itens[+b.dataset.hist]; modal({ title: `Histórico — ${it.code} ${esc(it.desc)}`, ic: 'history', body: (it.hist || []).length ? `<table class="t"><thead><tr><th>Data</th><th>Campo</th><th>De</th><th>Para</th><th>Motivo</th></tr></thead><tbody>${it.hist.slice().reverse().map(h => `<tr><td>${fmtDT(h.ts)}</td><td>${esc(h.campo || 'status')}</td><td>${esc(h.campo ? h.de || '' : stLbl(h.de))}</td><td>${esc(h.campo ? h.para || '' : stLbl(h.para))}</td><td>${esc(h.motivo || '')}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Sem alterações registradas.</div>' }); }
    if (b.dataset.pl !== undefined) { const it = p.itens[+b.dataset.pl]; editRec('planos', { problema: `Documento pendente na prestação de contas ${fmtComp(p.comp)} — ${c.nome}: ${it.code} ${it.desc}${it.just ? ' (' + it.just + ')' : ''}`, oque: 'Providenciar ' + it.desc, contratoId: c.id, empresaId: c.empresaId, origemTxt: `Checklist ${fmtComp(p.comp)} item ${it.code}`, prazo: CALC.prest(p).limite, quem: it.resp || p.resp, prioridade: 'Alta' }); }
    if (b.dataset.rm !== undefined) { const it = p.itens[+b.dataset.rm]; if (await confirmDlg(`Remover o item ${it.code} apenas deste checklist? Para remover de todas as competências, edite as regras do contrato.`, { danger: true, ok: 'Remover' })) { p.itens.splice(+b.dataset.rm, 1); await persist('Item removido ' + it.code); redraw(); } }
    if (b.dataset.catna !== undefined) { const cat = +b.dataset.catna; const j = await promptDlg(`Justificativa para marcar toda a categoria ${cat} — ${CATS[cat]} como não aplicável (ex.: sem rescisões na competência):`, { title: 'Categoria não aplicável' }); if (!j) return; p.itens.filter(i => i.cat === cat && i.obrig !== 'dispensado').forEach(i => { (i.hist = i.hist || []).push({ ts: Date.now(), de: i.status, para: 'na', motivo: j }); i.status = 'na'; i.just = j; }); await persist(`Categoria ${cat} N/A`); redraw(); }
    if (b.id === 'kadd') { const fields = [{ k: 'cat', l: 'Categoria', t: 'select', opts: Object.entries(CATS).map(([v, l]) => ({ v, l: v + '. ' + l })), req: true, w: 'w6' }, { k: 'desc', l: 'Descrição', req: true, w: 'w6' }, { k: 'obrig', l: 'Obrigatoriedade', t: 'select', opts: Object.entries(OBRIG).map(([v, l]) => ({ v, l })), def: 'obrigatorio', w: 'w6' }, { k: 'refComp', l: 'Competência do documento', t: 'select', opts: [{ v: 'atual', l: 'Competência atual' }, { v: 'anterior', l: 'Mês anterior' }], def: 'atual', w: 'w6' }];
      openForm({ title: 'Adicionar documento ao checklist', fields, size: 'sm', onSave: async o => { const cat = +o.cat; const n = Math.max(0, ...p.itens.filter(i => i.cat === cat).map(i => +i.code.split('.')[1])) + 1; p.itens.push({ code: cat + '.' + n, cat, desc: o.desc, obrig: o.obrig, refComp: o.refComp, status: '', anexos: [], hist: [{ ts: Date.now(), de: '', para: '', motivo: 'Item adicionado' }] }); p.itens.sort((a, b) => a.cat - b.cat || +a.code.split('.')[1] - +b.code.split('.')[1]); await persist('Documento adicionado ' + cat + '.' + n); redraw(); } }); }
    if (b.id === 'kallok') { const sel = $$('[data-ks]:checked', body).map(x => p.itens[+x.dataset.ks]); if (!sel.length) return toast('Selecione itens na primeira coluna.', 'warn'); sel.forEach(it => { (it.hist = it.hist || []).push({ ts: Date.now(), de: it.status, para: 'ok', motivo: 'Lote' }); it.status = 'ok'; it.dataConclusao = it.dataConclusao || today(); }); await persist(sel.length + ' itens OK em lote'); redraw(); }
  };
  const sa = $('#kselall', body); if (sa) sa.onchange = () => $$('[data-ks]:not(:disabled)', body).forEach(x => x.checked = sa.checked);
}
const stLbl = s => ({ ok: 'OK', pendente: 'Pendente', na: 'N/A', '': 'Não marcado' }[s || ''] || s);
function itemAnexos(p, it, c, cb) {
  const m = modal({ title: `Anexos — ${it.code} ${esc(it.desc)}`, ic: 'paperclip', body: `<div class="drop" id="idrop">${icon('upload-cloud')}<div>Arraste ou clique para anexar (PDF, imagens, XML, Excel)</div><input type="file" id="ifile" multiple hidden accept=".pdf,.xml,image/*,.xlsx,.xls,.csv"></div><label class="row small" style="margin-top:8px"><input type="checkbox" id="iok" checked> Marcar o item como OK ao anexar</label><div style="margin-top:10px" id="ilist"></div><div class="small muted" style="margin-top:10px">Também é possível vincular um documento já existente na Central de Documentos:</div><div class="row" style="margin-top:6px"><select id="iex" style="flex:1">${optList([{ v: '', l: 'Selecione…' }].concat(S.documentos.filter(d => d.contratoId === c.id || (!d.contratoId && d.empresaId === c.empresaId)).sort((a, b) => b.criadoEm - a.criadoEm).slice(0, 200).map(d => ({ v: d.id, l: `${d.nome} · ${d.categoria || ''} · ${d.mes}/${d.ano}` }))))}</select><button class="btn sm" id="ivinc">Vincular</button></div>`, onClose: cb });
  const draw = () => docsInline($('#ilist', m.el), it.anexos || [], async id => { it.anexos = it.anexos.filter(x => x !== id); await save('prestacoes', p, { desc: 'Anexo desvinculado ' + it.code }); draw(); });
  const after = async (ids, desc) => { it.anexos = [...new Set((it.anexos || []).concat(ids))]; if ($('#iok', m.el).checked && it.status !== 'na') { (it.hist = it.hist || []).push({ ts: Date.now(), de: it.status, para: 'ok', motivo: 'Anexo incluído' }); it.status = 'ok'; it.dataConclusao = it.dataConclusao || today(); } await save('prestacoes', p, { desc }); draw(); };
  const up = async files => { const ids = []; for (const f of files) { const d = await addDocumento(f, { empresaId: c.empresaId, contratoId: c.id, comp: refItemComp(p, it) === 'SEM' ? '' : p.comp, categoria: CATS[it.cat], item: it.code, origem: { store: 'prestacoes', id: p.id, item: it.code } }); ids.push(d.id); } await after(ids, files.length + ' anexo(s) no item ' + it.code); toast('Anexado(s).', 'ok'); };
  const dz = $('#idrop', m.el), fi = $('#ifile', m.el); dz.onclick = () => fi.click(); fi.onchange = () => up([...fi.files]);
  dz.ondragover = e => { e.preventDefault(); dz.classList.add('hv'); }; dz.ondragleave = () => dz.classList.remove('hv'); dz.ondrop = e => { e.preventDefault(); dz.classList.remove('hv'); up([...e.dataTransfer.files]); };
  $('#ivinc', m.el).onclick = async () => { const v = $('#iex', m.el).value; if (v) await after([v], 'Documento vinculado ao item ' + it.code); };
  draw();
}
function envioDlg(p) {
  const c = ct(p.contratoId); const k = CALC.prest(p);
  openForm({ title: 'Registrar envio da prestação de contas', size: 'sm', ic: 'send', rec: { envioStatus: p.envioStatus || 'Não enviado', dataEnvio: p.dataEnvio || today(), meioEnvio: p.meioEnvio || c.envio, protocolo: p.protocolo },
    fields: [{ k: 'envioStatus', l: 'Status de envio', t: 'select', opts: ['Não enviado', 'Aguardando envio', 'Enviado'], req: true, w: 'w6' }, { k: 'dataEnvio', l: 'Data de envio', t: 'date', w: 'w6' }, { k: 'meioEnvio', l: 'Meio', t: 'select', opts: ['E-mail', 'Portal', 'Impresso', 'E-mail + impresso', 'Portal + impresso'], w: 'w6' }, { k: 'protocolo', l: 'Protocolo / referência', w: 'w6' }],
    extraBody: `${k.pct !== 100 && k.apl ? `<p class="small" style="color:#a07800">${icon('alert-triangle')} Há ${k.pend} documento(s) aplicável(is) não concluído(s). A prestação será registrada como "Enviada com pendências".</p>` : ''}<div class="f w12" style="margin-top:8px"><label>Comprovante de entrega (e-mail, protocolo do portal, recibo)</label><input type="file" id="evf" accept=".pdf,image/*,.eml,.msg"></div>`,
    onSave: async (o, m) => { if (o.envioStatus === 'Enviado' && !o.dataEnvio) { toast('Informe a data de envio.', 'warn'); return false; } const f = $('#evf', m.el).files[0]; if (f) { const d = await addDocumento(f, { empresaId: c.empresaId, contratoId: c.id, comp: p.comp, categoria: 'Comprovantes de envio', origem: { store: 'prestacoes', id: p.id } }); p.comprovanteEnvio = (p.comprovanteEnvio || []).concat(d.id); }
      Object.assign(p, o); if (o.envioStatus !== 'Enviado') p.dataEnvio = o.dataEnvio && o.envioStatus === 'Enviado' ? o.dataEnvio : '';
      if (o.envioStatus === 'Enviado') p.itens.forEach(it => { if (it.status === 'ok' && !it.dataEnvio) it.dataEnvio = o.dataEnvio; });
      await save('prestacoes', p, { desc: `Envio da prestação ${c.nome} ${fmtComp(p.comp)}: ${o.envioStatus}` });
      const cr = S.controle.find(r => r.id === p.contratoId + '|' + p.comp); if (cr && o.envioStatus === 'Enviado') { cr.pc = 'Enviado'; await save('controle', cr, { silent: true }); }
      toast('Envio registrado.', 'ok'); render(); } });
}
async function checklistPDF(p, asBlob) {
  const c = ct(p.contratoId); const k = CALC.prest(p);
  const H = headerInfo({ periodo: fmtCompL(p.comp) }); const e = emp(c.empresaId); if (e) { H.empresa = e.razaoSocial; H.cnpj = e.cnpj; H.logo = e.logo; }
  H.filtros = `Cliente: ${c.nome} · Responsável: ${p.resp || '—'} · Data limite: ${fmtDate(k.limite)} · Conclusão: ${fmtPct(k.pct)} · Envio: ${p.envioStatus || 'Não enviado'}${p.dataEnvio ? ' em ' + fmtDate(p.dataEnvio) : ''}`;
  const doc = await pdfDoc('Checklist de Prestação de Contas', H, 'p'); if (!doc) return;
  const body = []; Object.keys(CATS).forEach(cat => { const its = p.itens.filter(i => i.cat === +cat); if (!its.length) return; body.push([{ content: cat + '. ' + CATS[cat].toUpperCase() + ((c.emailsCat || {})[cat] ? '   ·   ' + c.emailsCat[cat] : ''), colSpan: 6, styles: { fillColor: [226, 233, 243], fontStyle: 'bold', textColor: [10, 45, 94] } }]); its.forEach(i => body.push([i.code, i.desc + (i.obsModelo ? '\n' + i.obsModelo : ''), i.status === 'ok' ? 'X' : '', i.status === 'pendente' ? 'X' : '', i.status === 'na' || i.obrig === 'dispensado' ? 'N/A' : (i.obrig === 'quando_necessario' ? 'Se nec.' : ''), [i.obs, i.just].filter(Boolean).join(' · ')])); });
  doc.autoTable({ startY: doc.__y, head: [['Item', 'Documento', 'OK', 'Pendente', 'Aplic.', 'Observação']], body, styles: { fontSize: 8, cellPadding: 1.8 }, headStyles: { fillColor: [15, 90, 97] }, columnStyles: { 0: { cellWidth: 12 }, 2: { cellWidth: 12, halign: 'center' }, 3: { cellWidth: 16, halign: 'center' }, 4: { cellWidth: 14, halign: 'center' }, 5: { cellWidth: 55 } }, margin: { left: 10, right: 10 }, didDrawPage: () => pdfFooter(doc) });
  let y = doc.lastAutoTable.finalY + 14; if (y > 260) { doc.addPage(); y = 30; }
  doc.setFontSize(9); doc.setTextColor(40); doc.text('_______________________________', 15, y); doc.text('_______________________________', 115, y); doc.text('Responsável: ' + (p.resp || ''), 15, y + 5); doc.text('Conferência / recebimento', 115, y + 5);
  if (asBlob) return doc.output('blob');
  doc.save(`Checklist_${c.nome.replace(/[^\w]+/g, '_')}_${p.comp}.pdf`);
  return doc;
}
