/* ===================== VIEWS: Faturamento, FGTS, Fluxo, DRE, Calendário, Documentos ===================== */
V.receber = h => crudView('receber', h);
V.pagar = h => crudView('pagar', h);
V.notas = h => { h.innerHTML = `<div class="card" style="margin-bottom:12px;border-left:4px solid var(--info)" class="small">${icon('info')} Controle documental de notas fiscais. A emissão fiscal oficial depende de integração com o emissor da prefeitura/serviço autorizado — sem essa integração, o sistema registra e acompanha as notas emitidas externamente (anexe PDF e XML).</div><div id="nfh"></div>`; crudView('notas', $('#nfh', h)); };
V.beneficios = h => crudView('beneficios', h);
V.folha = h => crudView('folha', h);
V.dctf = h => crudView('dctf', h);
V.certidoes = h => crudView('certidoes', h);
V.rescisoes = h => crudView('rescisoes', h);
V.planos = h => crudView('planos', h);

V.medicoes = h => crudView('medicoes', h);
V.faturamento = host => {
  if ((UI.qs.tab || '') === 'medicoes') { host.innerHTML = `<div class="tabs"><button data-go="faturamento">Faturamento do mês</button><button class="on">Medições</button></div><div id="mdh"></div>`; crudView('medicoes', $('#mdh', host)); return; }
  const c = compReal();
  const cts = S.contratos.filter(x => !x.arquivado && (x.status || 'Ativo') === 'Ativo' && empOk(x.empresaId));
  const nfs = S.notas.filter(n => n.comp === c && matchEmp(n));
  const rows = cts.map(x => { const ns = nfs.filter(n => n.contratoId === x.id); const v = ns.filter(n => !['Cancelada', 'Substituída'].includes(n.status)); return { id: x.id, c: x, ns, v, st: !v.length ? 'A faturar' : v.every(n => n.status === 'Enviada') ? 'Enviada' : v.some(n => n.status === 'Pendente') ? 'Pendente' : 'Emitida' }; });
  const val = nfs.filter(n => !['Cancelada', 'Substituída'].includes(n.status));
  host.innerHTML = `<div class="tabs"><button class="on">Faturamento do mês</button><button data-go="faturamento?tab=medicoes">Medições</button></div>` + compBar(host, `<span class="sp"></span>${exportMenu()}`, c) + `<div class="kpis" style="margin-bottom:14px">${kpiHTML([
    ['Contratos a faturar', rows.filter(r => r.st === 'A faturar').length, 'file-plus', 'var(--warn)'], ['NF emitidas', nfs.filter(n => ['Emitida', 'Enviada'].includes(n.status)).length, 'file-check', 'var(--ok)'], ['NF pendentes', nfs.filter(n => n.status === 'Pendente').length, 'file-clock', 'var(--warn)'], ['NF canceladas', nfs.filter(n => n.status === 'Cancelada').length, 'file-x', 'var(--err)'], ['NF substituídas', nfs.filter(n => n.status === 'Substituída').length, 'file-diff', 'var(--mute)'], ['NF enviadas', nfs.filter(n => n.status === 'Enviada').length, 'send', 'var(--verde)'],
    ['Boletos emitidos', nfs.filter(n => ['Emitido', 'Enviado'].includes(n.boletoStatus)).length, 'barcode', 'var(--navy)'], ['Boletos enviados', nfs.filter(n => n.boletoStatus === 'Enviado').length, 'mail-check', 'var(--verde)'], ['Valor bruto', fmtBRL(sum(val, 'valorBruto')), 'banknote', 'var(--navy)'], ['Retenções', fmtBRL(sum(val, n => CALC.nf(n).ret)), 'scissors', 'var(--err)'], ['Valor líquido', fmtBRL(sum(val, n => CALC.nf(n).liquido)), 'wallet', 'var(--ok)'], ['Contratos (valor mensal)', fmtBRL(sum(cts, 'valorMensal')), 'file-signature', 'var(--info)', cts.filter(x => !has(x.valorMensal)).length + ' sem valor cadastrado']])}</div><div id="ftb"></div>`;
  bindCompBar(host);
  const cols = [{ k: 'cli', l: 'Contrato', f: r => `<b>${esc(r.c.nome)}</b>`, v: r => r.c.nome, x: r => r.c.nome }, { k: 'emp', l: 'Empresa', f: r => esc(empNome(r.c.empresaId) || '—'), x: r => empNome(r.c.empresaId) }, { k: 'dia', l: 'Dia fat.', f: r => r.c.diaFaturamento || '—', x: r => r.c.diaFaturamento || '' }, mCol('vm', 'Valor mensal', r => r.c.valorMensal), { k: 'nf', l: 'NF', f: r => r.ns.map(n => `<a href="#/notas?id=${n.id}">${esc(n.numero || 's/nº')}</a> ${tag(n.status)}`).join('<br>') || '—', x: r => r.ns.map(n => (n.numero || 's/nº') + ' ' + n.status).join('; ') }, mCol('bruto', 'Bruto', r => sum(r.v, 'valorBruto')), mCol('ret', 'Retenções', r => sum(r.v, n => CALC.nf(n).ret)), mCol('liq', 'Líquido', r => sum(r.v, n => CALC.nf(n).liquido)), { k: 'bol', l: 'Boleto', f: r => r.v.map(n => tag(n.boletoStatus || '—')).join(' ') || '—', x: r => r.v.map(n => n.boletoStatus || '').join('; ') }, { k: 'venc', l: 'Vencimento', f: r => r.v.map(n => fmtDate(n.vencimento)).join('<br>') || '—', x: r => r.v.map(n => fmtDate(n.vencimento)).join('; ') }, { k: 'env', l: 'Comprov. envio', f: r => r.v.map(n => n.dataEnvio ? fmtDate(n.dataEnvio) : '—').join('<br>'), x: r => r.v.map(n => fmtDate(n.dataEnvio)).join('; ') }, stCol('st', 'Situação', r => r.st)];
  renderTable($('#ftb', host), { id: 'fat', rows, cols, foot: { vm: sumFoot(r => r.c.valorMensal), bruto: sumFoot(r => sum(r.v, 'valorBruto')), liq: sumFoot(r => sum(r.v, n => CALC.nf(n).liquido)) }, actions: r => `<button class="btn sm p" data-nf="${r.id}">${icon('plus')} NF</button>${r.v[0] ? `<button class="btn sm" data-msg="${r.v[0].id}" title="Mensagem de envio">${icon('send')}</button>` : ''}`,
    bind: h => { $$('[data-nf]', h).forEach(b => b.onclick = () => { const x = ct(b.dataset.nf); const md = S.medicoes.find(m => m.contratoId === x.id && m.comp === c); const vb = md ? CALC.med(md).medido : x.valorMensal; const aq = x.aliquotas || {}; const rt = k => has(aq[k]) && has(vb) ? round2(vb * aq[k]) : null; editRec('notas', { contratoId: x.id, empresaId: x.empresaId, comp: c, valorBruto: vb, iss: rt('iss'), inss: rt('inss'), irrf: rt('irrf'), csrf: rt('csrf'), status: 'Pendente', vencimento: x.diaVencimento ? compAdd(c, 1) + '-' + pad(Math.min(28, x.diaVencimento)) : '' }); }); $$('[data-msg]', h).forEach(b => b.onclick = () => msgNotaDlg(S.notas.find(n => n.id === b.dataset.msg))); } });
  bindExport(host, () => ({ title: 'Faturamento mensal', cols, rows: TABLES.fat.sorted, periodo: fmtCompL(c) }));
  refreshIcons(host);
};

V.fgts = host => {
  const F = UI.f.fgts = UI.f.fgts || {};
  const tab = UI.qs.tab || 'matriz';
  host.innerHTML = `<div class="tabs"><button data-tab="matriz" class="${tab === 'matriz' ? 'on' : ''}">Matriz anual por posto</button><button data-tab="lista" class="${tab === 'lista' ? 'on' : ''}">Lançamentos</button></div><div id="fgb"><div class="empty">Atualizando a partir de Contas a Pagar…</div></div>`;
  $$('[data-tab]', host).forEach(b => b.onclick = () => go('fgts?tab=' + b.dataset.tab));
  const b = $('#fgb', host);
  sincronizarFGTS().then(r => { if (UI.route !== 'fgts') return; F.sync = r; if (tab === 'lista') return crudView('fgtsLista', b); fgtsMatriz(b); refreshIcons(host); }).catch(e => { console.error(e); b.innerHTML = '<div class="empty">Falha ao atualizar o FGTS.</div>'; });
};
function fgtsMatriz(b) {
  const F = UI.f.fgts; const anos = [...new Set(S.fgts.map(f => +f.ano || 0))].sort();
  if (F.ano === undefined) F.ano = anos.includes(new Date().getFullYear()) || !anos.length ? new Date().getFullYear() : anos.filter(Boolean).pop() || 0;
  const doAno = S.fgts.filter(f => (+f.ano || 0) === +F.ano && matchEmp(f));
  const cts = S.contratos.filter(c => !c.arquivado && empOk(c.empresaId) && (doAno.some(f => f.contratoId === c.id) || (c.status || 'Ativo') === 'Ativo')).sort((a, b) => a.nome.localeCompare(b.nome));
  const cell = (c, m) => doAno.find(f => f.contratoId === c.id && +f.mes === m);
  const cor = s => ({ 'Concluído': '#16a34a', 'Enviado': '#0F5A61', 'Pendente': '#d4a106', 'Em andamento': '#2563eb', 'Em conferência': '#1D4C86', 'Atrasado': '#dc2626', 'Não aplicável': '#94a3b8', 'Não iniciado': '#cbd5e1' }[s] || '#cbd5e1');
  const tot = f => num(f.valor) + num(f.valorRescisorio);
  const k = (fn) => sum(doAno, fn);
  b.innerHTML = `<div class="kpis" style="margin-bottom:12px">${kpiHTML([['FGTS mensal no ano', fmtBRL(k('valor')), 'landmark', 'var(--navy)'], ['FGTS rescisório', fmtBRL(k('valorRescisorio')), 'user-minus', 'var(--cinza)'], ['Pago', fmtBRL(sum(doAno.filter(f => f.status === 'Concluído' || f.status === 'Enviado'), tot)), 'check-circle', 'var(--ok)'], ['Pendente', fmtBRL(sum(doAno.filter(f => f.status === 'Pendente'), tot)), 'clock', 'var(--warn)'], ['Atrasado', fmtBRL(sum(doAno.filter(f => f.status === 'Atrasado'), tot)) + ` (${doAno.filter(f => f.status === 'Atrasado').length})`, 'alert-triangle', 'var(--err)']])}</div>
  <div class="toolbar"><b>Ano:</b><select id="fga">${optList([{ v: 0, l: 'Não informado (importação)' }].concat([...new Set(anos.filter(Boolean).concat([new Date().getFullYear(), new Date().getFullYear() - 1]))].sort().map(a => ({ v: a, l: a }))), F.ano)}</select>${+F.ano === 0 ? '<span class="tag warn">Registros importados da coluna “junho” sem ano.</span><button class="btn sm" id="fgconf">Confirmar ano…</button>' : ''}<button class="btn sm" id="fgsync" title="Os valores pagos são lidos de Contas a Pagar (categorias FGTS e FGTS Rescisório)">${icon('refresh-ccw')} Atualizar com Contas a Pagar</button><span class="sp"></span><div class="legend" style="margin:0">${['Concluído', 'Pendente', 'Atrasado', 'Não iniciado'].map(s => `<span><i style="background:${cor(s)}"></i>${s === 'Concluído' ? 'Pago' : s}</span>`).join('')}</div>${exportMenu()}</div>
  <div class="tw"><table class="t"><thead><tr><th>Posto / cliente</th><th>Empresa</th>${MES3.map(m => `<th style="text-align:center">${m}</th>`).join('')}<th class="num">Total</th></tr></thead><tbody>${cts.map(c => `<tr><td><b>${esc(c.nome)}</b>${c.codigo ? `<div class="small muted">${esc(c.codigo)}</div>` : ''}</td><td class="small">${esc(empNome(c.empresaId) || '—')}</td>${MES3.map((_, i) => { const f = cell(c, i + 1); const v = f ? tot(f) : 0; return `<td style="text-align:center;padding:3px"><button class="btn sm fgc" data-fc="${c.id}|${i + 1}" title="${f ? esc((f.status === 'Concluído' ? 'Pago' : f.status) + (f.valor ? ' · mensal ' + fmtBRL(f.valor) : '') + (f.valorRescisorio ? ' · rescisório ' + fmtBRL(f.valorRescisorio) : '') + (f.dataPagamento ? ' · pago em ' + fmtDate(f.dataPagamento) : f.vencimento ? ' · vence ' + fmtDate(f.vencimento) : '')) : 'Registrar'}" style="background:${f ? cor(f.status) : 'transparent'};border-color:${f ? cor(f.status) : 'var(--line)'};color:${f ? '#fff' : 'var(--text-2)'}">${f ? (v ? fmtNum(v, 0) : (['Concluído', 'Enviado'].includes(f.status) ? '✓' : '·')) : ''}</button></td>`; }).join('')}<td class="num">${fmtBRL(sum(doAno.filter(f => f.contratoId === c.id), tot))}</td></tr>`).join('')}</tbody>
  <tfoot><tr><td>Total</td><td></td>${MES3.map((_, i) => `<td class="num small">${fmtNum(sum(doAno.filter(f => +f.mes === i + 1), tot), 0)}</td>`).join('')}<td class="num">${fmtBRL(sum(doAno, tot))}</td></tr></tfoot></table></div>
  <p class="small muted">Valores em R$ (mensal + rescisório), lidos automaticamente dos lançamentos de <b>Contas a Pagar</b> com categoria FGTS e FGTS Rescisório, pela competência. Verde = pago; amarelo = a vencer; vermelho = vencido sem pagamento. Clique na célula para ver ou completar (relatório, guia, comprovante, observações).${F.sync && F.sync.semVinculo ? ` ${F.sync.semVinculo} lançamento(s) de FGTS sem contrato ou competência não entraram na matriz.` : ''}</p>`;
  refreshIcons(b);
  $('#fga', b).onchange = e => { F.ano = +e.target.value; fgtsMatriz(b); };
  $('#fgsync', b).onclick = async () => { const r = await sincronizarFGTS(); F.sync = r; toast(`FGTS atualizado: ${r.competencias} competência(s) por contrato lidas de Contas a Pagar${r.atualizados ? `, ${r.atualizados} alterada(s)` : ''}.`, 'ok'); fgtsMatriz(b); };
  $$('[data-fc]', b).forEach(x => x.onclick = () => { const [cid, m] = x.dataset.fc.split('|'); const f = cell(ct(cid), +m); editRec('fgtsLista', f || { contratoId: cid, empresaId: ct(cid).empresaId, mes: +m, ano: +F.ano || null, status: 'Não iniciado' }); });
  const cf = $('#fgconf', b); if (cf) cf.onclick = async () => { const a = await promptDlg('Informe o ano a atribuir aos registros de FGTS importados sem ano:', { multiline: false, def: String(new Date().getFullYear()) }); if (!a || !/^\d{4}$/.test(a)) return; const arr = S.fgts.filter(f => !f.ano); if (!await confirmDlg(`Atribuir o ano ${a} a ${arr.length} registro(s)?`)) return; arr.forEach(f => { f.ano = +a; f.comp = a + '-' + pad(f.mes); }); await saveMany('fgts', arr, `Ano ${a} confirmado para ${arr.length} registros de FGTS`); F.ano = +a; fgtsMatriz(b); };
  bindExport(b, () => ({ title: 'FGTS — matriz anual ' + (+F.ano || 'ano não informado'), periodo: +F.ano ? String(F.ano) : 'Ano não informado', cols: [{ l: 'Posto', v: c => c.nome }, { l: 'Código', v: c => c.codigo || '' }, { l: 'Empresa', v: c => empNome(c.empresaId) }].concat(MES3.map((m, i) => ({ l: m, money: true, v: c => { const f = cell(c, i + 1); return f ? round2(tot(f)) : ''; } }))).concat([{ l: 'Total', money: true, v: c => round2(sum(doAno.filter(f => f.contratoId === c.id), tot)) }]), rows: cts }));
}

/* ---------- Fluxo de caixa ---------- */
V.fluxo = host => {
  const F = UI.f.fluxo = UI.f.fluxo || { gran: 'mes', de: compAdd(compReal(), -5) + '-01', ate: compAdd(compReal(), 6) + '-28' };
  const tab = UI.qs.tab || 'fluxo';
  host.innerHTML = `<div class="tabs"><button data-tab="fluxo" class="${tab === 'fluxo' ? 'on' : ''}">Fluxo de caixa</button><button data-tab="extrato" class="${tab === 'extrato' ? 'on' : ''}">Extrato e conciliação</button><button data-tab="contas" class="${tab === 'contas' ? 'on' : ''}">Contas bancárias e transferências</button></div><div id="flb"></div>`;
  $$('[data-tab]', host).forEach(b => b.onclick = () => go('fluxo?tab=' + b.dataset.tab));
  const b = $('#flb', host);
  if (tab === 'contas') return contasView(b);
  const mv = movimentos();
  if (tab === 'extrato') return extratoView(b, mv);
  const key = d => { const dt = parseDate(d); if (F.gran === 'dia') return d; if (F.gran === 'semana') { const x = new Date(dt); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return isoLocal(x); } if (F.gran === 'ano') return d.slice(0, 4); return d.slice(0, 7); };
  const lab = k => F.gran === 'mes' ? fmtComp(k) : F.gran === 'ano' ? k : F.gran === 'semana' ? 'Sem. ' + fmtDate(k) : fmtDate(k);
  const inR = m => m.data >= F.de && m.data <= F.ate;
  const si = saldoInicialContas() + sum(mv.filter(m => !m.prev && m.data < F.de), m => m.tipo === 'E' ? m.valor : -m.valor);
  const ks = [...new Set(mv.filter(inR).map(m => key(m.data)))].sort();
  let sa = si, sp = si;
  const rows = ks.map(k => { const g = mv.filter(m => inR(m) && key(m.data) === k); const r = { id: k, k, ep: sum(g.filter(m => m.tipo === 'E' && m.prev), 'valor'), er: sum(g.filter(m => m.tipo === 'E' && !m.prev), 'valor'), sp: sum(g.filter(m => m.tipo === 'S' && m.prev), 'valor'), sr: sum(g.filter(m => m.tipo === 'S' && !m.prev), 'valor') }; sa += r.er - r.sr; sp += r.er - r.sr + r.ep - r.sp; r.saldo = sa; r.proj = sp; return r; });
  const atual = saldoInicialContas() + sum(mv.filter(m => !m.prev && m.data <= today()), m => m.tipo === 'E' ? m.valor : -m.valor);
  b.innerHTML = `<div class="toolbar"><select id="fgran">${optList([{ v: 'dia', l: 'Diário' }, { v: 'semana', l: 'Semanal' }, { v: 'mes', l: 'Mensal' }, { v: 'ano', l: 'Anual' }], F.gran)}</select><span>De</span><input type="date" id="fde" value="${F.de}"><span>até</span><input type="date" id="fate" value="${F.ate}"><span class="sp"></span>${exportMenu()}</div>
  <div class="kpis" style="margin-bottom:14px">${kpiHTML([['Saldo inicial do período', fmtBRL(si), 'flag', 'var(--navy)', 'Saldos de abertura das contas + movimentos anteriores'], ['Entradas previstas', fmtBRL(sum(rows, 'ep')), 'arrow-down-left', 'var(--info)'], ['Entradas realizadas', fmtBRL(sum(rows, 'er')), 'arrow-down-left', 'var(--ok)'], ['Saídas previstas', fmtBRL(sum(rows, 'sp')), 'arrow-up-right', 'var(--warn)'], ['Saídas realizadas', fmtBRL(sum(rows, 'sr')), 'arrow-up-right', 'var(--err)'], ['Saldo atual (hoje)', fmtBRL(atual), 'wallet', atual >= 0 ? 'var(--ok)' : 'var(--err)'], ['Saldo projetado (fim)', fmtBRL(rows.length ? rows[rows.length - 1].proj : si), 'telescope', 'var(--verde)', 'Realizado + previsto em aberto']])}</div>
  <div class="card" style="margin-bottom:14px"><div class="chart-box"><canvas id="fch"></canvas></div></div><div id="ftb2"></div>
  <p class="small muted">Transferências entre contas próprias não são contabilizadas como receitas/despesas no consolidado. Valores previstos = saldos em aberto de títulos a receber/pagar pela data de vencimento.</p>`;
  refreshIcons(b);
  const set = () => { F.gran = $('#fgran', b).value; F.de = $('#fde', b).value; F.ate = $('#fate', b).value; render(); };
  ['#fgran', '#fde', '#fate'].forEach(s => $(s, b).onchange = set);
  const cols = [{ k: 'k', l: 'Período', f: r => lab(r.k), x: r => lab(r.k) }, mCol('ep', 'Entradas previstas'), mCol('er', 'Entradas realizadas'), mCol('sp', 'Saídas previstas'), mCol('sr', 'Saídas realizadas'), mCol('saldo', 'Saldo realizado'), mCol('proj', 'Saldo projetado')];
  renderTable($('#ftb2', b), { id: 'flx', rows, cols, paginate: false, foot: { ep: sumFoot('ep'), er: sumFoot('er'), sp: sumFoot('sp'), sr: sumFoot('sr') }, empty: 'Sem movimentos no período. Registre recebimentos/pagamentos ou títulos com vencimento.' });
  if (rows.length) chart('fch', { type: 'bar', data: { labels: rows.map(r => lab(r.k)), datasets: [{ type: 'line', label: 'Saldo realizado', data: rows.map(r => r.saldo), borderColor: '#0F5A61', tension: .3 }, { type: 'line', label: 'Saldo projetado', data: rows.map(r => r.proj), borderColor: '#2563eb', borderDash: [5, 4], tension: .3 }, { label: 'Entradas realizadas', data: rows.map(r => r.er), backgroundColor: '#2C8790' }, { label: 'Entradas previstas', data: rows.map(r => r.ep), backgroundColor: 'rgba(37,99,235,.35)' }, { label: 'Saídas realizadas', data: rows.map(r => -r.sr), backgroundColor: '#f87171' }, { label: 'Saídas previstas', data: rows.map(r => -r.sp), backgroundColor: 'rgba(212,161,6,.45)' }] }, options: { scales: { y: { ticks: moneyTicks } } } });
  else $('#fch', b).parentElement.innerHTML = noData('Sem movimentos no período.');
  bindExport(b, () => ({ title: 'Fluxo de caixa', cols, rows, periodo: fmtDate(F.de) + ' a ' + fmtDate(F.ate), filtros: 'Granularidade: ' + F.gran }));
};
function extratoView(b, mv) {
  const F = UI.f.extr = UI.f.extr || { conta: '', de: compReal() + '-01', ate: compAdd(compReal(), 1) + '-01', conc: '' };
  let rows = mv.filter(m => !m.prev && m.data >= F.de && m.data <= F.ate && (!F.conta || m.contaId === F.conta) && (F.conc === '' || String(m.conc) === F.conc)).sort((a, b) => a.data.localeCompare(b.data));
  const tr = S.transferencias.filter(t => t.data >= F.de && t.data <= F.ate && (!F.conta || t.origem === F.conta || t.destino === F.conta));
  rows = rows.map((m, i) => Object.assign({ id: m.ref.store + ':' + m.ref.id + ':' + m.ref.i }, m));
  b.innerHTML = `<div class="toolbar"><select id="xc">${optList([{ v: '', l: 'Todas as contas' }].concat(S.contas.map(c => ({ v: c.id, l: c.banco + ' ' + (c.conta || '') }))), F.conta)}</select><span>De</span><input type="date" id="xde" value="${F.de}"><span>até</span><input type="date" id="xate" value="${F.ate}"><select id="xconc">${optList([{ v: '', l: 'Conciliação: todos' }, { v: 'true', l: 'Conciliados' }, { v: 'false', l: 'Não conciliados' }], F.conc)}</select><span class="sp"></span>${F.conta ? `<span class="tag nv">Saldo da conta em ${fmtDate(F.ate)}: ${fmtBRL(saldoConta(S.contas.find(c => c.id === F.conta), F.ate))}</span>` : ''}${exportMenu()}</div><div id="xtb"></div>${tr.length ? `<h4>Transferências internas no período</h4><div class="tw"><table class="t"><thead><tr><th>Data</th><th>Origem</th><th>Destino</th><th class="num">Valor</th><th>Descrição</th></tr></thead><tbody>${tr.map(t => `<tr><td>${fmtDate(t.data)}</td><td>${esc(contaNome(t.origem))}</td><td>${esc(contaNome(t.destino))}</td><td class="num">${fmtBRL(t.valor)}</td><td>${esc(t.descricao || '')}</td></tr>`).join('')}</tbody></table></div>` : ''}<p class="small muted">Conciliação manual: marque os lançamentos conferidos com o extrato bancário. Lançamentos sem conta podem ser atribuídos editando o recebimento/pagamento no histórico do título.</p>`;
  const cols = [{ k: 'conc', l: 'Conc.', sort: false, f: r => `<input type="checkbox" data-cc="${esc(r.id)}" ${r.conc ? 'checked' : ''}>`, x: r => r.conc ? 'Sim' : 'Não' }, dCol('data', 'Data'), { k: 'desc', l: 'Descrição' }, { k: 'conta', l: 'Conta', f: r => esc(contaNome(r.contaId) || '—'), x: r => contaNome(r.contaId) }, { k: 'tipo', l: 'Tipo', f: r => r.tipo === 'E' ? '<span class="tag ok">Entrada</span>' : '<span class="tag err">Saída</span>', x: r => r.tipo === 'E' ? 'Entrada' : 'Saída' }, mCol('valor', 'Valor', r => r.tipo === 'E' ? r.valor : -r.valor)];
  renderTable($('#xtb', b), { id: 'extr', rows, cols, foot: { valor: rs => fmtBRL(sum(rs, r => r.tipo === 'E' ? r.valor : -r.valor)) }, empty: 'Nenhum lançamento realizado no período.' });
  b.addEventListener('change', async e => { if (e.target.dataset.cc) { const [st, id, i] = e.target.dataset.cc.split(':'); const r = S[st].find(x => x.id === id); r.pagamentos[+i].conc = e.target.checked; await save(st, r, { desc: 'Conciliação ' + (e.target.checked ? 'marcada' : 'desmarcada') }); } });
  const set = () => { F.conta = $('#xc', b).value; F.de = $('#xde', b).value; F.ate = $('#xate', b).value; F.conc = $('#xconc', b).value; render(); };
  ['#xc', '#xde', '#xate', '#xconc'].forEach(s => $(s, b).onchange = set);
  bindExport(b, () => ({ title: 'Extrato e conciliação', cols, rows: TABLES.extr.sorted, periodo: fmtDate(F.de) + ' a ' + fmtDate(F.ate) }));
  refreshIcons(b);
}
const contaNome = id => { const c = S.contas.find(x => x.id === id); return c ? `${c.banco} ${c.agencia || ''}/${c.conta || ''}` : ''; };
function contasView(b) {
  b.innerHTML = `<div class="grid g2"><div class="card"><h3>${icon('landmark')} Contas bancárias<span class="sp"></span><button class="btn sm p" id="cnew">${icon('plus')} Conta</button></h3><div id="ctl"></div></div><div class="card"><h3>${icon('arrow-left-right')} Transferências entre contas próprias<span class="sp"></span><button class="btn sm p" id="tnew">${icon('plus')} Transferência</button></h3><div id="trl"></div></div></div>`;
  const cF = [{ k: 'empresaId', l: 'Empresa', t: 'empresa', req: true, w: 'w6', def: empDef }, { k: 'banco', l: 'Banco', req: true, w: 'w6' }, { k: 'agencia', l: 'Agência', w: 'w4' }, { k: 'conta', l: 'Conta', w: 'w4' }, { k: 'descricao', l: 'Descrição', w: 'w4' }, { k: 'saldoInicial', l: 'Saldo de abertura', t: 'money', w: 'w6' }, { k: 'dataSaldo', l: 'Data do saldo de abertura', t: 'date', w: 'w6' }];
  const tF = [{ k: 'data', l: 'Data', t: 'date', req: true, def: today(), w: 'w4' }, { k: 'origem', l: 'Conta de origem', t: 'select', req: true, opts: () => S.contas.map(c => ({ v: c.id, l: contaNome(c.id) })), w: 'w4' }, { k: 'destino', l: 'Conta de destino', t: 'select', req: true, opts: () => S.contas.map(c => ({ v: c.id, l: contaNome(c.id) })), w: 'w4', valid: (v, o) => v === o.origem ? 'Origem e destino devem ser diferentes.' : '' }, { k: 'valor', l: 'Valor', t: 'money', req: true, min: 0.01, w: 'w4' }, { k: 'descricao', l: 'Descrição', w: 'w8' }];
  const lista = S.contas.filter(c => empOk(c.empresaId));
  renderTable($('#ctl', b), { id: 'contas', rows: lista, paginate: false, cols: [{ k: 'banco', l: 'Banco', f: r => `<b>${esc(r.banco)}</b><div class="small muted">${esc(r.agencia || '')}/${esc(r.conta || '')} ${esc(r.descricao || '')}</div>` }, { k: 'emp', l: 'Empresa', f: r => esc(empNome(r.empresaId)) }, mCol('saldoInicial', 'Abertura'), mCol('atual', 'Saldo atual', r => saldoConta(r, today()))], actions: r => `<button class="btn sm" data-ce="${r.id}">${icon('pencil')}</button><button class="btn sm d" data-cd="${r.id}">${icon('trash-2')}</button>`, empty: 'Nenhuma conta cadastrada.',
    bind: h => { $$('[data-ce]', h).forEach(x => x.onclick = () => openForm({ title: 'Conta bancária', fields: cF, rec: S.contas.find(c => c.id === x.dataset.ce), onSave: async o => { await save('contas', Object.assign(S.contas.find(c => c.id === x.dataset.ce), o)); render(); } })); $$('[data-cd]', h).forEach(x => x.onclick = async () => { if (await confirmDlg('Excluir conta? Lançamentos vinculados ficarão sem conta.', { danger: true })) { await removeRec('contas', x.dataset.cd); render(); } }); } });
  renderTable($('#trl', b), { id: 'transf', rows: S.transferencias.slice().sort((a, b) => b.data.localeCompare(a.data)), cols: [dCol('data', 'Data'), { k: 'o', l: 'Origem → destino', f: r => esc(contaNome(r.origem)) + ' → ' + esc(contaNome(r.destino)) }, mCol('valor', 'Valor'), { k: 'descricao', l: 'Descrição' }], actions: r => `<button class="btn sm d" data-td="${r.id}">${icon('trash-2')}</button>`, empty: 'Nenhuma transferência.', bind: h => $$('[data-td]', h).forEach(x => x.onclick = async () => { if (await confirmDlg('Excluir transferência?', { danger: true })) { await removeRec('transferencias', x.dataset.td); render(); } }) });
  $('#cnew', b).onclick = () => openForm({ title: 'Nova conta bancária', fields: cF, onSave: async o => { await save('contas', o); render(); } });
  $('#tnew', b).onclick = () => { if (S.contas.length < 2) return toast('Cadastre ao menos duas contas.', 'warn'); openForm({ title: 'Transferência entre contas próprias', fields: tF, size: 'sm', onSave: async o => { await save('transferencias', o); render(); } }); };
  refreshIcons(b);
}

/* ---------- DRE gerencial ---------- */
V.dre = host => {
  const F = UI.f.dre = UI.f.dre || { de: compReal(), ate: compReal(), agr: 'contrato', ct: '' };
  const P = compRange(F.de, F.ate);
  const g = dre({ comps: P, agrupar: F.agr, contratoId: F.ct });
  const tot = dre({ comps: P, agrupar: 'total', contratoId: F.ct }).TOTAL;
  const ks = Object.keys(g).sort((a, b) => (g[b].resultado || 0) - (g[a].resultado || 0));
  const nome = k => F.agr === 'empresa' ? (empNome(k) || 'Empresa não atribuída') : F.agr === 'total' ? 'Total' : (ctNome(k) || 'Sem contrato (não alocado)');
  const cellV = (x, l) => l === 'margem' ? fmtPct(x.margem) : fmtBRL(x[l]);
  host.innerHTML = `<div class="toolbar"><span>Competência de</span><input type="month" id="dde" value="${F.de}"><span>a</span><input type="month" id="date" value="${F.ate}"><select id="dagr">${optList([{ v: 'contrato', l: 'Por contrato' }, { v: 'empresa', l: 'Por empresa' }, { v: 'total', l: 'Consolidado' }], F.agr)}</select><select id="dct" style="max-width:220px">${optList(ctOpts('Todos os contratos', true), F.ct)}</select><span class="sp"></span>${exportMenu()}</div>
  <div class="card" style="margin-bottom:12px;border-left:4px solid var(--info)"><span class="small">${icon('info')} Base exclusivamente nos lançamentos cadastrados (regime de competência): receitas de <b>Contas a Receber</b> e despesas de <b>Contas a Pagar</b> por categoria, com rateios aplicados. <span class="formula">Resultado = Receita líquida − custos − despesas operacionais</span> <span class="formula">Margem = Resultado ÷ Receita líquida × 100</span> (N/A quando receita líquida = 0).</span></div>
  ${ks.length ? `<div class="tw"><table class="t"><thead><tr><th>Linha</th>${ks.map(k => `<th class="num">${esc(nome(k))}</th>`).join('')}${ks.length > 1 ? '<th class="num">Total</th>' : ''}</tr></thead><tbody>${DRE_LINHAS.map(([l, t]) => `<tr style="${['liquida', 'resultado', 'resultadoFinal'].includes(l) ? 'font-weight:600;background:var(--card-2)' : ''}"><td>${t}</td>${ks.map(k => `<td class="num" style="${l === 'resultado' && g[k].resultado < 0 ? 'color:var(--err)' : ''}">${cellV(g[k], l)}</td>`).join('')}${ks.length > 1 ? `<td class="num b">${cellV(tot, l)}</td>` : ''}</tr>`).join('')}<tr><td>Classificação</td>${ks.map(k => `<td class="num">${g[k].liquida ? (g[k].resultado >= 0 ? '<span class="tag ok">Lucrativo</span>' : '<span class="tag err">Deficitário</span>') : '<span class="tag">Sem receita</span>'}</td>`).join('')}${ks.length > 1 ? '<td></td>' : ''}</tr></tbody></table></div>
  <div class="card" style="margin-top:14px"><h3>${icon('bar-chart-horizontal')} Resultado por ${F.agr === 'empresa' ? 'empresa' : 'contrato'}</h3><div class="chart-box" style="height:${Math.max(220, ks.length * 26)}px"><canvas id="dch"></canvas></div></div>` : `<div class="empty card">${icon('calculator')}Sem receitas ou despesas cadastradas no período selecionado.</div>`}`;
  refreshIcons(host);
  const set = () => { F.de = $('#dde').value; F.ate = $('#date').value; if (F.de > F.ate) [F.de, F.ate] = [F.ate, F.de]; F.agr = $('#dagr').value; F.ct = $('#dct').value; render(); };
  ['#dde', '#date', '#dagr', '#dct'].forEach(s => $(s).onchange = set);
  if (ks.length && F.agr !== 'total') chart('dch', { type: 'bar', data: { labels: ks.map(nome), datasets: [{ label: 'Resultado operacional', data: ks.map(k => g[k].resultado), backgroundColor: ks.map(k => g[k].resultado >= 0 ? '#0F5A61' : '#dc2626') }] }, options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { ticks: moneyTicks } } } });
  bindExport(host, () => ({ title: 'DRE gerencial', periodo: fmtComp(F.de) + ' a ' + fmtComp(F.ate), filtros: 'Agrupamento: ' + F.agr + (F.ct ? ' · Contrato: ' + ctNome(F.ct) : ''), cols: [{ l: 'Linha', v: r => r[1] }].concat(ks.map(k => ({ l: nome(k), v: r => r[0] === 'margem' ? (g[k].margem === null ? 'N/A' : round2(g[k].margem)) : round2(g[k][r[0]]) }))).concat(ks.length > 1 ? [{ l: 'Total', v: r => r[0] === 'margem' ? (tot.margem === null ? 'N/A' : round2(tot.margem)) : round2(tot[r[0]]) }] : []), rows: DRE_LINHAS }));
};

/* ---------- Calendário ---------- */
V.calendario = host => {
  const F = UI.f.cal = UI.f.cal || { mes: compReal(), modo: 'mes', cats: Object.keys(EV_CAT) };
  const ev = eventos().filter(e => F.cats.includes(e.cat));
  const tb = `<div class="toolbar"><button class="btn sm" id="cprev">${icon('chevron-left')}</button><b style="min-width:150px;text-align:center">${F.modo === 'mes' ? esc(fmtCompL(F.mes)) : F.mes.slice(0, 4)}</b><button class="btn sm" id="cnext">${icon('chevron-right')}</button><button class="btn sm" id="choje">Hoje</button><select id="cmodo">${optList([{ v: 'mes', l: 'Mensal' }, { v: 'ano', l: 'Anual' }], F.modo)}</select><span class="sp"></span><span class="small muted">Prazos configuráveis por empresa e contrato nos cadastros.</span></div><div class="legend">${Object.entries(EV_CAT).map(([k, [l, c]]) => `<label class="row" style="gap:4px;cursor:pointer"><input type="checkbox" data-cat="${k}" ${F.cats.includes(k) ? 'checked' : ''}><i style="background:${c}"></i>${l}</label>`).join('')}</div>`;
  const [y, m] = F.mes.split('-').map(Number);
  const mesGrid = (yy, mm, mini) => { const first = new Date(yy, mm - 1, 1); const start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7)); let h = mini ? '' : ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(d => `<div class="h">${d}</div>`).join(''); for (let i = 0; i < 42; i++) { const d = new Date(start); d.setDate(start.getDate() + i); const iso = isoLocal(d); const es = ev.filter(e => e.data === iso); const out = d.getMonth() !== mm - 1; if (mini) { if (out) { h += '<div></div>'; continue; } h += `<div title="${esc(es.map(e => e.txt).join('\n'))}" style="text-align:center;font-size:10.5px;padding:3px 0;border-radius:4px;${es.length ? `background:${EV_CAT[es[0].cat][1]};color:#fff;font-weight:600;cursor:pointer` : ''}" ${es.length ? `data-day="${iso}"` : ''}>${d.getDate()}</div>`; continue; } h += `<div class="d ${out ? 'o' : ''} ${iso === today() ? 't' : ''}"><div class="dn">${d.getDate()}</div>${es.slice(0, 4).map(e => `<a class="ev" style="background:${EV_CAT[e.cat][1]}" href="#/${e.go}" title="${esc(e.txt)}">${esc(e.txt)}</a>`).join('')}${es.length > 4 ? `<a class="small" href="javascript:void 0" data-day="${iso}">+${es.length - 4} mais</a>` : ''}</div>`; } return `<div class="cal" ${mini ? 'style="gap:2px"' : ''}>${mini ? ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map(d => `<div class="h">${d}</div>`).join('') : ''}${h}</div>`; };
  host.innerHTML = tb + (F.modo === 'mes' ? mesGrid(y, m) : `<div class="yr">${MESES.map((n, i) => `<div class="card" style="padding:10px"><b class="small" style="cursor:pointer" data-gom="${y}-${pad(i + 1)}">${n} <span class="tag">${ev.filter(e => e.data.slice(0, 7) === y + '-' + pad(i + 1)).length}</span></b>${mesGrid(y, i + 1, true)}</div>`).join('')}</div>`);
  refreshIcons(host);
  $('#cprev').onclick = () => { F.mes = F.modo === 'mes' ? compAdd(F.mes, -1) : (y - 1) + '-' + pad(m); render(); };
  $('#cnext').onclick = () => { F.mes = F.modo === 'mes' ? compAdd(F.mes, 1) : (y + 1) + '-' + pad(m); render(); };
  $('#choje').onclick = () => { F.mes = curComp(); render(); };
  $('#cmodo').onchange = e => { F.modo = e.target.value; render(); };
  $$('[data-cat]', host).forEach(c => c.onchange = () => { F.cats = $$('[data-cat]:checked', host).map(x => x.dataset.cat); render(); });
  $$('[data-gom]', host).forEach(x => x.onclick = () => { F.mes = x.dataset.gom; F.modo = 'mes'; render(); });
  $$('[data-day]', host).forEach(x => x.onclick = () => { const es = ev.filter(e => e.data === x.dataset.day); const md = modal({ title: 'Compromissos de ' + fmtDate(x.dataset.day), ic: 'calendar', body: es.map(e => `<a class="ev" style="background:${EV_CAT[e.cat][1]};font-size:12px;padding:5px 8px;margin-bottom:5px" href="#/${e.go}">${esc(EV_CAT[e.cat][0])} · ${esc(e.txt)}</a>`).join('') }); md.el.addEventListener('click', e => { if (e.target.closest('a.ev')) md.close(); }); });
};

/* ---------- Central de documentos ---------- */
V.documentos = host => {
  const F = UI.f.docs = UI.f.docs || { q: '', path: [] };
  const tab = UI.qs.tab || 'arquivos';
  host.innerHTML = `<div class="tabs"><button data-tab="arquivos" class="${tab === 'arquivos' ? 'on' : ''}">Arquivos</button><button data-tab="faltantes" class="${tab === 'faltantes' ? 'on' : ''}">Documentos faltantes</button><button data-tab="pacote" class="${tab === 'pacote' ? 'on' : ''}">Pacote de prestação de contas</button></div><div id="dcb"></div>`;
  $$('[data-tab]', host).forEach(b => b.onclick = () => go('documentos?tab=' + b.dataset.tab));
  const b = $('#dcb', host);
  if (tab === 'faltantes') return faltantesView(b);
  if (tab === 'pacote') return pacoteView(b);
  const docs = S.documentos.filter(d => empOk(d.empresaId));
  const tree = {}; docs.forEach(d => { const e = empNome(d.empresaId) || 'Sem empresa', c = ctNome(d.contratoId) || 'Geral da empresa'; (((tree[e] = tree[e] || {})[c] = tree[e][c] || {})[d.ano] = tree[e][c][d.ano] || {})[d.mes] = ((tree[e][c][d.ano] || {})[d.mes] || {}); const cat = d.categoria || 'Outros'; tree[e][c][d.ano][d.mes][cat] = (tree[e][c][d.ano][d.mes][cat] || 0) + 1; });
  const p = F.path;
  let rows = docs.filter(d => (!p[0] || (empNome(d.empresaId) || 'Sem empresa') === p[0]) && (!p[1] || (ctNome(d.contratoId) || 'Geral da empresa') === p[1]) && (!p[2] || d.ano === p[2]) && (!p[3] || d.mes === p[3]) && (!p[4] || (d.categoria || 'Outros') === p[4]));
  if (F.q) rows = rows.filter(d => norm([d.nome, d.categoria, ctNome(d.contratoId), empNome(d.empresaId), d.item].join(' ')).includes(norm(F.q)));
  const treeHTML = Object.entries(tree).map(([e, cs]) => `<details ${p[0] === e ? 'open' : ''}><summary data-p='${esc(JSON.stringify([e]))}'>${icon('building-2')} ${esc(e)}</summary>${Object.entries(cs).map(([c, as]) => `<details ${p[1] === c ? 'open' : ''}><summary data-p='${esc(JSON.stringify([e, c]))}'>${icon('folder')} ${esc(c)}</summary>${Object.entries(as).map(([a, ms]) => `<details ${p[2] === a ? 'open' : ''}><summary data-p='${esc(JSON.stringify([e, c, a]))}'>${a}</summary>${Object.entries(ms).sort().map(([mm, cats]) => `<details ${p[3] === mm ? 'open' : ''}><summary data-p='${esc(JSON.stringify([e, c, a, mm]))}'>${MESES[+mm - 1] || mm}</summary>${Object.entries(cats).map(([cat, n]) => `<div class="lf" data-p='${esc(JSON.stringify([e, c, a, mm, cat]))}'>${esc(cat)} (${n})</div>`).join('')}</details>`).join('')}</details>`).join('')}</details>`).join('')}</details>`).join('');
  b.innerHTML = `<div class="grid" style="grid-template-columns:minmax(220px,280px) minmax(0,1fr)"><div class="card tree" style="max-height:72vh;overflow:auto"><b>Empresa › Cliente › Ano › Mês › Categoria</b><div style="margin-top:8px"><div class="lf" data-p='[]'>Todos os documentos (${docs.length})</div>${treeHTML || '<div class="muted small">Nenhum documento.</div>'}</div></div>
  <div><div class="toolbar"><div class="gsearch"><i data-lucide="search"></i><input id="dq" placeholder="Pesquisar documento…" value="${esc(F.q)}"></div>${p.length ? `<span class="tag nv">${esc(p.join(' › '))}</span><button class="btn sm" id="dclr">${icon('x')}</button>` : ''}<span class="sp"></span><span id="dsel"></span><button class="btn p" id="dup">${icon('upload')} Enviar arquivos</button></div><div id="dtb"></div></div></div>`;
  refreshIcons(b);
  $$('[data-p]', b).forEach(x => x.addEventListener('click', e => { if (x.tagName === 'SUMMARY') { /* deixa abrir */ } F.path = JSON.parse(x.dataset.p); setTimeout(render, x.tagName === 'SUMMARY' ? 0 : 0); }));
  $('#dq', b).oninput = debounce(e => { F.q = e.target.value; render(); const i = $('#dq'); i && (i.focus(), i.setSelectionRange(99, 99)); }, 350);
  const dc = $('#dclr', b); if (dc) dc.onclick = () => { F.path = []; render(); };
  $('#dup', b).onclick = () => uploadDocsDlg(p);
  const cols = [{ k: 'nome', l: 'Arquivo', f: r => `${icon(r.tipo && r.tipo.includes('pdf') ? 'file-text' : r.tipo && r.tipo.startsWith('image') ? 'image' : r.tipo && r.tipo.includes('xml') ? 'file-code' : 'file')} <b>${esc(r.nome)}</b>${(r.versao || 1) > 1 ? ` <span class="tag info">v${r.versao}</span>` : ''}` }, { k: 'cat', l: 'Categoria', f: r => esc(r.categoria || 'Outros') + (r.item ? ` <span class="tag">${esc(r.item)}</span>` : ''), v: r => r.categoria, x: r => r.categoria }, ctCol, empCol, { k: 'ref', l: 'Ano/mês', f: r => `${r.mes}/${r.ano}`, v: r => r.ano + r.mes, x: r => r.mes + '/' + r.ano }, { k: 'tam', l: 'Tamanho', num: true, f: r => fmtNum((r.tam || 0) / 1024, 0) + ' KB', v: r => r.tam }, { k: 'criadoEm', l: 'Enviado em', f: r => fmtDT(r.criadoEm), v: r => r.criadoEm, x: r => fmtDT(r.criadoEm) }];
  renderTable($('#dtb', b), { id: 'docs', rows, cols, select: true, defSort: { k: 'criadoEm', d: 'desc' }, empty: 'Nenhum documento. Envie arquivos ou anexe-os pelos módulos.', emptyIcon: 'folder-open',
    actions: r => `<button class="btn sm" data-v="${r.id}" title="Visualizar">${icon('eye')}</button><button class="btn sm" data-d="${r.id}" title="Download">${icon('download')}</button><button class="btn sm" data-r="${r.id}" title="Substituir (nova versão)">${icon('replace')}</button><button class="btn sm" data-h="${r.id}" title="Versões">${icon('history')}</button><button class="btn sm d" data-x="${r.id}">${icon('trash-2')}</button>`,
    onSel: sel => { const el = $('#dsel', b); el.innerHTML = sel.size ? `<span class="row"><span class="tag info">${sel.size} selecionado(s)</span><button class="btn sm" id="dmerge">${icon('combine')} Unificar PDFs</button><button class="btn sm" id="dzip">${icon('file-archive')} Baixar pacote (.zip)</button></span>` : ''; refreshIcons(el); if (sel.size) { $('#dmerge', el).onclick = () => mergePDFs([...sel], 'Documentos_unificados_' + today()); $('#dzip', el).onclick = () => zipDocs([...sel], 'Pacote_documentos_' + today()); } },
    bind: h => { h.addEventListener('click', async e => { const t = e.target.closest('button'); if (!t) return; if (t.dataset.v) viewDoc(t.dataset.v); if (t.dataset.d) downloadDoc(t.dataset.d); if (t.dataset.r) substituirDoc(t.dataset.r); if (t.dataset.h) versoesDlg(t.dataset.h); if (t.dataset.x) { if (await confirmDlg('Excluir o documento e todas as versões? Vínculos em checklists e registros serão removidos.', { danger: true, ok: 'Excluir' })) await excluirDoc(t.dataset.x); } }); } });
};
async function excluirDoc(id) {
  const d = S.documentos.find(x => x.id === id); if (!d) return;
  for (const v of d.versoes || [{ fileId: d.fileId }]) await DB.del('files', v.fileId);
  for (const st of ['receber', 'pagar', 'notas', 'beneficios', 'folha', 'fgts', 'dctf', 'certidoes', 'rescisoes', 'planos']) for (const r of S[st].filter(r => (r.anexos || []).includes(id))) { r.anexos = r.anexos.filter(x => x !== id); await save(st, r, { silent: true }); }
  for (const p of S.prestacoes.filter(p => p.itens.some(i => (i.anexos || []).includes(id)) || (p.comprovanteEnvio || []).includes(id))) { p.itens.forEach(i => i.anexos = (i.anexos || []).filter(x => x !== id)); p.comprovanteEnvio = (p.comprovanteEnvio || []).filter(x => x !== id); await save('prestacoes', p, { silent: true }); }
  await removeRec('documentos', id, 'Documento excluído: ' + d.nome); toast('Documento excluído.', 'ok'); render();
}
function substituirDoc(id) {
  const d = S.documentos.find(x => x.id === id);
  const inp = document.createElement('input'); inp.type = 'file'; inp.onchange = async () => { const f = inp.files[0]; if (!f) return; const fid = await putFile(f, f.name); d.versoes = d.versoes || [{ fileId: d.fileId, nome: d.nome, ts: d.criadoEm, tam: d.tam }]; d.versoes.push({ fileId: fid, nome: f.name, ts: Date.now(), tam: f.size }); Object.assign(d, { fileId: fid, nome: f.name, tipo: f.type || extTipo(f.name), tam: f.size, versao: d.versoes.length }); await save('documentos', d, { desc: 'Nova versão v' + d.versao + ': ' + f.name }); toast('Documento substituído (versão ' + d.versao + '). Histórico preservado.', 'ok'); render(); }; inp.click();
}
function versoesDlg(id) {
  const d = S.documentos.find(x => x.id === id); const vs = d.versoes || [{ fileId: d.fileId, nome: d.nome, ts: d.criadoEm, tam: d.tam }];
  const m = modal({ title: 'Versões — ' + esc(d.nome), ic: 'history', body: `<table class="t"><thead><tr><th>Versão</th><th>Arquivo</th><th>Data</th><th>Tamanho</th><th></th></tr></thead><tbody>${vs.map((v, i) => `<tr><td>v${i + 1}${v.fileId === d.fileId ? ' <span class="tag ok">atual</span>' : ''}</td><td>${esc(v.nome)}</td><td>${fmtDT(v.ts)}</td><td>${fmtNum((v.tam || 0) / 1024, 0)} KB</td><td><button class="btn sm" data-vf="${v.fileId}">${icon('download')}</button></td></tr>`).join('')}</tbody></table>` });
  $$('[data-vf]', m.el).forEach(b => b.onclick = async () => { const f = await getFile(b.dataset.vf); if (f) download(f.blob, f.nome); });
}
function uploadDocsDlg(path = []) {
  const eDef = path[0] ? (S.empresas.find(e => (e.nomeFantasia || e.razaoSocial) === path[0]) || {}).id : empDef();
  const cDef = path[1] ? (S.contratos.find(c => c.nome === path[1]) || {}).id : '';
  const fields = [{ k: 'empresaId', l: 'Empresa', t: 'empresa', def: eDef, w: 'w6' }, { k: 'contratoId', l: 'Cliente / contrato', t: 'contrato', def: cDef, blank: 'Geral da empresa', w: 'w6' }, { k: 'comp', l: 'Ano/mês de referência', t: 'month', req: true, def: path[2] && path[3] ? path[2] + '-' + path[3] : compReal(), w: 'w6' }, { k: 'categoria', l: 'Categoria', t: 'select', opts: Object.values(CATS).concat(['Contratos', 'Comprovantes de recebimento', 'Comprovantes de pagamento', 'Comprovantes de envio', 'Plano de Ação', 'Outros']), def: path[4] || 'Outros', w: 'w6' }];
  openForm({ title: 'Enviar arquivos', fields, ic: 'upload', extraBody: `<div class="f w12" style="margin-top:12px"><label>Arquivos (PDF, imagens, XML, Excel — múltiplos)</label><input type="file" id="upf" multiple accept=".pdf,.xml,image/*,.xlsx,.xls,.csv"></div>`,
    onSave: async (o, m) => { const fs = [...$('#upf', m.el).files]; if (!fs.length) { toast('Selecione ao menos um arquivo.', 'warn'); return false; } for (const f of fs) await addDocumento(f, o); toast(fs.length + ' arquivo(s) enviado(s).', 'ok'); render(); } });
}
function faltantesView(b) {
  const c = compAtual();
  const rows = []; S.prestacoes.filter(p => p.comp === c && matchEmp(p)).forEach(p => p.itens.filter(i => CALC.itemAplicavel(i) && (i.obrig !== 'quando_necessario' || i.status) && i.status !== 'ok').forEach(i => rows.push({ id: p.id + i.code, p, i })));
  const semAnexo = []; S.prestacoes.filter(p => p.comp === c && matchEmp(p)).forEach(p => p.itens.filter(i => i.status === 'ok' && !(i.anexos || []).length).forEach(i => semAnexo.push({ id: p.id + i.code + 's', p, i })));
  b.innerHTML = compBar(b, `<span class="sp"></span>${exportMenu()}`) + `<div class="kpis" style="margin-bottom:14px">${kpiHTML([['Documentos faltantes', rows.length, 'file-warning', 'var(--err)'], ['Clientes com pendências', new Set(rows.map(r => r.p.contratoId)).size, 'users', 'var(--warn)'], ['Itens OK sem arquivo anexado', semAnexo.length, 'paperclip', 'var(--info)', 'Conferir se o arquivo está arquivado no sistema']])}</div><div id="ftb3"></div>`;
  bindCompBar(b);
  const cols = [{ k: 'cli', l: 'Cliente', f: r => `<a href="#/prestacao?ct=${r.p.contratoId}&comp=${r.p.comp}">${esc(ctNome(r.p.contratoId))}</a>`, v: r => ctNome(r.p.contratoId), x: r => ctNome(r.p.contratoId) }, { k: 'emp', l: 'Empresa', f: r => esc(empNome(recEmp(r.p)) || '—'), x: r => empNome(recEmp(r.p)) }, { k: 'item', l: 'Item', f: r => esc(r.i.code), v: r => parseFloat(r.i.code), x: r => r.i.code }, { k: 'desc', l: 'Documento', f: r => esc(r.i.desc), x: r => r.i.desc }, { k: 'cat', l: 'Categoria', f: r => esc(CATS[r.i.cat] || ''), x: r => CATS[r.i.cat] }, { k: 'st', l: 'Situação', f: r => r.i.status === 'pendente' ? '<span class="tag warn">Pendente</span>' : '<span class="tag">Não marcado</span>', x: r => stLbl(r.i.status) }, { k: 'resp', l: 'Responsável', f: r => esc(r.i.resp || r.p.resp || '—'), x: r => r.i.resp || r.p.resp }, { k: 'lim', l: 'Data limite', f: r => fmtDate(CALC.prest(r.p).limite), v: r => CALC.prest(r.p).limite, x: r => fmtDate(CALC.prest(r.p).limite) }, { k: 'just', l: 'Justificativa', f: r => esc(r.i.just || ''), x: r => r.i.just || '' }];
  renderTable($('#ftb3', b), { id: 'falt', rows, cols, defSort: { k: 'cli', d: 'asc' }, empty: 'Nenhum documento faltante na competência.' });
  bindExport(b, () => ({ title: 'Pendências documentais', cols, rows: TABLES.falt.sorted, periodo: fmtCompL(c) }));
  refreshIcons(b);
}
function pacoteView(b) {
  const c = compAtual();
  const ps = S.prestacoes.filter(p => p.comp === c && matchEmp(p)).sort((a, x) => ctNome(a.contratoId).localeCompare(ctNome(x.contratoId)));
  b.innerHTML = compBar(b) + `<div class="card"><p style="margin-top:0">Gere o pacote de prestação de contas de um cliente com o <b>checklist em PDF</b> e os documentos anexados aos itens. O sistema <b>não envia</b> e-mails nem acessa portais: o pacote é exportado para envio manual.</p><div class="row"><select id="pkp" style="min-width:300px">${optList([{ v: '', l: 'Selecione o cliente…' }].concat(ps.map(p => ({ v: p.id, l: ctNome(p.contratoId) + ' · ' + fmtPct(CALC.prest(p).pct) }))))}</select><button class="btn p" id="pkgo">${icon('package')} Montar pacote</button></div></div>`;
  bindCompBar(b); refreshIcons(b);
  $('#pkgo', b).onclick = () => { const p = S.prestacoes.find(x => x.id === $('#pkp', b).value); if (!p) return toast('Selecione o cliente.', 'warn'); pacoteDlg(p); };
}
function pacoteDlg(p) {
  const c = ct(p.contratoId); const its = p.itens.filter(i => (i.anexos || []).length);
  const m = modal({ title: 'Pacote de prestação de contas — ' + esc(c.nome) + ' · ' + fmtComp(p.comp), size: 'lg', ic: 'package', body: `${its.length ? `<p class="small muted" style="margin-top:0">Selecione os documentos a incluir. ${c.unificado ? '<b>Este cliente exige arquivo unificado</b> — prefira “PDF unificado”.' : ''} ${c.impresso ? '<b>Este cliente exige via impressa</b> de documentos especificados.' : ''}</p><div class="tw"><table class="t"><thead><tr><th><input type="checkbox" id="pkall" checked></th><th>Item</th><th>Documento</th><th>Arquivo</th></tr></thead><tbody>${its.flatMap(i => i.anexos.map(id => { const d = S.documentos.find(x => x.id === id); return d ? `<tr><td><input type="checkbox" data-pk="${id}" checked></td><td>${esc(i.code)}</td><td>${esc(i.desc)}</td><td>${esc(d.nome)}</td></tr>` : ''; })).join('')}</tbody></table></div>` : '<div class="empty">Nenhum documento anexado aos itens deste checklist. O pacote conterá apenas o checklist.</div>'}<label class="row" style="margin-top:10px"><input type="checkbox" id="pkck" checked> Incluir checklist em PDF (identificação do cliente, empresa, competência e responsável)</label>`,
    foot: `<button class="btn" data-x>Cancelar</button><button class="btn" id="pkzip">${icon('file-archive')} Baixar .zip</button><button class="btn p" id="pkpdf">${icon('combine')} PDF unificado</button>` });
  const all = $('#pkall', m.el); if (all) all.onchange = () => $$('[data-pk]', m.el).forEach(x => x.checked = all.checked);
  const sel = () => $$('[data-pk]:checked', m.el).map(x => x.dataset.pk);
  const base = `Prestacao_${c.nome.replace(/[^\w]+/g, '_')}_${p.comp}`;
  $('#pkpdf', m.el).onclick = async () => { const ckBlob = $('#pkck', m.el).checked ? await checklistBlob(p) : null; await mergePDFs(sel(), base, ckBlob); await audit('Exportação', 'prestacoes', p.id, 'Pacote PDF gerado ' + c.nome); };
  $('#pkzip', m.el).onclick = async () => { const ckBlob = $('#pkck', m.el).checked ? await checklistBlob(p) : null; await zipDocs(sel(), base, ckBlob ? [{ nome: '00_Checklist_' + base + '.pdf', blob: ckBlob }] : []); await audit('Exportação', 'prestacoes', p.id, 'Pacote ZIP gerado ' + c.nome); };
}
async function checklistBlob(p) { return checklistPDF(p, true); }
async function mergePDFs(ids, nome, firstBlob) {
  if (!window.PDFLib) return toast('Biblioteca PDF-Lib não carregada (requer internet).', 'err');
  const out = await PDFLib.PDFDocument.create(); let n = 0, skip = [];
  const addPdf = async bytes => { const src = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true }); (await out.copyPages(src, src.getPageIndices())).forEach(pg => out.addPage(pg)); n++; };
  try {
    if (firstBlob) await addPdf(await firstBlob.arrayBuffer());
    for (const id of ids) {
      const d = S.documentos.find(x => x.id === id); const f = d && await getFile(d.fileId); if (!f) continue;
      const t = d.tipo || f.tipo || '';
      try {
        if (t.includes('pdf')) await addPdf(await f.blob.arrayBuffer());
        else if (/image\/(png|jpe?g)/.test(t)) { const bytes = await f.blob.arrayBuffer(); const img = t.includes('png') ? await out.embedPng(bytes) : await out.embedJpg(bytes); const pg = out.addPage([595, 842]); const sc = Math.min(555 / img.width, 802 / img.height, 1); pg.drawImage(img, { x: (595 - img.width * sc) / 2, y: (842 - img.height * sc) / 2, width: img.width * sc, height: img.height * sc }); n++; }
        else skip.push(d.nome);
      } catch (e) { skip.push(d.nome + ' (erro: ' + e.message + ')'); }
    }
    if (!n) return toast('Nenhum PDF/imagem compatível selecionado.', 'warn');
    download(new Blob([await out.save()], { type: 'application/pdf' }), nome + '.pdf');
    toast(`PDF unificado gerado (${n} arquivo(s)).${skip.length ? ' Não incluídos (formato incompatível): ' + esc(skip.join(', ')) : ''}`, skip.length ? 'warn' : 'ok', 6000);
  } catch (e) { console.error(e); toast('Falha ao unificar PDFs: ' + esc(e.message), 'err'); }
}
async function zipDocs(ids, nome, extras = []) {
  if (!window.JSZip) return toast('Biblioteca JSZip não carregada (requer internet).', 'err');
  const z = new JSZip(); const used = {};
  extras.forEach(e => z.file(e.nome, e.blob));
  for (const id of ids) { const d = S.documentos.find(x => x.id === id); const f = d && await getFile(d.fileId); if (!f) continue; const folder = (d.item ? d.item + '_' : '') + (d.categoria || 'Outros').replace(/[^\w]+/g, '_'); let fn = folder + '/' + d.nome; if (used[fn]) fn = folder + '/' + (++used[fn]) + '_' + d.nome; else used[fn] = 1; z.file(fn, f.blob); }
  download(await z.generateAsync({ type: 'blob' }), nome + '.zip'); toast('Pacote .zip gerado para envio manual.', 'ok');
}
