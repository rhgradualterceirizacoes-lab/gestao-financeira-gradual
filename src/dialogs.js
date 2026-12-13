/* ===================== DIÁLOGOS FINANCEIROS E DOCUMENTAIS ===================== */
function contaOpts(eid) { return [{ v: '', l: '— Sem conta —' }].concat(S.contas.filter(c => !eid || !c.empresaId || c.empresaId === eid).map(c => ({ v: c.id, l: `${c.banco} ${c.agencia || ''}/${c.conta || ''} ${c.descricao ? '· ' + c.descricao : ''}` }))); }
function baixaDlg(store, r) {
  const c = store === 'receber' ? CALC.rec(r) : CALC.pag(r);
  if (c.saldo <= 0.009) { toast('Este título não possui saldo em aberto.', 'warn'); return; }
  const lbl = store === 'receber' ? 'recebimento' : 'pagamento';
  const fields = [{ k: 'data', l: 'Data do ' + lbl, t: 'date', req: true, def: today(), w: 'w4' }, { k: 'valor', l: 'Valor', t: 'money', req: true, min: 0.01, def: c.saldo, w: 'w4', valid: v => v > c.saldo + 0.009 ? 'Valor maior que o saldo em aberto (' + fmtBRL(c.saldo) + ').' : '' }, { k: 'forma', l: 'Forma', t: 'select', opts: FORMAS, def: r.formaPagamento, w: 'w4' }, { k: 'contaId', l: 'Conta bancária', t: 'select', opts: () => contaOpts(recEmp(r)), blank: false, w: 'w6' }, { k: 'obs', l: 'Observação', w: 'w6' }];
  openForm({ title: `Registrar ${lbl} — saldo ${fmtBRL(c.saldo)}`, fields, size: 'sm', ic: 'badge-dollar-sign',
    extraBody: `<div class="f w12" style="margin-top:10px"><label>Comprovante (opcional)</label><input type="file" id="bxfile" accept=".pdf,image/*"></div><p class="small muted">Valores inferiores ao saldo são registrados como ${lbl} parcial.</p>`,
    onSave: async (o, m) => {
      const f = $('#bxfile', m.el).files[0]; let docId = '';
      if (f) { const d = await addDocumento(f, { empresaId: recEmp(r), contratoId: r.contratoId, comp: r.comp, categoria: store === 'receber' ? 'Comprovantes de recebimento' : 'Comprovantes de pagamento', origem: { store, id: r.id } }); docId = d.id; }
      r.pagamentos = r.pagamentos || []; r.pagamentos.push({ id: uid(), data: o.data, valor: o.valor, forma: o.forma, contaId: o.contaId, obs: o.obs, docId, ts: Date.now() });
      if (docId) { r.anexos = r.anexos || []; r.anexos.push(docId); }
      await save(store, r, { desc: `Baixa ${lbl} ${fmtBRL(o.valor)} · ${ctNome(r.contratoId) || r.fornecedor || ''}` }); toast(lbl[0].toUpperCase() + lbl.slice(1) + ' registrado.', 'ok'); render();
    } });
}
function histFinDlg(store, r) {
  const draw = () => {
    const c = store === 'receber' ? CALC.rec(r) : CALC.pag(r);
    const pg = (r.pagamentos || []).map((p, i) => `<tr><td>${fmtDate(p.data)}</td><td class="num">${fmtBRL(p.valor)}</td><td>${esc(p.forma || '')}</td><td>${esc((S.contas.find(x => x.id === p.contaId) || {}).banco || '—')}</td><td>${esc(p.obs || '')}</td><td>${p.docId ? `<button class="btn sm" data-vd="${p.docId}">${icon('eye')}</button>` : ''}</td><td class="act"><button class="btn sm d" data-rp="${i}">${icon('trash-2')}</button></td></tr>`).join('');
    const hs = (r.historico || []).slice().reverse().map(h => `<tr><td>${fmtDT(h.ts)}</td><td>${esc(h.tipo)}</td><td>${esc(h.desc)}</td></tr>`).join('');
    return `<div class="kpis" style="margin-bottom:12px">${store === 'receber' ? `<div class="kpi"><div class="l">Líquido</div><div class="v">${fmtBRL(c.liquido)}</div></div><div class="kpi" style="--c:var(--ok)"><div class="l">Recebido</div><div class="v">${fmtBRL(c.recebido)}</div></div>` : `<div class="kpi"><div class="l">Valor</div><div class="v">${fmtBRL(c.valor)}</div></div><div class="kpi" style="--c:var(--ok)"><div class="l">Pago</div><div class="v">${fmtBRL(c.pago)}</div></div>`}<div class="kpi" style="--c:var(--info)"><div class="l">Saldo</div><div class="v">${fmtBRL(c.saldo)}</div></div><div class="kpi"><div class="l">Status</div><div class="v">${tag(c.st)}</div></div></div>
    <h4 style="margin:6px 0">${store === 'receber' ? 'Recebimentos' : 'Pagamentos'}</h4><div class="tw"><table class="t"><thead><tr><th>Data</th><th class="num">Valor</th><th>Forma</th><th>Conta</th><th>Obs.</th><th>Comp.</th><th></th></tr></thead><tbody>${pg || '<tr><td colspan="7" class="muted">Nenhum lançamento.</td></tr>'}</tbody></table></div>
    <h4 style="margin:14px 0 6px">Histórico de cobranças e renegociações</h4><div class="tw"><table class="t"><thead><tr><th>Data</th><th>Tipo</th><th>Descrição</th></tr></thead><tbody>${hs || '<tr><td colspan="3" class="muted">Sem registros.</td></tr>'}</tbody></table></div>
    <h4 style="margin:14px 0 6px">Anexos</h4><div id="hfan"></div>`;
  };
  const m = modal({ title: (store === 'receber' ? 'Título a receber — ' : 'Despesa — ') + (ctNome(r.contratoId) || r.fornecedor || ''), size: 'lg', body: draw(), ic: 'history',
    foot: `${store === 'receber' ? `<button class="btn" id="hreneg">${icon('refresh-ccw')} Renegociar</button><button class="btn" id="hcob">${icon('message-square-text')} Cobrança</button>` : ''}<button class="btn" id="hanx">${icon('paperclip')} Anexos</button><button class="btn p" id="hbx">${icon('badge-dollar-sign')} Registrar ${store === 'receber' ? 'recebimento' : 'pagamento'}</button><button class="btn" data-x>Fechar</button>` });
  const bind = () => {
    docsInline($('#hfan', m.el), r.anexos || []);
    $$('[data-rp]', m.el).forEach(b => b.onclick = async () => { if (!await confirmDlg('Estornar este lançamento?', { danger: true, ok: 'Estornar' })) return; const p = r.pagamentos.splice(+b.dataset.rp, 1)[0]; (r.historico = r.historico || []).push({ ts: Date.now(), tipo: 'Estorno', desc: `${fmtBRL(p.valor)} de ${fmtDate(p.data)}` }); await save(store, r, { desc: 'Estorno ' + fmtBRL(p.valor) }); m.body.innerHTML = draw(); refreshIcons(m.el); bind(); render(); });
    $$('[data-vd]', m.el).forEach(b => b.onclick = () => viewDoc(b.dataset.vd));
  };
  bind();
  $('#hbx', m.el).onclick = () => { m.close(); baixaDlg(store, r); };
  $('#hanx', m.el).onclick = () => { m.close(); anexosDlg(store, r, { categoria: store === 'receber' ? 'Contas a receber' : 'Contas a pagar' }); };
  const rn = $('#hreneg', m.el); if (rn) rn.onclick = () => { m.close(); renegDlg(r); };
  const cb = $('#hcob', m.el); if (cb) cb.onclick = () => { m.close(); cobrancaDlg(r); };
}
function renegDlg(r) {
  openForm({ title: 'Renegociação do título', size: 'sm', ic: 'refresh-ccw', fields: [{ k: 'vencimento', l: 'Novo vencimento', t: 'date', req: true, def: r.vencimento, w: 'w6' }, { k: 'descontos', l: 'Descontos', t: 'money', def: r.descontos, w: 'w6' }, { k: 'juros', l: 'Juros', t: 'money', def: r.juros, w: 'w6' }, { k: 'multas', l: 'Multas', t: 'money', def: r.multas, w: 'w6' }, { k: 'just', l: 'Condições / justificativa', t: 'textarea', req: true, w: 'w12' }],
    onSave: async o => { (r.historico = r.historico || []).push({ ts: Date.now(), tipo: 'Renegociação', desc: `Venc. ${fmtDate(r.vencimento)} → ${fmtDate(o.vencimento)}. ${o.just}` }); Object.assign(r, { vencimento: o.vencimento, descontos: o.descontos, juros: o.juros, multas: o.multas, renegociado: true }); await save('receber', r, { desc: 'Renegociação ' + ctNome(r.contratoId) }); toast('Renegociação registrada.', 'ok'); render(); } });
}
function cobrancaDlg(r) {
  const c = ct(r.contratoId) || {}, k = CALC.rec(r), e = emp(recEmp(r)) || {};
  const txt = `Prezado(a) ${c.sindico || 'responsável'},\n\nIdentificamos em aberto o título referente à competência ${fmtCompL(r.comp)} do contrato ${c.nome || ''}${r.nf ? ', Nota Fiscal nº ' + r.nf : ''}${r.boleto ? ', boleto nº ' + r.boleto : ''}, com vencimento em ${fmtDate(r.vencimento)} e saldo de ${fmtBRL(k.saldo)}.\n\nSolicitamos, por gentileza, a regularização ou o envio do comprovante caso o pagamento já tenha sido efetuado.\n\nAtenciosamente,\n${e.razaoSocial || e.nomeFantasia || ''}${e.telefone ? '\n' + e.telefone : ''}`;
  const m = modal({ title: 'Mensagem de cobrança — revise antes de enviar', size: '', ic: 'message-square-text', body: `<div class="fg"><div class="f w6"><label>E-mail do destinatário</label><input id="cbem" value="${esc(c.email || c.emailsEnvio || '')}"></div><div class="f w6"><label>WhatsApp (com DDD)</label><input id="cbwa" value="${esc(c.telefone || '')}"></div><div class="f w12"><label>Assunto</label><input id="cbas" value="${esc('Cobrança — ' + (c.nome || '') + ' — ' + fmtComp(r.comp))}"></div><div class="f w12"><label>Mensagem</label><textarea id="cbtx" style="min-height:220px">${esc(txt)}</textarea></div></div><p class="small muted">O sistema não envia mensagens automaticamente. Os botões abrem seu cliente de e-mail ou o WhatsApp com o texto revisado; o envio é registrado no histórico de cobranças.</p>`,
    foot: `<button class="btn" id="cbcp">${icon('copy')} Copiar</button><button class="btn" id="cbwab">${icon('message-circle')} Abrir WhatsApp</button><button class="btn p" id="cbmail">${icon('mail')} Abrir e-mail</button>` });
  const reg = async canal => { (r.historico = r.historico || []).push({ ts: Date.now(), tipo: 'Cobrança', desc: `Mensagem preparada via ${canal} para ${canal === 'WhatsApp' ? $('#cbwa', m.el).value : $('#cbem', m.el).value}` }); await save('receber', r, { desc: 'Cobrança registrada ' + (c.nome || '') }); };
  $('#cbcp', m.el).onclick = async () => { try { await navigator.clipboard.writeText($('#cbtx', m.el).value); toast('Mensagem copiada.', 'ok'); } catch (e) { toast('Não foi possível copiar.', 'err'); } await reg('cópia'); };
  $('#cbmail', m.el).onclick = async () => { window.open(`mailto:${encodeURIComponent($('#cbem', m.el).value.replace(/;\s*/g, ','))}?subject=${encodeURIComponent($('#cbas', m.el).value)}&body=${encodeURIComponent($('#cbtx', m.el).value)}`); await reg('e-mail'); };
  $('#cbwab', m.el).onclick = async () => { const n = $('#cbwa', m.el).value.replace(/\D/g, ''); if (n.length < 10) return toast('Informe um número de WhatsApp válido com DDD.', 'warn'); window.open(`https://wa.me/55${n.replace(/^55/, '')}?text=${encodeURIComponent($('#cbtx', m.el).value)}`, '_blank'); await reg('WhatsApp'); };
}
function msgNotaDlg(n) {
  const c = ct(n.contratoId) || {}, e = emp(recEmp(n)) || {}, k = CALC.nf(n);
  const txt = `Prezado(a) ${c.sindico || 'responsável'},\n\nEncaminhamos a Nota Fiscal de Prestação de Serviços nº ${n.numero || '[número]'}${n.serie ? ' série ' + n.serie : ''}, referente à competência ${fmtCompL(n.comp)} do contrato ${c.nome || ''}, no valor bruto de ${fmtBRL(n.valorBruto)}${k.ret ? ' (retenções de ' + fmtBRL(k.ret) + '; líquido ' + fmtBRL(k.liquido) + ')' : ''}${n.vencimento ? ', com vencimento em ' + fmtDate(n.vencimento) : ''}.${n.boletoNum ? '\nSegue também o boleto nº ' + n.boletoNum + '.' : ''}\n\nPermanecemos à disposição.\n\nAtenciosamente,\n${e.razaoSocial || e.nomeFantasia || ''}`;
  const dest = c.emailsCat && c.emailsCat[7] ? c.emailsCat[7] : (c.emailsEnvio || c.email || '');
  const m = modal({ title: 'Mensagem de envio da nota fiscal', ic: 'send', body: `<div class="fg"><div class="f w12"><label>Destinatários</label><input id="nfem" value="${esc(dest)}"></div><div class="f w12"><label>Assunto</label><input id="nfas" value="${esc('NF ' + (n.numero || '') + ' — ' + (c.nome || '') + ' — ' + fmtComp(n.comp))}"></div><div class="f w12"><label>Mensagem</label><textarea id="nftx" style="min-height:200px">${esc(txt)}</textarea></div></div>${c.portal ? `<p class="small">Este cliente utiliza portal: <a href="${esc(c.portal)}" target="_blank" rel="noopener">${esc(c.portal)}</a></p>` : ''}<p class="small muted">Anexe o PDF/XML manualmente no seu cliente de e-mail. O sistema registra a data de envio quando você confirma.</p>`,
    foot: `<button class="btn" id="nfcp">${icon('copy')} Copiar</button><button class="btn" id="nfmail">${icon('mail')} Abrir e-mail</button><button class="btn p" id="nfok">${icon('check')} Marcar como enviada</button>` });
  $('#nfcp', m.el).onclick = async () => { try { await navigator.clipboard.writeText($('#nftx', m.el).value); toast('Copiado.', 'ok'); } catch (e) { } };
  $('#nfmail', m.el).onclick = () => window.open(`mailto:${encodeURIComponent($('#nfem', m.el).value.replace(/;\s*/g, ','))}?subject=${encodeURIComponent($('#nfas', m.el).value)}&body=${encodeURIComponent($('#nftx', m.el).value)}`);
  $('#nfok', m.el).onclick = async () => { n.status = 'Enviada'; n.dataEnvio = n.dataEnvio || today(); if (n.boletoStatus === 'Emitido') n.boletoStatus = 'Enviado'; await save('notas', n, { desc: 'NF enviada ' + (n.numero || '') }); m.close(); toast('Nota marcada como enviada.', 'ok'); render(); };
}
async function gerarTitulo(n) {
  if (S.receber.some(r => r.notaId === n.id)) { toast('Já existe título a receber vinculado a esta nota.', 'warn'); return; }
  if (n.status === 'Cancelada' || n.status === 'Substituída') { toast('Nota cancelada/substituída não gera título.', 'warn'); return; }
  const c = ct(n.contratoId) || {};
  const venc = n.vencimento || (c.diaVencimento && n.comp ? compAdd(n.comp, 1) + '-' + pad(Math.min(28, c.diaVencimento)) : '');
  if (!venc) { toast('Informe o vencimento na nota fiscal ou o dia de vencimento no contrato.', 'warn'); return; }
  const k = CALC.nf(n);
  await save('receber', { empresaId: recEmp(n), contratoId: n.contratoId, comp: n.comp, nf: n.numero, boleto: n.boletoNum, valorBruto: n.valorBruto, retencoes: k.ret, emissao: n.dataEmissao, vencimento: venc, notaId: n.id, pagamentos: [] }, { desc: 'Título gerado a partir da NF ' + (n.numero || '') });
  toast('Título a receber gerado.', 'ok');
}
function rateioDlg(p) {
  const total = CALC.pag(p).valor;
  let rows = (p.rateio || []).map(x => ({ contratoId: x.contratoId, pct: num(x.pct), valor: has(x.valor) ? num(x.valor) : round2(total * num(x.pct) / 100) }));
  const pctDe = v => total ? Math.round(v / total * 100 * 10000) / 10000 : 0;
  const fmtP = v => fmtNum(v, 2).replace(/,00$/, '');
  const draw = () => `<div class="row" style="justify-content:space-between;margin-bottom:8px"><span>Valor da despesa: <b>${fmtBRL(total)}</b></span><span class="small muted">Digite o <b>valor</b> ou o <b>percentual</b> de cada contrato — o outro campo é calculado automaticamente.</span></div>
    <div class="tw"><table class="t"><thead><tr><th>Contrato</th><th class="num" style="width:150px">Valor (R$)</th><th class="num" style="width:110px">%</th><th style="width:40px"></th></tr></thead><tbody>${rows.map((r, i) => `<tr><td><select data-rc="${i}" style="width:100%">${optList(ctOpts('Selecione', true), r.contratoId)}</select></td><td class="num"><input data-rv="${i}" data-money inputmode="decimal" value="${esc(maskMoneyStr(r.valor))}" style="width:130px;text-align:right"></td><td class="num"><input data-rp="${i}" type="number" step="0.01" min="0" value="${esc(fmtP(r.pct).replace(/\./g, '').replace(',', '.'))}" style="width:90px;text-align:right"></td><td><button class="btn sm d" data-rd="${i}" title="Remover">${icon('x')}</button></td></tr>`).join('')}</tbody>
    <tfoot><tr><td>Total rateado</td><td class="num" id="rtv"></td><td class="num" id="rtp"></td><td></td></tr><tr><td>Falta distribuir</td><td class="num" id="rfv"></td><td class="num" id="rfp"></td><td></td></tr></tfoot></table></div>
    <div class="row" style="margin-top:8px"><button class="btn sm" id="radd">${icon('plus')} Adicionar contrato</button><button class="btn sm" id="rsaldo" title="Coloca o valor que falta na última linha">${icon('corner-down-right')} Lançar saldo na última linha</button><button class="btn sm" id="rig">Dividir igualmente</button><button class="btn sm" id="rcol">Proporcional ao nº de colaboradores</button><button class="btn sm" id="rval">Proporcional ao valor do contrato</button></div>`;
  const m = modal({ title: 'Rateio da despesa', ic: 'split', body: draw(), foot: `<button class="btn d" id="rclr">Remover rateio</button><button class="btn" data-x>Cancelar</button><button class="btn p" id="rsv">Salvar</button>` });
  const totais = () => {
    const tv = round2(sum(rows, 'valor')), tp = Math.round(sum(rows, 'pct') * 100) / 100, fv = round2(total - tv), fp = Math.round((100 - tp) * 100) / 100;
    const ok = Math.abs(fv) < 0.01; const cor = ok ? 'var(--ok)' : 'var(--err)';
    $('#rtv', m.el).textContent = fmtBRL(tv); $('#rtp', m.el).textContent = fmtP(tp) + '%';
    $('#rfv', m.el).innerHTML = `<b style="color:${cor}">${fmtBRL(fv)}</b>`; $('#rfp', m.el).innerHTML = `<b style="color:${cor}">${fmtP(fp)}%</b>`;
  };
  const redraw = () => { m.body.innerHTML = draw(); refreshIcons(m.el); bindMasks(m.el); bind(); totais(); };
  const setValor = (i, v) => { rows[i].valor = round2(v); rows[i].pct = pctDe(rows[i].valor); };
  const prop = f => { const pesos = rows.map(r => num(f(ct(r.contratoId) || {}))); const tot = sum(pesos); if (!tot) return toast('Dados insuficientes nos contratos selecionados.', 'warn'); rows.forEach((r, i) => setValor(i, total * pesos[i] / tot)); fechar(); };
  const fechar = () => { if (!rows.length) return redraw(); const d = round2(total - sum(rows, 'valor')); const u = rows.length - 1; setValor(u, rows[u].valor + d); redraw(); };
  const bind = () => {
    $$('[data-rc]', m.el).forEach(x => x.onchange = () => { rows[+x.dataset.rc].contratoId = x.value; });
    $$('[data-rv]', m.el).forEach(x => x.oninput = () => { const i = +x.dataset.rv; setValor(i, parseMoney(x.value) || 0); $(`[data-rp="${i}"]`, m.el).value = String(Math.round(rows[i].pct * 100) / 100); totais(); });
    $$('[data-rp]', m.el).forEach(x => x.oninput = () => { const i = +x.dataset.rp; rows[i].pct = num(x.value); rows[i].valor = round2(total * rows[i].pct / 100); $(`[data-rv="${i}"]`, m.el).value = maskMoneyStr(rows[i].valor); totais(); });
    $$('[data-rd]', m.el).forEach(x => x.onclick = () => { rows.splice(+x.dataset.rd, 1); redraw(); });
    $('#radd', m.el).onclick = () => { const falta = round2(total - sum(rows, 'valor')); rows.push({ contratoId: '', valor: falta > 0 ? falta : 0, pct: pctDe(falta > 0 ? falta : 0) }); redraw(); const ult = $$('[data-rc]', m.el).pop(); ult && ult.focus(); };
    $('#rsaldo', m.el).onclick = () => { if (!rows.length) return toast('Adicione um contrato primeiro.', 'warn'); fechar(); };
    $('#rig', m.el).onclick = () => { rows.forEach((r, i) => setValor(i, total / rows.length)); fechar(); };
    $('#rcol', m.el).onclick = () => prop(c => c.qtdColab);
    $('#rval', m.el).onclick = () => prop(c => c.valorMensal);
  };
  bindMasks(m.el); bind(); totais();
  $('#rclr', m.el).onclick = async () => { p.rateio = []; await save('pagar', p, { desc: 'Rateio removido' }); m.close(); render(); };
  $('#rsv', m.el).onclick = async () => {
    if (rows.some(r => !r.contratoId)) return toast('Selecione o contrato em todas as linhas.', 'warn');
    if (new Set(rows.map(r => r.contratoId)).size !== rows.length) return toast('Há contrato repetido no rateio.', 'warn');
    if (rows.some(r => r.valor < 0)) return toast('Valores negativos não são permitidos.', 'err');
    if (rows.length && Math.abs(round2(total - sum(rows, 'valor'))) >= 0.01) return toast(`A soma dos valores (${fmtBRL(sum(rows, 'valor'))}) deve ser igual ao valor da despesa (${fmtBRL(total)}). Use "Lançar saldo na última linha".`, 'err', 6000);
    p.rateio = rows.map(r => ({ contratoId: r.contratoId, valor: round2(r.valor), pct: pctDe(r.valor) }));
    await save('pagar', p, { desc: 'Rateio definido (' + rows.length + ' contratos)' }); m.close(); toast('Rateio salvo.', 'ok'); render();
  };
}
function vincCertDlg(c) {
  const sel = new Set(c.contratos || []);
  const list = S.contratos.filter(x => !x.arquivado && (!c.empresaId || x.empresaId === c.empresaId || sel.has(x.id)));
  const m = modal({ title: 'Vincular certidão a contratos', ic: 'link', body: `<p class="small muted">Sem seleção, a certidão vale para todos os contratos da empresa (${esc(empNome(c.empresaId))}). A mesma certidão vigente é reutilizada, evitando duplicidade documental.</p>${list.length ? list.map(x => `<label class="row" style="padding:4px 0"><input type="checkbox" value="${x.id}" ${sel.has(x.id) ? 'checked' : ''}> ${esc(x.nome)}</label>`).join('') : '<div class="empty">Nenhum contrato atribuído a esta empresa.</div>'}`, foot: `<button class="btn" data-x>Cancelar</button><button class="btn p" id="vcok">Salvar</button>` });
  $('#vcok', m.el).onclick = async () => { c.contratos = $$('input[type=checkbox]:checked', m.el).map(i => i.value); await save('certidoes', c, { desc: 'Vínculos da certidão ' + c.tipo }); m.close(); render(); };
}
/* ---------- Documentos ---------- */
async function addDocumento(file, meta) {
  const fileId = await putFile(file, file.name);
  const comp = meta.comp && /^\d{4}-\d{2}$/.test(meta.comp) ? meta.comp : '';
  const d = Object.assign({ nome: file.name, tipo: file.type || extTipo(file.name), tam: file.size, fileId, versao: 1, versoes: [{ fileId, nome: file.name, ts: Date.now(), tam: file.size }], ano: comp ? comp.slice(0, 4) : String(new Date().getFullYear()), mes: comp ? comp.slice(5) : pad(new Date().getMonth() + 1) }, meta);
  if (!d.empresaId && d.contratoId) d.empresaId = (ct(d.contratoId) || {}).empresaId || '';
  await save('documentos', d, { desc: 'Upload: ' + file.name });
  return d;
}
const extTipo = n => ({ pdf: 'application/pdf', xml: 'text/xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xls: 'application/vnd.ms-excel', csv: 'text/csv' }[String(n).split('.').pop().toLowerCase()] || 'application/octet-stream');
async function viewDoc(docId) {
  const d = S.documentos.find(x => x.id === docId); if (!d) return toast('Documento não encontrado.', 'err');
  const f = await getFile(d.fileId); if (!f) return toast('Arquivo não encontrado no armazenamento local.', 'err');
  const url = URL.createObjectURL(f.blob); const t = d.tipo || f.tipo || '';
  let body;
  if (t.includes('pdf')) body = `<iframe src="${url}" style="width:100%;height:70vh;border:0"></iframe>`;
  else if (t.startsWith('image/')) body = `<img src="${url}" style="max-width:100%">`;
  else if (t.includes('xml') || t.includes('text') || t.includes('csv')) body = `<pre style="white-space:pre-wrap;max-height:70vh;overflow:auto;font-size:11.5px">${esc(await f.blob.text())}</pre>`;
  else if (t.includes('sheet') || t.includes('excel')) { if (libOk('XLSX')) { const wb = XLSX.read(await f.blob.arrayBuffer()); body = wb.SheetNames.map(n => `<h4>${esc(n)}</h4><div class="tw" style="max-height:50vh">${XLSX.utils.sheet_to_html(wb.Sheets[n]).replace(/<table/, '<table class="t"')}</div>`).join(''); } else body = '<div class="empty">Visualização de planilhas requer a biblioteca SheetJS.</div>'; }
  else body = '<div class="empty">Pré-visualização indisponível para este formato. Use o download.</div>';
  const m = modal({ title: esc(d.nome) + ` <span class="tag">v${d.versao || 1}</span>`, size: 'lg', ic: 'file', body, foot: `<button class="btn" id="vdl">${icon('download')} Download</button><button class="btn" data-x>Fechar</button>`, onClose: () => URL.revokeObjectURL(url) });
  $('#vdl', m.el).onclick = () => download(f.blob, d.nome);
}
async function downloadDoc(docId) { const d = S.documentos.find(x => x.id === docId); if (!d) return; const f = await getFile(d.fileId); if (f) download(f.blob, d.nome); }
function docsInline(host, ids, onRemove) {
  const docs = ids.map(id => S.documentos.find(d => d.id === id)).filter(Boolean);
  host.innerHTML = docs.length ? docs.map(d => `<div class="row" style="padding:4px 0;border-bottom:1px solid var(--line)">${icon(d.tipo && d.tipo.includes('pdf') ? 'file-text' : d.tipo && d.tipo.startsWith('image') ? 'image' : 'file')}<span style="flex:1">${esc(d.nome)} <span class="small muted">v${d.versao || 1} · ${fmtNum((d.tam || 0) / 1024, 0)} KB · ${fmtDT(d.criadoEm)}</span></span><button class="btn sm" data-dv="${d.id}">${icon('eye')}</button><button class="btn sm" data-dd="${d.id}">${icon('download')}</button>${onRemove ? `<button class="btn sm d" data-dr="${d.id}" title="Desvincular">${icon('unlink')}</button>` : ''}</div>`).join('') : '<div class="muted small">Nenhum anexo.</div>';
  refreshIcons(host);
  $$('[data-dv]', host).forEach(b => b.onclick = () => viewDoc(b.dataset.dv));
  $$('[data-dd]', host).forEach(b => b.onclick = () => downloadDoc(b.dataset.dd));
  $$('[data-dr]', host).forEach(b => b.onclick = () => onRemove(b.dataset.dr));
}
function anexosDlg(store, r, { categoria, aceita = '.pdf,.xml,image/*,.xlsx,.xls,.csv' } = {}) {
  const m = modal({ title: 'Anexos', ic: 'paperclip', body: `<div class="drop" id="adrop">${icon('upload-cloud')}<div>Arraste arquivos aqui ou clique para selecionar</div><div class="small">PDF, XML, imagens e Excel · seleção múltipla</div><input type="file" id="afile" multiple accept="${aceita}" hidden></div><div id="alist" style="margin-top:12px"></div>` });
  const draw = () => docsInline($('#alist', m.el), r.anexos || [], async id => { if (!await confirmDlg('Desvincular este anexo do registro? O arquivo permanece na Central de Documentos.')) return; r.anexos = (r.anexos || []).filter(x => x !== id); await save(store, r, { desc: 'Anexo desvinculado' }); draw(); });
  const up = async files => { for (const f of files) { const d = await addDocumento(f, { empresaId: recEmp(r), contratoId: r.contratoId || '', comp: r.comp || (r.ano && r.mes ? r.ano + '-' + pad(r.mes) : ''), categoria, origem: { store, id: r.id } }); (r.anexos = r.anexos || []).push(d.id); } await save(store, r, { desc: files.length + ' anexo(s) adicionado(s)' }); toast(files.length + ' arquivo(s) anexado(s).', 'ok'); draw(); };
  const dz = $('#adrop', m.el), fi = $('#afile', m.el);
  dz.onclick = () => fi.click(); fi.onchange = () => up([...fi.files]);
  dz.ondragover = e => { e.preventDefault(); dz.classList.add('hv'); }; dz.ondragleave = () => dz.classList.remove('hv');
  dz.ondrop = e => { e.preventDefault(); dz.classList.remove('hv'); up([...e.dataTransfer.files]); };
  draw();
}
/* ---------- Prestação de contas: criação e vínculo com módulos ---------- */
function itemsFromTemplate(c) {
  return (c.checklist && c.checklist.length ? c.checklist : novoTemplate()).map(t => Object.assign({}, t, { status: t.obrig === 'dispensado' ? 'na' : '', just: t.obrig === 'dispensado' ? 'Dispensado pela regra do contrato' + (t.obsModelo ? ': ' + t.obsModelo : '') : '', resp: c.respInterno || '', dataConclusao: '', dataEnvio: '', anexos: [], obs: '', hist: [] }));
}
async function getPrest(contratoId, comp, create = true) {
  const id = contratoId + '|' + comp;
  let p = S.prestacoes.find(x => x.id === id);
  if (!p && create) { const c = ct(contratoId); if (!c) return null; p = { id, contratoId, comp, empresaId: c.empresaId || '', resp: c.respInterno || '', itens: itemsFromTemplate(c), envioStatus: 'Não enviado' }; p.dataLimite = CALC.prazoPrest(c, comp); await save('prestacoes', p, { desc: 'Checklist gerado ' + c.nome + ' ' + fmtComp(comp) }); }
  return p;
}
const refItemComp = (p, it) => it.refComp === 'anterior' ? compAdd(p.comp, -1) : p.comp;
async function setItem(p, it, status, motivo, anexos) {
  if (it.status === status && !(anexos && anexos.length)) return false;
  if (it.status === 'na' && status !== 'na') return false;
  const de = it.status;
  it.status = status; if (status === 'ok' && !it.dataConclusao) it.dataConclusao = today();
  if (anexos && anexos.length) it.anexos = [...new Set((it.anexos || []).concat(anexos))];
  (it.hist = it.hist || []).push({ ts: Date.now(), de, para: status, motivo });
  return true;
}
async function refletirChecklist(tipo, r) {
  const MAP = { 'Cesta básica': ['2.1', '2.2', '2.3'], VA: ['2.4', '2.5', '2.6'], Ticket: ['2.4', '2.5', '2.6'], VT: ['2.7', '2.8', '2.9'], VEM: ['2.7', '2.8', '2.9'] };
  let regras = [], contratos = [], comp = r.comp, motivo = '';
  if (tipo === 'beneficio') { const c = MAP[r.tipo]; regras = [[c[0], !!r.dataPedido], [c[1], !!r.boleto], [c[2], !!r.dataPagamento]]; contratos = [r.contratoId]; motivo = 'Benefício ' + r.tipo; }
  if (tipo === 'folha') { regras = [['1.1', ['Concluído', 'Enviado'].includes(r.status)], ['1.2', r.holerites === 'Concluído'], ['1.3', !!r.dataPagamento]]; contratos = [r.contratoId]; motivo = 'Folha de pagamento'; }
  if (tipo === 'fgts') { if (!r.ano) return toast('Informe o ano do lançamento de FGTS para vinculá-lo a uma competência.', 'warn'); comp = r.ano + '-' + pad(r.mes); regras = [['3.1', !!r.relatorio], ['3.2', !!r.guia], ['3.3', !!r.comprovante || !!r.dataPagamento]]; contratos = [r.contratoId]; motivo = 'Controle de FGTS'; }
  if (tipo === 'dctf') { regras = [['6.1', r.declaracao === 'Concluído'], ['6.2', r.recibo === 'Concluído'], ['6.3', r.resumoCreditos === 'Concluído'], ['6.4', r.resumoDebitos === 'Concluído']]; contratos = S.contratos.filter(c => c.empresaId === r.empresaId && !c.arquivado).map(c => c.id); motivo = 'DCTFWeb ' + empNome(r.empresaId); if (!contratos.length) return toast('Nenhum contrato atribuído à empresa ' + empNome(r.empresaId) + '.', 'warn'); }
  if (tipo === 'rescisao') { regras = [['8.1', r.trct], ['8.2', r.compPag], ['8.3', r.aviso], ['8.4', r.carta], ['8.5', r.guiaFgts], ['8.6', r.relFgts], ['8.7', r.compFgts]].map(([k, v]) => [k, v === 'Concluído']); contratos = [r.contratoId]; motivo = 'Rescisão ' + r.colaborador; }
  if (tipo === 'certidao') {
    const code = { 'FGTS (CRF)': '5.1', 'Federal (CND)': '5.2', 'Trabalhista (CNDT)': '5.3', 'Municipal': '5.4' }[r.tipo];
    if (!code) return toast('Este tipo de certidão não corresponde a um item padrão do checklist.', 'warn');
    const cts = r.contratos && r.contratos.length ? r.contratos : S.contratos.filter(c => c.empresaId === r.empresaId).map(c => c.id);
    let n = 0;
    for (const p of S.prestacoes.filter(p => cts.includes(p.contratoId) && p.envioStatus !== 'Enviado' && !compFechada(p.comp))) {
      const lim = CALC.prest(p).limite; if (!lim || lim > r.validade || (r.emissao && r.emissao > lim)) continue;
      const it = p.itens.find(i => i.code === code); if (it && it.status !== 'ok' && it.status !== 'na') { await setItem(p, it, 'ok', 'Certidão ' + r.tipo + ' válida até ' + fmtDate(r.validade), r.anexos); await save('prestacoes', p, { desc: 'Certidão aplicada ' + ctNome(p.contratoId) }); n++; }
    }
    return toast(n ? `Certidão aplicada a ${n} checklist(s) não enviado(s) com prazo dentro da validade.` : 'Nenhum checklist elegível (gere as competências e verifique os prazos).', n ? 'ok' : 'warn', 5000);
  }
  if (!comp) return toast('Competência não informada.', 'warn');
  let n = 0, criados = 0;
  for (const cid of contratos) {
    const cands = S.prestacoes.filter(p => p.contratoId === cid && (p.comp === comp || p.comp === compAdd(comp, 1)));
    if (!cands.length) { const p = await getPrest(cid, comp); if (p) { cands.push(p); criados++; } }
    for (const p of cands) {
      if (compFechada(p.comp)) continue; let ch = false;
      for (const [code, ok] of regras) { const it = p.itens.find(i => i.code === code); if (!it || !ok || refItemComp(p, it) !== comp) continue; if (await setItem(p, it, 'ok', motivo, r.anexos)) ch = true; }
      if (ch) { await save('prestacoes', p, { desc: motivo + ' refletido no checklist ' + ctNome(p.contratoId) + ' ' + fmtComp(p.comp) }); n++; }
    }
  }
  toast(n ? `Checklist(s) atualizado(s): ${n}.${criados ? ' ' + criados + ' checklist(s) gerado(s).' : ''}` : 'Nenhum item a atualizar (verifique datas/documentos preenchidos e a competência de referência).', n ? 'ok' : 'warn', 5000);
}
/* ---------- Regras por contrato / checklist modelo ---------- */
function editRegras(c) {
  let items = (c.checklist && c.checklist.length ? c.checklist : novoTemplate()).map(x => Object.assign({}, x));
  const ec = Object.assign({}, c.emailsCat || {});
  const draw = () => `<div class="fg"><div class="f w3"><label>Prazo (dia)</label><input id="rg_dia" type="number" min="1" max="31" value="${esc(c.prazoDia || '')}"></div><div class="f w3"><label>Mês de entrega</label><select id="rg_mes">${optList([{ v: 1, l: 'Mês seguinte à competência' }, { v: 0, l: 'Mesmo mês' }], has(c.mesEntrega) ? c.mesEntrega : 1)}</select></div><div class="f w3"><label>Forma de envio</label><select id="rg_env"><option value="">—</option>${optList(['E-mail', 'Portal', 'Impresso', 'E-mail + impresso', 'Portal + impresso'], c.envio)}</select></div><div class="f w3"><label>Portal</label><input id="rg_por" value="${esc(c.portal || '')}"></div>
    <div class="f w12"><label>E-mails gerais de envio</label><input id="rg_em" value="${esc(c.emailsEnvio || '')}"></div>
    <div class="sec">E-mails específicos por categoria documental</div>${Object.entries(CATS).map(([k, l]) => `<div class="f w6"><label>${k}. ${esc(l)}</label><input data-ec="${k}" value="${esc(ec[k] || '')}" placeholder="Vazio = e-mails gerais"></div>`).join('')}
    <div class="sec">Checklist modelo do contrato</div></div>
    <div class="tw" style="margin-top:8px"><table class="t"><thead><tr><th>Item</th><th>Descrição</th><th>Obrigatoriedade</th><th>Competência do documento</th><th>Unificado</th><th>Impresso</th><th>Observação / regra</th><th></th></tr></thead><tbody>${items.map((it, i) => `<tr><td><input data-i="${i}" data-k="code" value="${esc(it.code)}" style="width:52px"></td><td><input data-i="${i}" data-k="desc" value="${esc(it.desc)}" style="width:100%;min-width:200px"></td><td><select data-i="${i}" data-k="obrig">${optList(Object.entries(OBRIG).map(([v, l]) => ({ v, l })), it.obrig)}</select></td><td><select data-i="${i}" data-k="refComp">${optList([{ v: 'atual', l: 'Competência atual' }, { v: 'anterior', l: 'Mês anterior' }], it.refComp)}</select></td><td><input type="checkbox" data-i="${i}" data-k="unificado" ${it.unificado ? 'checked' : ''}></td><td><input type="checkbox" data-i="${i}" data-k="impresso" ${it.impresso ? 'checked' : ''}></td><td><input data-i="${i}" data-k="obsModelo" value="${esc(it.obsModelo || '')}" style="width:100%;min-width:180px"></td><td><button class="btn sm d" data-del="${i}">${icon('trash-2')}</button></td></tr>`).join('')}</tbody></table></div>
    <div class="row" style="margin-top:8px"><button class="btn sm" id="rg_add">${icon('plus')} Adicionar documento</button><button class="btn sm" id="rg_std">Restaurar modelo padrão</button><label class="row small" style="margin-left:auto"><input type="checkbox" id="rg_apl" checked> Aplicar as regras aos checklists ainda não enviados (status preservados)</label></div>`;
  const m = modal({ title: 'Regras e checklist — ' + esc(c.nome), size: 'lg', ic: 'settings-2', body: draw(), foot: `${c.portal ? `<a class="btn" href="${esc(c.portal)}" target="_blank" rel="noopener">${icon('external-link')} Portal</a>` : ''}<button class="btn" data-x>Cancelar</button><button class="btn p" id="rg_sv">${icon('save')} Salvar regras</button>` });
  const collect = () => { $$('[data-i]', m.el).forEach(el => { const it = items[+el.dataset.i]; it[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value; }); $$('[data-ec]', m.el).forEach(el => ec[el.dataset.ec] = el.value.trim()); };
  const redraw = () => { const g = { dia: $('#rg_dia', m.el).value, mes: $('#rg_mes', m.el).value, env: $('#rg_env', m.el).value, por: $('#rg_por', m.el).value, em: $('#rg_em', m.el).value }; collect(); m.body.innerHTML = draw(); $('#rg_dia', m.el).value = g.dia; $('#rg_mes', m.el).value = g.mes; $('#rg_env', m.el).value = g.env; $('#rg_por', m.el).value = g.por; $('#rg_em', m.el).value = g.em; refreshIcons(m.el); bind(); };
  const bind = () => {
    $$('[data-del]', m.el).forEach(b => b.onclick = () => { collect(); items.splice(+b.dataset.del, 1); redraw(); });
    $('#rg_add', m.el).onclick = async () => { collect(); const cat = await promptDlg('Categoria (1 a 8): ' + Object.entries(CATS).map(([k, l]) => k + '=' + l).join(', '), { multiline: false, def: '1' }); if (!cat || !CATS[+cat]) return; const n = items.filter(i => i.cat === +cat).length + 1; items.push({ code: cat + '.' + n, cat: +cat, desc: 'Novo documento', obrig: 'obrigatorio', refComp: 'atual', unificado: false, impresso: false, obsModelo: '' }); items.sort((a, b) => a.cat - b.cat || parseFloat(a.code.split('.')[1]) - parseFloat(b.code.split('.')[1])); redraw(); };
    $('#rg_std', m.el).onclick = async () => { if (await confirmDlg('Substituir o modelo deste contrato pelo checklist padrão de 8 categorias?')) { items = novoTemplate(); redraw(); } };
  };
  bind();
  $('#rg_sv', m.el).onclick = async () => {
    collect();
    const codes = items.map(i => i.code); if (new Set(codes).size !== codes.length) return toast('Há códigos de item duplicados.', 'err');
    if (items.some(i => !/^\d+\.\d+$/.test(i.code))) return toast('Códigos devem seguir o formato categoria.item (ex.: 2.10).', 'err');
    items.forEach(i => i.cat = +i.code.split('.')[0]);
    Object.assign(c, { prazoDia: $('#rg_dia', m.el).value ? +$('#rg_dia', m.el).value : null, mesEntrega: +$('#rg_mes', m.el).value, envio: $('#rg_env', m.el).value, portal: $('#rg_por', m.el).value.trim(), emailsEnvio: $('#rg_em', m.el).value.trim(), emailsCat: ec, checklist: items });
    await save('contratos', c, { desc: 'Regras de prestação atualizadas: ' + c.nome });
    if ($('#rg_apl', m.el).checked) {
      let n = 0;
      for (const p of S.prestacoes.filter(p => p.contratoId === c.id && p.envioStatus !== 'Enviado' && !compFechada(p.comp))) {
        p.itens = items.map(t => { const old = p.itens.find(i => i.code === t.code); const base = old ? Object.assign({}, old) : itemsFromTemplate({ checklist: [t], respInterno: c.respInterno })[0]; Object.assign(base, { desc: t.desc, cat: t.cat, obrig: t.obrig, refComp: t.refComp, unificado: t.unificado, impresso: t.impresso, obsModelo: t.obsModelo }); if (t.obrig === 'dispensado' && !base.status) { base.status = 'na'; base.just = 'Dispensado pela regra do contrato'; } return base; });
        p.dataLimite = CALC.prazoPrest(c, p.comp); await save('prestacoes', p, { silent: true }); n++;
      }
      if (n) toast(n + ' checklist(s) em aberto atualizados com as novas regras.', 'ok');
    }
    m.close(); toast('Regras salvas.', 'ok'); render();
  };
}

/* ---------- FGTS a partir de Contas a Pagar (categorias FGTS e FGTS Rescisório) ---------- */
const ehFGTS = p => /^FGTS/i.test(p.categoria || '') && !/EMPR[EÉ]STIMO/i.test(p.descricao || '') && p.status !== 'Cancelado';
/* Contratos do mesmo posto divididos por empresa (confirmado pelo usuário): no FGTS vale a empresa do lançamento */
const PARES_EMPRESA = [['CT-025', 'CT-026']];
function contratoFGTSPorEmpresa(cid, empresaId, categoria) {
  if (!cid || !empresaId || !/^FGTS/i.test(categoria || '')) return cid;
  const c = ct(cid); if (!c || !c.codigo || c.empresaId === empresaId) return cid;
  const par = PARES_EMPRESA.find(pp => pp.includes(c.codigo)); if (!par) return cid;
  const outro = S.contratos.find(x => !x.arquivado && par.includes(x.codigo) && x.codigo !== c.codigo && x.empresaId === empresaId);
  return outro ? outro.id : cid;
}
async function corrigirFGTSPorEmpresa() {
  const mov = S.pagar.filter(p => { const n = contratoFGTSPorEmpresa(p.contratoId, p.empresaId, p.categoria); if (n !== p.contratoId) { p.obs = [p.obs, 'Contrato ajustado pela empresa do lançamento (era ' + ((ct(p.contratoId) || {}).codigo || '') + ')'].filter(Boolean).join(' · '); p.contratoId = n; return true; } return false; });
  if (mov.length) { await saveMany('pagar', mov, `FGTS do Trade Center ajustado pela empresa do lançamento: ${mov.length} lançamento(s)`); await sincronizarFGTS(); }
  return mov.length;
}
async function sincronizarFGTS() {
  const grupos = {}; let semVinculo = 0;
  S.pagar.filter(ehFGTS).forEach(p => { if (!p.contratoId || !/^\d{4}-\d{2}$/.test(p.comp || '')) { semVinculo++; return; } const k = p.contratoId + '|' + p.comp; (grupos[k] = grupos[k] || []).push(p); });
  const upd = [];
  for (const [k, ps] of Object.entries(grupos)) {
    const [cid, comp] = k.split('|'); const ano = +comp.slice(0, 4), mes = +comp.slice(5);
    const cs = ps.map(p => Object.assign({ p }, CALC.pag(p)));
    const mensal = round2(sum(cs.filter(x => !/RESCIS/i.test(x.p.categoria)), 'valor')), resc = round2(sum(cs.filter(x => /RESCIS/i.test(x.p.categoria)), 'valor'));
    const pagos = cs.every(x => x.st === 'Pago'), atras = cs.some(x => x.st === 'Vencido');
    const datas = cs.map(x => x.ultimo).filter(Boolean).sort(); const venc = ps.map(p => p.vencimento).filter(Boolean).sort()[0] || '';
    const novo = { valor: mensal || null, valorRescisorio: resc || null, vencimento: venc, dataPagamento: pagos ? datas[datas.length - 1] || '' : '', status: pagos ? 'Concluído' : atras ? 'Atrasado' : 'Pendente', pagarIds: ps.map(p => p.id).sort(), fonte: 'Contas a Pagar' };
    let f = S.fgts.find(x => x.contratoId === cid && +x.ano === ano && +x.mes === mes);
    const antes = f ? JSON.stringify([f.valor, f.valorRescisorio, f.vencimento, f.dataPagamento, f.status, (f.pagarIds || []).join()]) : '';
    if (!f) f = { id: 'fg-' + cid + '-' + comp, contratoId: cid, empresaId: (ct(cid) || {}).empresaId || ps[0].empresaId || '', ano, mes, comp, relatorio: false, guia: false, comprovante: false, obs: '' };
    if (antes !== JSON.stringify([novo.valor, novo.valorRescisorio, novo.vencimento, novo.dataPagamento, novo.status, novo.pagarIds.join()])) { Object.assign(f, novo, { comp }); upd.push(f); }
  }
  // competências que vieram de Contas a Pagar e não têm mais lançamento
  const orf = S.fgts.filter(f => f.fonte === 'Contas a Pagar' && !grupos[f.contratoId + '|' + f.comp]);
  for (const f of orf) {
    if (!f.relatorio && !f.guia && !f.comprovante && !f.obs) { await removeRec('fgts', f.id, 'FGTS sem lançamento em Contas a Pagar: ' + ctNome(f.contratoId) + ' ' + fmtComp(f.comp)); continue; }
    Object.assign(f, { valor: null, valorRescisorio: null, vencimento: '', dataPagamento: '', status: 'Pendente', pagarIds: [], fonte: '' }); upd.push(f);
  }
  if (upd.length) await saveMany('fgts', upd, `FGTS atualizado a partir de Contas a Pagar: ${upd.length} competência(s)`);
  return { atualizados: upd.length, competencias: Object.keys(grupos).length, semVinculo };
}
