/* ===================== MÓDULOS DE CADASTRO (CRUD genérico) ===================== */
const FORMAS = ['Boleto', 'PIX', 'Transferência', 'Depósito', 'Débito automático', 'Dinheiro', 'Cartão', 'Outro'];
const CAT_PAGAR = ['Salários', 'Vale-alimentação', 'Vale-transporte', 'Cesta básica', 'FGTS', 'INSS', 'Rescisões trabalhistas', 'Tributos', 'Uniformes', 'EPIs', 'Materiais de limpeza', 'Equipamentos', 'Combustível', 'Manutenção', 'Fornecedores', 'Serviços terceirizados', 'Despesas administrativas', 'Outras despesas'];
const catsPagar = () => [...new Set(CAT_PAGAR.concat((cfg().tiposDespesa || []).map(t => t.nome)).concat(S.pagar.map(p => p.categoria).filter(Boolean)))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
const TIPOS_BENEF = ['VA', 'Cesta básica', 'VT', 'Ticket', 'VEM'];
const TIPOS_CERT = ['FGTS (CRF)', 'Federal (CND)', 'Trabalhista (CNDT)', 'Municipal', 'Estadual', 'Outra'];
const DOC_ST = ['Pendente', 'Concluído', 'Não aplicável'];
const fEmp = { k: 'empresaId', l: 'Empresa', t: 'empresa', w: 'w4', def: empDef };
const fCt = (req = true) => ({ k: 'contratoId', l: 'Contrato / posto', t: 'contrato', w: 'w4', req });
const fComp = { k: 'comp', l: 'Competência', t: 'month', w: 'w3', req: true, def: () => (UI.comp && /^\d{4}-\d{2}$/.test(UI.comp) ? UI.comp : curComp()) };
const ctCol = { k: 'contratoId', l: 'Cliente / posto', f: r => esc(ctNome(r.contratoId) || '—'), v: r => ctNome(r.contratoId), x: r => ctNome(r.contratoId) };
const empCol = { k: 'empresaId', l: 'Empresa', f: r => { const e = recEmp(r); return e ? `<span class="tag" style="background:${empColor(e)}22;color:${empColor(e)}">${esc(empNome(e))}</span>` : '<span class="tag warn">Não atribuída</span>'; }, v: r => empNome(recEmp(r)), x: r => empNome(recEmp(r)) || 'Não atribuída' };
const compCol = { k: 'comp', l: 'Competência', f: r => fmtComp(r.comp), v: r => r.comp, x: r => fmtComp(r.comp) };
const mCol = (k, l, g) => ({ k, l, num: true, money: true, f: r => fmtBRL(g ? g(r) : r[k]), v: r => num(g ? g(r) : r[k]), x: r => round2(num(g ? g(r) : r[k])) });
const dCol = (k, l) => ({ k, l, f: r => fmtDate(r[k]), v: r => r[k] || '', x: r => fmtDate(r[k]) });
const stCol = (k = 'status', l = 'Status', g) => ({ k, l, f: r => tag(g ? g(r) : r[k]), v: r => g ? g(r) : r[k], x: r => g ? g(r) : r[k] });
const sumFoot = (g) => rows => fmtBRL(sum(rows, g));

const MODS = {
  contratos: {
    titulo: 'Clientes e Contratos', store: 'contratos', icon: 'file-signature', noComp: true, novo: 'Novo contrato',
    fields: [
      { t: 'sec', l: 'Identificação' },
      { k: 'codigo', l: 'Código do contrato', w: 'w3' }, { k: 'nome', l: 'Nome do cliente / posto', req: true, w: 'w5' }, { k: 'empresaId', l: 'Empresa responsável', t: 'empresa', blank: '— Não atribuída (pendente) —', w: 'w4' },
      { k: 'cnpj', l: 'CNPJ', t: 'cnpj', w: 'w3' }, { k: 'endereco', l: 'Endereço', w: 'w6' }, { k: 'status', l: 'Status do contrato', t: 'select', opts: ['Ativo', 'Em implantação', 'Suspenso', 'Encerrado'], def: 'Ativo', w: 'w3' },
      { t: 'sec', l: 'Responsáveis e contatos' },
      { k: 'sindico', l: 'Síndico / responsável pelo contrato', w: 'w4' }, { k: 'administradora', l: 'Administradora', w: 'w4' }, { k: 'telefone', l: 'Telefone', t: 'tel', w: 'w4' },
      { k: 'email', l: 'E-mail principal', t: 'email', w: 'w6' }, { k: 'respInterno', l: 'Responsável interno', t: 'resp', w: 'w3' }, { k: 'centroCusto', l: 'Centro de custo', w: 'w3' },
      { t: 'sec', l: 'Vigência, valores e faturamento' },
      { k: 'dataInicio', l: 'Data de início', t: 'date', w: 'w3' }, { k: 'dataFim', l: 'Data de encerramento', t: 'date', w: 'w3' }, { k: 'dataBase', l: 'Data-base de reajuste', t: 'date', w: 'w3' }, { k: 'valorMensal', l: 'Valor mensal do contrato', t: 'money', min: 0, w: 'w3' },
      { k: 'qtdColab', l: 'Quantidade de colaboradores', t: 'number', min: 0, w: 'w3' }, { k: 'diaFaturamento', l: 'Dia de faturamento', t: 'number', min: 1, w: 'w3', valid: v => v !== null && (v < 1 || v > 31) ? 'Dia de faturamento entre 1 e 31.' : '' }, { k: 'diaVencimento', l: 'Dia de vencimento da fatura', t: 'number', min: 1, w: 'w3', valid: v => v !== null && (v < 1 || v > 31) ? 'Dia de vencimento entre 1 e 31.' : '' },
      { k: 'servicos', l: 'Serviços contratados', t: 'textarea', w: 'w12' }, { k: 'clienteRazao', l: 'Razão social do cliente (tomador)', w: 'w12' },
      { t: 'sec', l: 'Retenções sobre a nota fiscal (alíquotas do contrato; vazio = não retém)' }, { k: 'aqISS', l: 'ISS %', t: 'number', min: 0, w: 'w3' }, { k: 'aqINSS', l: 'INSS %', t: 'number', min: 0, w: 'w3' }, { k: 'aqIRRF', l: 'IRRF %', t: 'number', min: 0, w: 'w3' }, { k: 'aqCSRF', l: 'CSRF %', t: 'number', min: 0, w: 'w3' },
      { t: 'sec', l: 'Prestação de contas' },
      { k: 'prazoDia', l: 'Prazo (dia do mês)', t: 'number', min: 1, w: 'w3', hint: 'Ex.: 10 = até o dia 10' }, { k: 'mesEntrega', l: 'Mês de entrega', t: 'select', opts: [{ v: 1, l: 'Mês seguinte à competência' }, { v: 0, l: 'Mesmo mês da competência' }], def: 1, blank: false, w: 'w3' },
      { k: 'envio', l: 'Forma de envio dos documentos', t: 'select', opts: ['E-mail', 'Portal', 'Impresso', 'E-mail + impresso', 'Portal + impresso'], w: 'w3' }, { k: 'portal', l: 'Portal de envio (URL)', t: 'url', w: 'w3' },
      { k: 'emailsEnvio', l: 'E-mails para envio', t: 'email', w: 'w12', hint: 'Separe por ponto e vírgula. E-mails específicos por categoria podem ser configurados em “Regras e checklist”.' },
      { k: 'unificado', l: 'Arquivo unificado', t: 'checkbox', cl: 'Exige envio em arquivo unificado', w: 'w4' }, { k: 'impresso', l: 'Entrega impressa', t: 'checkbox', cl: 'Exige via impressa', w: 'w4' },
      { k: 'regrasObs', l: 'Regras e instruções específicas', t: 'textarea', w: 'w12' },
      { k: 'obs', l: 'Observações', t: 'textarea', w: 'w12' }
    ],
    cols: [
      { k: 'codigo', l: 'Código', f: r => esc(r.codigo || '—') },
      { k: 'nome', l: 'Cliente / posto', f: r => `<b>${esc(r.nome)}</b>${r.origem ? `<div class="small muted">${icon('file-input')} ${esc(r.origem.abas ? r.origem.abas.join(', ') : '')}</div>` : ''}` },
      empCol,
      { k: 'administradora', l: 'Administradora', f: r => esc(r.administradora || '—') },
      mCol('valorMensal', 'Valor mensal'),
      { k: 'qtdColab', l: 'Colab.', num: true, f: r => has(r.qtdColab) ? r.qtdColab : '—' },
      { k: 'prazoDia', l: 'Prazo PC', f: r => r.prazoDia ? 'Dia ' + r.prazoDia : '—', v: r => num(r.prazoDia) },
      { k: 'envio', l: 'Envio', f: r => esc(r.envio || '—') },
      { k: 'pend', l: 'Cadastro', f: r => { const n = camposPendentes(r).length; return n ? `<span class="tag warn" title="${esc(camposPendentes(r).join(', '))}">${n} campo(s) pendente(s)</span>` : '<span class="tag ok">Completo</span>'; }, v: r => camposPendentes(r).length, x: r => camposPendentes(r).join(', ') },
      stCol('status', 'Status', r => r.arquivado ? 'Arquivado' : (r.status || 'Ativo'))
    ],
    filtros: [{ k: 'status', l: 'Status', opts: ['Ativo', 'Em implantação', 'Suspenso', 'Encerrado', 'Arquivado'], get: r => r.arquivado ? 'Arquivado' : (r.status || 'Ativo') }, { k: 'emp', l: 'Empresa', opts: () => ['Não atribuída'], get: r => r.empresaId ? '' : 'Não atribuída' }],
    actions: r => `<button class="btn sm" data-act="ck" title="Checklist da competência">${icon('list-checks')}</button><button class="btn sm" data-act="regras" title="Regras e checklist modelo">${icon('settings-2')}</button>${r.portal ? `<button class="btn sm" data-act="portal" title="Abrir portal">${icon('external-link')}</button>` : ''}<button class="btn sm" data-act="arq" title="${r.arquivado ? 'Desarquivar' : 'Arquivar'}">${icon(r.arquivado ? 'archive-restore' : 'archive')}</button>`,
    onAct: async (a, r) => {
      if (a === 'ck') go(`prestacao?ct=${r.id}&comp=${UI.comp && UI.comp !== '*' ? UI.comp : curComp()}`);
      if (a === 'regras') editRegras(r);
      if (a === 'portal') window.open(r.portal, '_blank', 'noopener');
      if (a === 'arq') { if (await confirmDlg(r.arquivado ? 'Desarquivar este contrato?' : 'Arquivar este contrato? Ele deixará de gerar checklists em novas competências.')) { r.arquivado = !r.arquivado; await save('contratos', r, { desc: (r.arquivado ? 'Arquivado: ' : 'Desarquivado: ') + r.nome }); render(); } }
    },
    beforeSave: (o, r) => { if (!r.id) o.checklist = novoTemplate(); o.aliquotas = { iss: has(o.aqISS) ? o.aqISS / 100 : null, inss: has(o.aqINSS) ? o.aqINSS / 100 : null, irrf: has(o.aqIRRF) ? o.aqIRRF / 100 : null, csrf: has(o.aqCSRF) ? o.aqCSRF / 100 : null }; ['aqISS', 'aqINSS', 'aqIRRF', 'aqCSRF'].forEach(k => delete o[k]); },
    kpis: rows => [['Contratos ativos', rows.filter(r => !r.arquivado && (r.status || 'Ativo') === 'Ativo').length, 'file-check-2', 'var(--verde)'], ['Sem empresa atribuída', rows.filter(r => !r.empresaId).length, 'help-circle', 'var(--warn)'], ['Valor mensal (cadastrado)', fmtBRL(sum(rows.filter(r => !r.arquivado), 'valorMensal')), 'banknote', 'var(--navy)'], ['Com cadastro incompleto', rows.filter(r => camposPendentes(r).length).length, 'alert-circle', 'var(--err)']],
    batch: [{ l: 'Atribuir empresa…', fn: async ids => { const m = modal({ title: 'Atribuir empresa', size: 'sm', body: `<select id="be" style="width:100%">${optList(empOpts())}</select>`, foot: `<button class="btn" data-x>Cancelar</button><button class="btn p" id="beok">Aplicar</button>` }); $('#beok', m.el).onclick = async () => { const v = $('#be', m.el).value; for (const id of ids) { const c = ct(id); c.empresaId = v; await save('contratos', c, { desc: 'Empresa atribuída: ' + c.nome + ' → ' + (empNome(v) || 'nenhuma') }); } m.close(); render(); }; } }]
  },
  receber: {
    titulo: 'Contas a Receber', store: 'receber', icon: 'hand-coins', novo: 'Novo título',
    fields: [fEmp, fCt(), fComp, { k: 'nf', l: 'Nº nota fiscal', w: 'w3' }, { k: 'boleto', l: 'Nº boleto', w: 'w3' }, { k: 'formaPagamento', l: 'Forma de pagamento', t: 'select', opts: FORMAS, w: 'w3' },
      { k: 'valorBruto', l: 'Valor bruto', t: 'money', req: true, min: 0, w: 'w3' }, { k: 'retencoes', l: 'Retenções', t: 'money', min: 0, w: 'w3' }, { k: 'descontos', l: 'Descontos', t: 'money', min: 0, w: 'w2' }, { k: 'juros', l: 'Juros', t: 'money', min: 0, w: 'w2' }, { k: 'multas', l: 'Multas', t: 'money', min: 0, w: 'w2' },
      { k: 'emissao', l: 'Data de emissão', t: 'date', w: 'w3' }, { k: 'vencimento', l: 'Data de vencimento', t: 'date', req: true, w: 'w3' }, { k: 'status', l: 'Situação manual', t: 'select', opts: ['Cancelado'], w: 'w3', hint: 'Vazio = calculada automaticamente' }, { k: 'renegociado', l: 'Renegociado', t: 'checkbox', cl: 'Título renegociado', w: 'w3' },
      { k: 'obs', l: 'Observações', t: 'textarea', w: 'w12' }],
    cols: [empCol, ctCol, compCol, { k: 'nf', l: 'NF' }, mCol('valorBruto', 'Bruto'), mCol('liq', 'Líquido', r => CALC.rec(r).liquido), mCol('rec', 'Recebido', r => CALC.rec(r).recebido), mCol('saldo', 'Saldo', r => CALC.rec(r).saldo), dCol('vencimento', 'Vencimento'), dCol('ultimo', 'Recebimento'), stCol('st', 'Status', r => CALC.rec(r).st)],
    foot: { valorBruto: sumFoot('valorBruto'), liq: sumFoot(r => CALC.rec(r).liquido), rec: sumFoot(r => CALC.rec(r).recebido), saldo: sumFoot(r => CALC.rec(r).saldo) },
    filtros: [{ k: 'st', l: 'Status', opts: ['Em aberto', 'Parcial', 'Em atraso', 'Recebido', 'Renegociado', 'Cancelado'], get: r => CALC.rec(r).st }],
    actions: r => `<button class="btn sm" data-act="baixa" title="Registrar recebimento">${icon('badge-dollar-sign')}</button><button class="btn sm" data-act="cob" title="Mensagem de cobrança">${icon('message-square-text')}</button><button class="btn sm" data-act="hist" title="Histórico, renegociação e comprovantes">${icon('history')}</button>`,
    onAct: (a, r) => { if (a === 'baixa') baixaDlg('receber', r); if (a === 'cob') cobrancaDlg(r); if (a === 'hist') histFinDlg('receber', r); },
    beforeSave: (o) => { if (!o.empresaId && o.contratoId) o.empresaId = (ct(o.contratoId) || {}).empresaId || ''; },
    kpis: rows => { const c = rows.map(r => CALC.rec(r)); const liq = sum(c, 'liquido'), atr = c.filter(x => x.st === 'Em atraso'); return [['Receita prevista (líquida)', fmtBRL(liq), 'trending-up', 'var(--navy)'], ['Recebido', fmtBRL(sum(c, 'recebido')), 'check-circle', 'var(--ok)'], ['Saldo a receber', fmtBRL(sum(c, 'saldo')), 'clock', 'var(--info)'], ['Em atraso', fmtBRL(sum(atr, 'saldo')) + ` (${atr.length})`, 'alert-triangle', 'var(--err)'], ['Inadimplência', fmtPct(liq ? sum(atr, 'saldo') / liq * 100 : null), 'percent', 'var(--warn)']]; }
  },
  pagar: {
    titulo: 'Contas a Pagar', store: 'pagar', icon: 'receipt', novo: 'Nova despesa',
    fields: [fEmp, { k: 'fornecedor', l: 'Fornecedor', req: true, w: 'w4', t: 'forn' }, { k: 'categoria', l: 'Categoria', t: 'select', opts: () => catsPagar(), req: true, w: 'w4' },
      fCt(false), { k: 'centroCusto', l: 'Centro de custo', w: 'w3' }, fComp, { k: 'numDoc', l: 'Nº do documento', w: 'w2' },
      { k: 'descricao', l: 'Descrição', w: 'w8' }, { k: 'formaPagamento', l: 'Forma de pagamento', t: 'select', opts: FORMAS, w: 'w4' },
      { k: 'valor', l: 'Valor', t: 'money', req: true, min: 0, w: 'w3' }, { k: 'juros', l: 'Juros/multa', t: 'money', min: 0, w: 'w3' }, { k: 'descontos', l: 'Descontos', t: 'money', min: 0, w: 'w3' }, { k: 'vencimento', l: 'Data de vencimento', t: 'date', req: true, w: 'w3' },
      { k: 'status', l: 'Situação manual', t: 'select', opts: ['Cancelado'], w: 'w3', hint: 'Vazio = automática' }, { k: 'recorrente', l: 'Recorrente', t: 'checkbox', cl: 'Despesa recorrente', w: 'w3' },
      { k: 'parcelas', l: 'Parcelar em (somente inclusão)', t: 'number', min: 1, def: 1, w: 'w3', novoOnly: true, hint: 'Divide o valor em N parcelas mensais' }, { k: 'repetir', l: 'Repetir por N meses (recorrência)', t: 'number', min: 1, def: 1, w: 'w3', novoOnly: true },
      { k: 'obs', l: 'Observações', t: 'textarea', w: 'w12' }],
    cols: [empCol, { k: 'fornecedor', l: 'Fornecedor' }, { k: 'categoria', l: 'Categoria' }, { k: 'contratoId', l: 'Contrato / rateio', f: r => r.rateio && r.rateio.length ? `<span class="tag nv">Rateio (${r.rateio.length})</span>` : esc(ctNome(r.contratoId) || '—'), v: r => ctNome(r.contratoId), x: r => r.rateio && r.rateio.length ? r.rateio.map(x => ctNome(x.contratoId) + ' ' + x.pct + '%').join('; ') : ctNome(r.contratoId) }, compCol, { k: 'descricao', l: 'Descrição', f: r => esc(r.descricao || '') + (r.parcela ? ` <span class="tag">${esc(r.parcela)}</span>` : '') }, mCol('valor', 'Valor', r => CALC.pag(r).valor), mCol('pago', 'Pago', r => CALC.pag(r).pago), dCol('vencimento', 'Vencimento'), dCol('ultimo', 'Pagamento'), stCol('st', 'Status', r => CALC.pag(r).st)],
    foot: { valor: sumFoot(r => CALC.pag(r).valor), pago: sumFoot(r => CALC.pag(r).pago) },
    filtros: [{ k: 'st', l: 'Status', opts: ['A vencer', 'Parcial', 'Vencido', 'Pago', 'Cancelado'], get: r => CALC.pag(r).st }, { k: 'cat', l: 'Categoria', opts: () => catsPagar(), get: r => r.categoria }],
    actions: r => `<button class="btn sm" data-act="baixa" title="Registrar pagamento">${icon('badge-dollar-sign')}</button><button class="btn sm" data-act="rateio" title="Rateio entre contratos">${icon('split')}</button><button class="btn sm" data-act="hist" title="Histórico e comprovantes">${icon('history')}</button><button class="btn sm" data-act="dup" title="Duplicar para próxima competência">${icon('copy')}</button>`,
    onAct: async (a, r) => { if (a === 'baixa') baixaDlg('pagar', r); if (a === 'rateio') rateioDlg(r); if (a === 'hist') histFinDlg('pagar', r);
      if (a === 'dup') { const n = Object.assign({}, r, { id: null, pagamentos: [], comp: compAdd(r.comp, 1), vencimento: r.vencimento ? compAdd(r.vencimento.slice(0, 7), 1) + r.vencimento.slice(7) : '', status: '', criadoEm: null }); delete n.parcela; await save('pagar', n, { desc: 'Duplicada despesa ' + (r.fornecedor || '') }); toast('Despesa duplicada para ' + fmtComp(n.comp), 'ok'); render(); } },
    customSave: async (o, rec) => {
      if (!o.empresaId && o.contratoId) o.empresaId = (ct(o.contratoId) || {}).empresaId || '';
      const parc = Math.max(1, num(o.parcelas) || 1), rep = Math.max(1, num(o.repetir) || 1); delete o.parcelas; delete o.repetir;
      if (rec.id || (parc === 1 && rep === 1)) { await save('pagar', Object.assign(rec, o)); return; }
      const grupo = uid(), arr = [];
      if (parc > 1) { const v = round2(o.valor / parc); for (let i = 0; i < parc; i++) arr.push(Object.assign({}, o, { id: uid(), grupo, valor: i === parc - 1 ? round2(o.valor - v * (parc - 1)) : v, parcela: `${i + 1}/${parc}`, comp: compAdd(o.comp, i), vencimento: compAdd(o.vencimento.slice(0, 7), i) + o.vencimento.slice(7), pagamentos: [] })); }
      else for (let i = 0; i < rep; i++) arr.push(Object.assign({}, o, { id: uid(), grupo, recorrente: true, comp: compAdd(o.comp, i), vencimento: compAdd(o.vencimento.slice(0, 7), i) + o.vencimento.slice(7), pagamentos: [] }));
      await saveMany('pagar', arr, `${arr.length} lançamentos gerados (${parc > 1 ? 'parcelamento' : 'recorrência'}) · ${o.fornecedor}`); toast(arr.length + ' lançamentos gerados.', 'ok');
    },
    kpis: rows => { const c = rows.map(r => CALC.pag(r)); return [['Total do período', fmtBRL(sum(c, 'valor')), 'receipt', 'var(--navy)'], ['Pago', fmtBRL(sum(c, 'pago')), 'check-circle', 'var(--ok)'], ['A pagar', fmtBRL(sum(c, 'saldo')), 'clock', 'var(--info)'], ['Vencido', fmtBRL(sum(c.filter(x => x.st === 'Vencido'), 'saldo')), 'alert-triangle', 'var(--err)']]; }
  },
  notas: {
    titulo: 'Notas Fiscais', store: 'notas', icon: 'file-text', novo: 'Registrar nota fiscal',
    fields: [fEmp, fCt(), fComp, { k: 'numero', l: 'Número da NF', w: 'w2' }, { k: 'serie', l: 'Série', w: 'w2' }, { k: 'dataEmissao', l: 'Data de emissão', t: 'date', w: 'w3' }, { k: 'vencimento', l: 'Vencimento', t: 'date', w: 'w3' },
      { k: 'valorBruto', l: 'Valor bruto', t: 'money', req: true, min: 0, w: 'w4' }, { k: 'status', l: 'Situação', t: 'select', opts: ['Pendente', 'Emitida', 'Enviada', 'Cancelada', 'Substituída'], def: 'Pendente', req: true, w: 'w4' }, { k: 'substituidaPor', l: 'Substituída por (nº)', w: 'w4' },
      { t: 'sec', l: 'Retenções tributárias' }, { k: 'iss', l: 'ISS', t: 'money', w: 'w2' }, { k: 'inss', l: 'INSS', t: 'money', w: 'w2' }, { k: 'irrf', l: 'IRRF', t: 'money', w: 'w2' }, { k: 'csrf', l: 'CSRF (PIS/COFINS/CSLL)', t: 'money', w: 'w2' }, { k: 'pis', l: 'PIS', t: 'money', w: 'w2' }, { k: 'cofins', l: 'COFINS', t: 'money', w: 'w2' }, { k: 'csll', l: 'CSLL', t: 'money', w: 'w2' },
      { t: 'sec', l: 'Boleto e envio' }, { k: 'boletoNum', l: 'Nº do boleto', w: 'w3' }, { k: 'boletoStatus', l: 'Boleto', t: 'select', opts: ['Não aplicável', 'Pendente', 'Emitido', 'Enviado'], w: 'w3' }, { k: 'dataEnvio', l: 'Data de envio', t: 'date', w: 'w3' }, { k: 'meioEnvio', l: 'Meio de envio', t: 'select', opts: ['E-mail', 'Portal', 'WhatsApp', 'Impresso'], w: 'w3' },
      { k: 'obs', l: 'Observações', t: 'textarea', w: 'w12' }],
    cols: [empCol, ctCol, compCol, { k: 'numero', l: 'NF', f: r => esc(r.numero || '—') + (r.anexos && r.anexos.length ? ' ' + icon('paperclip') : '') }, dCol('dataEmissao', 'Emissão'), mCol('valorBruto', 'Bruto'), mCol('ret', 'Retenções', r => CALC.nf(r).ret), mCol('liq', 'Líquido', r => CALC.nf(r).liquido), dCol('vencimento', 'Venc.'), stCol('boletoStatus', 'Boleto'), dCol('dataEnvio', 'Enviada em'), stCol()],
    foot: { valorBruto: sumFoot('valorBruto'), ret: sumFoot(r => CALC.nf(r).ret), liq: sumFoot(r => CALC.nf(r).liquido) },
    filtros: [{ k: 'status', l: 'Situação', opts: ['Pendente', 'Emitida', 'Enviada', 'Cancelada', 'Substituída'], get: r => r.status }],
    actions: r => `<button class="btn sm" data-act="anexo" title="Anexar PDF/XML">${icon('paperclip')}</button><button class="btn sm" data-act="msg" title="Mensagem de envio">${icon('send')}</button><button class="btn sm" data-act="tit" title="Gerar título a receber">${icon('hand-coins')}</button>`,
    onAct: (a, r) => { if (a === 'anexo') anexosDlg('notas', r, { categoria: 'Notas Fiscais e Boletos', aceita: '.pdf,.xml,image/*' }); if (a === 'msg') msgNotaDlg(r); if (a === 'tit') gerarTitulo(r); },
    beforeSave: (o) => { if (!o.empresaId && o.contratoId) o.empresaId = (ct(o.contratoId) || {}).empresaId || ''; },
    kpis: rows => [['Emitidas', rows.filter(r => ['Emitida', 'Enviada'].includes(r.status)).length, 'file-check', 'var(--ok)'], ['Pendentes', rows.filter(r => r.status === 'Pendente').length, 'file-clock', 'var(--warn)'], ['Enviadas', rows.filter(r => r.status === 'Enviada').length, 'send', 'var(--verde)'], ['Canceladas / substituídas', rows.filter(r => ['Cancelada', 'Substituída'].includes(r.status)).length, 'file-x', 'var(--err)'], ['Valor bruto', fmtBRL(sum(rows.filter(r => !['Cancelada', 'Substituída'].includes(r.status)), 'valorBruto')), 'banknote', 'var(--navy)']]
  },
  beneficios: {
    titulo: 'Benefícios', store: 'beneficios', icon: 'gift', novo: 'Novo lançamento',
    fields: [fEmp, fCt(), { k: 'tipo', l: 'Benefício', t: 'select', opts: TIPOS_BENEF, req: true, w: 'w4' }, fComp, { k: 'qtdColab', l: 'Qtd. colaboradores', t: 'number', min: 0, w: 'w3' }, { k: 'valorUnit', l: 'Valor unitário', t: 'money', min: 0, w: 'w3' }, { k: 'dias', l: 'Qtd. de dias', t: 'number', min: 0, w: 'w3', hint: 'Vazio = 1 (valor mensal por colaborador)' },
      { k: 'valorTotal', l: 'Valor total', t: 'money', min: 0, w: 'w3', hint: 'Vazio = colaboradores × unitário × dias' }, { k: 'dataPedido', l: 'Data do pedido', t: 'date', w: 'w3' }, { k: 'vencimento', l: 'Data de vencimento', t: 'date', w: 'w3' }, { k: 'dataPagamento', l: 'Data de pagamento', t: 'date', w: 'w3' },
      { k: 'dataDisponibilizacao', l: 'Disponibilização do benefício', t: 'date', w: 'w3' }, { k: 'boleto', l: 'Nº do boleto', w: 'w3' }, { k: 'status', l: 'Status', t: 'select', opts: STATUS8, def: 'Não iniciado', w: 'w3' }, { k: 'obs', l: 'Observações', t: 'textarea', w: 'w12' }],
    cols: [empCol, ctCol, { k: 'tipo', l: 'Benefício', f: r => `<span class="tag nv">${esc(r.tipo)}</span>` }, compCol, { k: 'qtdColab', l: 'Colab.', num: true }, mCol('valorUnit', 'Unitário'), mCol('total', 'Total', r => CALC.benef(r).total), dCol('dataPedido', 'Pedido'), dCol('vencimento', 'Venc.'), dCol('dataPagamento', 'Pagamento'), stCol()],
    foot: { total: sumFoot(r => CALC.benef(r).total) },
    filtros: [{ k: 'tipo', l: 'Benefício', opts: TIPOS_BENEF, get: r => r.tipo }, { k: 'status', l: 'Status', opts: STATUS8, get: r => r.status }],
    actions: r => `<button class="btn sm" data-act="anexo" title="Pedido, boleto e comprovante">${icon('paperclip')}</button><button class="btn sm" data-act="ck" title="Refletir no checklist de prestação de contas">${icon('list-checks')}</button>`,
    onAct: (a, r) => { if (a === 'anexo') anexosDlg('beneficios', r, { categoria: 'Benefícios' }); if (a === 'ck') refletirChecklist('beneficio', r); },
    afterRender: m => { const t = $('[name=tipo]', m.el), u = $('[name=valorUnit]', m.el), d = $('[name=dias]', m.el); if (!t) return; t.addEventListener('change', () => { const b = (cfg().beneficios || {})[t.value] || {}; if (!u.value && has(b.valor)) u.value = maskMoneyStr(b.valor); if (!d.value && has(b.dias)) d.value = b.dias; }); },
    beforeSave: (o) => { if (!o.empresaId && o.contratoId) o.empresaId = (ct(o.contratoId) || {}).empresaId || ''; },
    kpis: rows => [['Processados (concluídos)', rows.filter(r => ['Concluído', 'Enviado'].includes(r.status)).length, 'check-circle', 'var(--ok)'], ['Pagos', rows.filter(r => r.dataPagamento).length, 'badge-dollar-sign', 'var(--verde)'], ['Pendentes', rows.filter(r => !['Concluído', 'Enviado', 'Não aplicável'].includes(r.status)).length, 'clock', 'var(--warn)'], ['Valor total', fmtBRL(sum(rows, r => CALC.benef(r).total)), 'banknote', 'var(--navy)']]
  },
  folha: {
    titulo: 'Folha de Pagamento', store: 'folha', icon: 'wallet-cards', novo: 'Nova folha',
    fields: [fEmp, fCt(), fComp, { k: 'qtdColab', l: 'Qtd. colaboradores', t: 'number', min: 0, w: 'w3' }, { k: 'salarioBruto', l: 'Total bruto', t: 'money', min: 0, w: 'w3' }, { k: 'encargos', l: 'Encargos', t: 'money', min: 0, w: 'w3' }, { k: 'liquido', l: 'Total líquido', t: 'money', min: 0, w: 'w3' },
      { k: 'previsaoPagamento', l: 'Previsão de pagamento', t: 'date', w: 'w3' }, { k: 'dataPagamento', l: 'Data de pagamento', t: 'date', w: 'w3' }, { k: 'holerites', l: 'Contracheques', t: 'select', opts: DOC_ST, w: 'w3' }, { k: 'status', l: 'Status', t: 'select', opts: STATUS8, def: 'Não iniciado', w: 'w3' }, { k: 'resp', l: 'Responsável', t: 'resp', w: 'w4' }, { k: 'obs', l: 'Observações', t: 'textarea', w: 'w8' }],
    cols: [empCol, ctCol, compCol, { k: 'qtdColab', l: 'Colab.', num: true }, mCol('salarioBruto', 'Bruto'), mCol('encargos', 'Encargos'), mCol('liquido', 'Líquido'), dCol('previsaoPagamento', 'Previsão'), dCol('dataPagamento', 'Pago em'), stCol('holerites', 'Contracheques'), { k: 'resp', l: 'Resp.' }, stCol()],
    foot: { salarioBruto: sumFoot('salarioBruto'), encargos: sumFoot('encargos'), liquido: sumFoot('liquido') },
    filtros: [{ k: 'status', l: 'Status', opts: STATUS8, get: r => r.status }],
    actions: r => `<button class="btn sm" data-act="anexo" title="Folha, holerites e comprovantes">${icon('paperclip')}</button><button class="btn sm" data-act="ck" title="Refletir no checklist">${icon('list-checks')}</button>`,
    onAct: (a, r) => { if (a === 'anexo') anexosDlg('folha', r, { categoria: 'Folha e Salários' }); if (a === 'ck') refletirChecklist('folha', r); },
    beforeSave: (o) => { if (!o.empresaId && o.contratoId) o.empresaId = (ct(o.contratoId) || {}).empresaId || ''; },
    kpis: rows => [['Folhas da competência', rows.length, 'wallet-cards', 'var(--navy)'], ['Pagas', rows.filter(r => r.dataPagamento).length, 'check-circle', 'var(--ok)'], ['Total líquido', fmtBRL(sum(rows, 'liquido')), 'banknote', 'var(--verde)'], ['Pendentes', rows.filter(r => !r.dataPagamento).length, 'clock', 'var(--warn)']]
  },
  fgtsLista: {
    titulo: 'FGTS — Lançamentos', store: 'fgts', icon: 'landmark', noComp: true, novo: 'Novo lançamento FGTS',
    fields: [fEmp, fCt(), { k: 'ano', l: 'Ano', t: 'number', w: 'w2', hint: 'Vazio = não informado' }, { k: 'mes', l: 'Mês', t: 'select', opts: MESES.map((m, i) => ({ v: i + 1, l: m })), req: true, w: 'w2' }, { k: 'valor', l: 'Valor do FGTS (mensal)', t: 'money', min: 0, w: 'w4' }, { k: 'valorRescisorio', l: 'FGTS rescisório', t: 'money', min: 0, w: 'w4' },
      { k: 'relatorio', l: 'Relatório', t: 'checkbox', cl: 'Relatório FGTS', w: 'w4' }, { k: 'guia', l: 'Guia', t: 'checkbox', cl: 'Guia de FGTS', w: 'w4' }, { k: 'comprovante', l: 'Comprovante', t: 'checkbox', cl: 'Comprovante de pagamento', w: 'w4' },
      { k: 'vencimento', l: 'Data de vencimento', t: 'date', w: 'w4' }, { k: 'dataPagamento', l: 'Data de pagamento', t: 'date', w: 'w4' }, { k: 'status', l: 'Status', t: 'select', opts: STATUS8, def: 'Não iniciado', w: 'w4' }, { k: 'obs', l: 'Observações', t: 'textarea', w: 'w12' }],
    cols: [empCol, ctCol, { k: 'ref', l: 'Competência', f: r => MES3[r.mes - 1] + '/' + (r.ano || '<span class="tag warn">ano não informado</span>'), v: r => (r.ano || 0) * 100 + r.mes, x: r => MES3[r.mes - 1] + '/' + (r.ano || 'não informado') }, mCol('valor', 'FGTS mensal'), mCol('valorRescisorio', 'Rescisório'), { k: 'docs', l: 'Rel./Guia/Comp.', f: r => [r.relatorio, r.guia, r.comprovante].map(b => b ? '✓' : '·').join(' ') }, dCol('vencimento', 'Venc.'), dCol('dataPagamento', 'Pago em'), stCol(), { k: 'orig', l: 'Origem', f: r => r.fonte ? `<span class="tag nv">${esc(r.fonte)}</span>` : r.origem ? `<span class="small muted">${esc(r.origem.ref || '')}</span>` : '' }],
    filtros: [{ k: 'status', l: 'Status', opts: STATUS8, get: r => r.status }],
    actions: r => `<button class="btn sm" data-act="anexo">${icon('paperclip')}</button><button class="btn sm" data-act="ck" title="Refletir no checklist">${icon('list-checks')}</button>`,
    onAct: (a, r) => { if (a === 'anexo') anexosDlg('fgts', r, { categoria: 'FGTS' }); if (a === 'ck') refletirChecklist('fgts', r); },
    beforeSave: (o) => { if (!o.empresaId && o.contratoId) o.empresaId = (ct(o.contratoId) || {}).empresaId || ''; o.mes = +o.mes; o.comp = o.ano ? o.ano + '-' + pad(o.mes) : ''; }
  },
  dctf: {
    titulo: 'DCTFWeb e INSS', store: 'dctf', icon: 'landmark', novo: 'Nova competência DCTFWeb',
    fields: [{ k: 'empresaId', l: 'Empresa responsável', t: 'empresa', req: true, w: 'w4', def: empDef }, fComp, { k: 'prazo', l: 'Prazo', t: 'date', w: 'w3' }, { k: 'valor', l: 'Valor', t: 'money', min: 0, w: 'w2' },
      { k: 'declaracao', l: 'Declaração completa', t: 'select', opts: DOC_ST, w: 'w3' }, { k: 'recibo', l: 'Recibo de transmissão', t: 'select', opts: DOC_ST, w: 'w3' }, { k: 'resumoCreditos', l: 'Resumo de créditos', t: 'select', opts: DOC_ST, w: 'w3' }, { k: 'resumoDebitos', l: 'Resumo de débitos', t: 'select', opts: DOC_ST, w: 'w3' },
      { k: 'guia', l: 'Guia de pagamento (DARF)', t: 'select', opts: DOC_ST, w: 'w3' }, { k: 'comprovante', l: 'Comprovante de pagamento', t: 'select', opts: DOC_ST, w: 'w3' }, { k: 'dataTransmissao', l: 'Data de transmissão', t: 'date', w: 'w3' }, { k: 'dataPagamento', l: 'Data de pagamento', t: 'date', w: 'w3' },
      { k: 'status', l: 'Status', t: 'select', opts: STATUS8, def: 'Não iniciado', w: 'w3' }, { k: 'obs', l: 'Observações', t: 'textarea', w: 'w9' }],
    cols: [empCol, compCol, mCol('valor', 'Valor'), stCol('declaracao', 'Declaração'), stCol('recibo', 'Recibo'), stCol('resumoCreditos', 'Créditos'), stCol('resumoDebitos', 'Débitos'), stCol('guia', 'Guia'), stCol('comprovante', 'Comprov.'), dCol('prazo', 'Prazo'), stCol()],
    filtros: [{ k: 'status', l: 'Status', opts: STATUS8, get: r => r.status }],
    actions: r => `<button class="btn sm" data-act="anexo">${icon('paperclip')}</button><button class="btn sm" data-act="ck" title="Refletir nos checklists dos contratos da empresa">${icon('list-checks')}</button>`,
    onAct: (a, r) => { if (a === 'anexo') anexosDlg('dctf', r, { categoria: 'DCTFWeb / INSS' }); if (a === 'ck') refletirChecklist('dctf', r); },
    kpis: rows => [['Regularizadas', rows.filter(r => ['Concluído', 'Enviado'].includes(r.status)).length, 'check-circle', 'var(--ok)'], ['Pendentes', rows.filter(r => !['Concluído', 'Enviado', 'Não aplicável'].includes(r.status)).length, 'clock', 'var(--warn)'], ['Valor total', fmtBRL(sum(rows, 'valor')), 'banknote', 'var(--navy)']]
  },
  certidoes: {
    titulo: 'Certidões', store: 'certidoes', icon: 'shield-check', noComp: true, novo: 'Nova certidão',
    fields: [{ k: 'empresaId', l: 'Empresa', t: 'empresa', req: true, w: 'w4', def: empDef }, { k: 'tipo', l: 'Tipo de certidão', t: 'select', opts: TIPOS_CERT, req: true, w: 'w4' }, { k: 'numero', l: 'Número / código de controle', w: 'w4' },
      { k: 'emissao', l: 'Data de emissão', t: 'date', w: 'w4' }, { k: 'validade', l: 'Data de validade', t: 'date', req: true, w: 'w4', valid: (v, o) => o.emissao && v && v < o.emissao ? 'Validade anterior à emissão.' : '' }, { k: 'resp', l: 'Responsável', t: 'resp', w: 'w4' }, { k: 'obs', l: 'Observações', t: 'textarea', w: 'w12' }],
    cols: [empCol, { k: 'tipo', l: 'Certidão', f: r => `<b>${esc(r.tipo)}</b>` }, { k: 'numero', l: 'Número' }, dCol('emissao', 'Emissão'), dCol('validade', 'Validade'), { k: 'dias', l: 'Dias restantes', num: true, f: r => { const c = CALC.cert(r); return c.dias === null ? '—' : `<b style="color:${c.dias < 0 ? 'var(--err)' : c.dias <= 15 ? '#c08a00' : 'inherit'}">${c.dias}</b>`; }, v: r => CALC.cert(r).dias, x: r => CALC.cert(r).dias }, { k: 'vinc', l: 'Contratos vinculados', f: r => r.contratos && r.contratos.length ? `${r.contratos.length} contrato(s)` : '<span class="muted">Todos da empresa</span>', x: r => (r.contratos || []).map(ctNome).join('; ') || 'Todos da empresa' }, { k: 'arq', l: 'Arquivo', f: r => r.anexos && r.anexos.length ? icon('paperclip') : '—' }, { k: 'resp', l: 'Resp.' }, stCol('st', 'Status', r => CALC.cert(r).st)],
    filtros: [{ k: 'st', l: 'Status', opts: ['Válida', 'Próxima do vencimento', 'Vencida'], get: r => CALC.cert(r).st }, { k: 'tipo', l: 'Tipo', opts: TIPOS_CERT, get: r => r.tipo }],
    actions: r => `<button class="btn sm" data-act="anexo" title="Arquivo">${icon('paperclip')}</button><button class="btn sm" data-act="vinc" title="Vincular contratos">${icon('link')}</button><button class="btn sm" data-act="ck" title="Aplicar aos checklists">${icon('list-checks')}</button>`,
    onAct: (a, r) => { if (a === 'anexo') anexosDlg('certidoes', r, { categoria: 'Certidões' }); if (a === 'vinc') vincCertDlg(r); if (a === 'ck') refletirChecklist('certidao', r); },
    kpis: rows => { const c = rows.map(CALC.cert); return [['Válidas', c.filter(x => x.st === 'Válida').length, 'shield-check', 'var(--ok)'], ['Próximas do vencimento', c.filter(x => x.st === 'Próxima do vencimento').length, 'shield-alert', 'var(--warn)'], ['Vencidas', c.filter(x => x.st === 'Vencida').length, 'shield-x', 'var(--err)']]; }
  },
  rescisoes: {
    titulo: 'Rescisões Trabalhistas', store: 'rescisoes', icon: 'user-minus', novo: 'Nova rescisão',
    fields: [fEmp, fCt(), fComp, { k: 'colaborador', l: 'Colaborador', req: true, w: 'w6' }, { k: 'tipo', l: 'Tipo de desligamento', t: 'select', opts: ['Pedido de demissão', 'Dispensa sem justa causa', 'Dispensa por justa causa', 'Término de contrato', 'Acordo entre as partes'], w: 'w6' },
      { k: 'dataDesligamento', l: 'Data de desligamento', t: 'date', w: 'w3' }, { k: 'prazoPagamento', l: 'Prazo de pagamento', t: 'date', w: 'w3' }, { k: 'dataPagamento', l: 'Data de pagamento', t: 'date', w: 'w3' }, { k: 'valor', l: 'Valor da rescisão', t: 'money', min: 0, w: 'w3' },
      { t: 'sec', l: 'Documentos (itens 8.1 a 8.7)' }, ...[['trct', 'Guia TRCT'], ['compPag', 'Comprovante de pagamento'], ['aviso', 'Aviso prévio assinado'], ['carta', 'Carta de pedido de demissão'], ['guiaFgts', 'Guia FGTS rescisório'], ['relFgts', 'Relatório FGTS rescisório'], ['compFgts', 'Comprovante FGTS rescisório']].map(([k, l]) => ({ k, l, t: 'select', opts: DOC_ST, w: 'w3' })),
      { k: 'status', l: 'Status', t: 'select', opts: STATUS8, def: 'Não iniciado', w: 'w3' }, { k: 'obs', l: 'Observações', t: 'textarea', w: 'w12' }],
    cols: [empCol, ctCol, compCol, { k: 'colaborador', l: 'Colaborador' }, { k: 'tipo', l: 'Tipo' }, dCol('dataDesligamento', 'Desligamento'), dCol('prazoPagamento', 'Prazo'), mCol('valor', 'Valor'), { k: 'docs', l: 'Docs', f: r => { const ks = ['trct', 'compPag', 'aviso', 'carta', 'guiaFgts', 'relFgts', 'compFgts']; const a = ks.filter(k => r[k] && r[k] !== 'Não aplicável'); return `${a.filter(k => r[k] === 'Concluído').length}/${a.length}`; } }, stCol()],
    filtros: [{ k: 'status', l: 'Status', opts: STATUS8, get: r => r.status }],
    actions: r => `<button class="btn sm" data-act="anexo">${icon('paperclip')}</button><button class="btn sm" data-act="ck" title="Refletir no checklist">${icon('list-checks')}</button>`,
    onAct: (a, r) => { if (a === 'anexo') anexosDlg('rescisoes', r, { categoria: 'Rescisões Trabalhistas' }); if (a === 'ck') refletirChecklist('rescisao', r); },
    beforeSave: (o) => { if (!o.empresaId && o.contratoId) o.empresaId = (ct(o.contratoId) || {}).empresaId || ''; }
  },
  medicoes: {
    titulo: 'Medições', store: 'medicoes', icon: 'ruler', novo: 'Nova medição',
    fields: [fEmp, fCt(), fComp, { k: 'base', l: 'Valor base contratual', t: 'money', min: 0, w: 'w3', def: null }, { k: 'reajuste', l: 'Reajuste retroativo', t: 'money', w: 'w3' }, { k: 'extras', l: 'Serviços extraordinários', t: 'money', min: 0, w: 'w3' }, { k: 'glosas', l: 'Glosas / descontos', t: 'money', min: 0, w: 'w3' },
      { k: 'descExtras', l: 'Descrição dos serviços extras', w: 'w6' }, { k: 'motivo', l: 'Motivo da glosa', w: 'w6' }, { k: 'status', l: 'Status da medição', t: 'select', opts: ['Em elaboração', 'Enviada ao cliente', 'Aprovada', 'Contestada'], def: 'Em elaboração', w: 'w4' }, { k: 'dataAprovacao', l: 'Data de aprovação', t: 'date', w: 'w4' }, { k: 'nf', l: 'Nº NF emitida', w: 'w4' }, { k: 'obs', l: 'Observações', t: 'textarea', w: 'w12' }],
    cols: [empCol, ctCol, compCol, mCol('base', 'Base'), mCol('extras', 'Extras'), mCol('glosas', 'Glosas'), mCol('medido', 'Medido', r => CALC.med(r).medido), mCol('fat', 'Faturado', r => CALC.med(r).faturado), mCol('dif', 'Diferença', r => CALC.med(r).dif), stCol('status', 'Status'), stCol('sit', 'Situação', r => CALC.med(r).sit)],
    foot: { base: sumFoot('base'), medido: sumFoot(r => CALC.med(r).medido), fat: sumFoot(r => CALC.med(r).faturado), dif: sumFoot(r => CALC.med(r).dif) },
    filtros: [{ k: 'sit', l: 'Situação', opts: ['OK', 'Faturar diferença', 'Não faturado', 'Faturado a maior'], get: r => CALC.med(r).sit }, { k: 'status', l: 'Status', opts: ['Em elaboração', 'Enviada ao cliente', 'Aprovada', 'Contestada'], get: r => r.status }],
    afterRender: m => { const c = $('[name=contratoId]', m.el), b = $('[name=base]', m.el); if (c && b) c.addEventListener('change', () => { const x = ct(c.value); if (x && !b.value && has(x.valorMensal)) b.value = maskMoneyStr(x.valorMensal); }); },
    beforeSave: (o) => { if (!o.empresaId && o.contratoId) o.empresaId = (ct(o.contratoId) || {}).empresaId || ''; if (!has(o.base) && o.contratoId) o.base = (ct(o.contratoId) || {}).valorMensal ?? null; o.medido = round2(num(o.base) + num(o.reajuste) + num(o.extras) - num(o.glosas)); },
    kpis: rows => { const c = rows.map(CALC.med); return [['Valor medido', fmtBRL(sum(c, 'medido')), 'ruler', 'var(--navy)'], ['Faturado', fmtBRL(sum(c, 'faturado')), 'receipt-text', 'var(--verde)'], ['Diferença a faturar', fmtBRL(sum(c.filter(x => x.dif > 0.009), 'dif')), 'alert-triangle', 'var(--warn)'], ['Não faturadas', c.filter(x => x.sit === 'Não faturado').length, 'file-x', 'var(--err)']]; }
  },
  planos: {
    titulo: 'Plano de Ação — 5W2H', store: 'planos', icon: 'target', noComp: true, novo: 'Novo plano de ação',
    fields: [{ k: 'problema', l: 'Problema identificado', req: true, w: 'w12', t: 'textarea' }, { t: 'sec', l: '5W2H' },
      { k: 'oque', l: 'O que será feito (What)', req: true, w: 'w6' }, { k: 'porque', l: 'Por que será feito (Why)', w: 'w6' }, { k: 'onde', l: 'Onde será feito (Where)', w: 'w4' }, { k: 'quando', l: 'Quando será feito (When)', t: 'date', w: 'w4' }, { k: 'quem', l: 'Quem será responsável (Who)', t: 'resp', w: 'w4' },
      { k: 'como', l: 'Como será realizado (How)', t: 'textarea', w: 'w8' }, { k: 'quanto', l: 'Quanto custará (How much)', t: 'money', min: 0, w: 'w4' },
      { t: 'sec', l: 'Controle' }, { k: 'prioridade', l: 'Prioridade', t: 'select', opts: ['Baixa', 'Média', 'Alta', 'Crítica'], def: 'Média', w: 'w3' }, { k: 'status', l: 'Status', t: 'select', opts: ['Não iniciado', 'Em andamento', 'Concluído', 'Atrasado', 'Cancelado'], def: 'Não iniciado', w: 'w3' }, { k: 'prazo', l: 'Prazo', t: 'date', w: 'w3' }, { k: 'conclusao', l: 'Data de conclusão', t: 'date', w: 'w3' },
      fEmp, fCt(false), { k: 'origemTxt', l: 'Origem (obrigação / pendência)', w: 'w4' }, { k: 'evidencias', l: 'Evidências', t: 'textarea', w: 'w6' }, { k: 'resultado', l: 'Resultado alcançado', t: 'textarea', w: 'w6' }],
    cols: [{ k: 'problema', l: 'Problema', f: r => esc(String(r.problema || '').slice(0, 70)) }, { k: 'oque', l: 'O quê' }, { k: 'quem', l: 'Quem' }, ctCol, dCol('prazo', 'Prazo'), stCol('prioridade', 'Prioridade'), stCol('st', 'Status', r => r.status !== 'Concluído' && r.status !== 'Cancelado' && r.prazo && r.prazo < today() ? 'Atrasado' : r.status)],
    filtros: [{ k: 'status', l: 'Status', opts: ['Não iniciado', 'Em andamento', 'Concluído', 'Atrasado', 'Cancelado'], get: r => r.status !== 'Concluído' && r.status !== 'Cancelado' && r.prazo && r.prazo < today() ? 'Atrasado' : r.status }, { k: 'prio', l: 'Prioridade', opts: ['Baixa', 'Média', 'Alta', 'Crítica'], get: r => r.prioridade }],
    actions: r => `<button class="btn sm" data-act="anexo" title="Evidências">${icon('paperclip')}</button>`,
    onAct: (a, r) => { if (a === 'anexo') anexosDlg('planos', r, { categoria: 'Plano de Ação' }); },
    beforeSave: (o) => { if (o.status === 'Concluído' && !o.conclusao) o.conclusao = today(); },
    kpis: rows => [['Planos abertos', rows.filter(r => !['Concluído', 'Cancelado'].includes(r.status)).length, 'target', 'var(--info)'], ['Atrasados', rows.filter(r => !['Concluído', 'Cancelado'].includes(r.status) && r.prazo && r.prazo < today()).length, 'alarm-clock', 'var(--err)'], ['Concluídos', rows.filter(r => r.status === 'Concluído').length, 'check-circle', 'var(--ok)'], ['Custo previsto', fmtBRL(sum(rows, 'quanto')), 'banknote', 'var(--navy)']]
  }
};
function camposPendentes(c) {
  const req = [['empresaId', 'Empresa'], ['cnpj', 'CNPJ'], ['endereco', 'Endereço'], ['sindico', 'Responsável'], ['telefone', 'Telefone'], ['dataInicio', 'Data de início'], ['valorMensal', 'Valor mensal'], ['qtdColab', 'Colaboradores'], ['diaFaturamento', 'Dia de faturamento'], ['diaVencimento', 'Dia de vencimento'], ['prazoDia', 'Prazo da prestação']];
  return req.filter(([k]) => !has(c[k])).map(([, l]) => l);
}
/* ---------- Motor de listagem ---------- */
function crudView(key, host, opt = {}) {
  const M = MODS[key];
  const F = UI.f[key] = UI.f[key] || {};
  const base = () => S[M.store].filter(r => (M.grupo ? (!r.contratoId || matchEmp(r)) : M.store === 'certidoes' || M.store === 'dctf' ? empOk(r.empresaId) : matchEmp(r))).filter(r => M.noComp || matchComp(r)).filter(r => !opt.filter || opt.filter(r));
  const filtrar = () => {
    let rows = base();
    if (F.ct) rows = rows.filter(r => r.contratoId === F.ct || (r.rateio || []).some(x => x.contratoId === F.ct) || (key === 'contratos' && r.id === F.ct));
    (M.filtros || []).forEach(f => { if (F[f.k]) rows = rows.filter(r => f.get(r) === F[f.k]); });
    if (F.q) { const q = norm(F.q); rows = rows.filter(r => norm(Object.values(r).filter(v => typeof v !== 'object').join(' ') + ' ' + ctNome(r.contratoId) + ' ' + empNome(recEmp(r))).includes(q)); }
    if (key === 'contratos' && !F.status) rows = rows.filter(r => !r.arquivado);
    return rows;
  };
  host.innerHTML = `${opt.hideKpis ? '' : '<div class="kpis" id="ck_kpis" style="margin-bottom:14px"></div>'}
  <div class="toolbar"><div class="gsearch"><i data-lucide="search"></i><input id="ck_q" placeholder="Buscar…" value="${esc(F.q || '')}"></div>
  ${key !== 'contratos' && key !== 'produtos' && M.store !== 'certidoes' && M.store !== 'dctf' ? `<select id="ck_ct" style="max-width:230px">${optList(ctOpts('Todos os contratos', true), F.ct)}</select>` : ''}
  ${(M.filtros || []).map(f => `<select data-fl="${f.k}"><option value="">${esc(f.l)}: todos</option>${optList(typeof f.opts === 'function' ? f.opts() : f.opts, F[f.k])}</select>`).join('')}
  <span class="sp"></span><span id="ck_batch"></span>${exportMenu()}<button class="btn p" id="ck_new">${icon('plus')} ${esc(M.novo || 'Novo')}</button></div><div id="ck_tbl"></div>`;
  const draw = () => {
    const rows = filtrar();
    if (M.kpis && !opt.hideKpis) { $('#ck_kpis', host).innerHTML = M.kpis(rows).map(([l, v, ic, c]) => `<div class="kpi" style="--c:${c}"><div class="l">${icon(ic)} ${l}</div><div class="v">${v}</div></div>`).join(''); refreshIcons($('#ck_kpis', host)); }
    renderTable($('#ck_tbl', host), { id: 'tb_' + key, rows, cols: M.cols, foot: M.foot, select: true, defSort: M.defSort,
      actions: r => (M.actions ? M.actions(r) : '') + `<button class="btn sm" data-act="__edit" title="Editar">${icon('pencil')}</button>${can('excluir') ? `<button class="btn sm d" data-act="__del" title="Excluir">${icon('trash-2')}</button>` : ''}`,
      onSel: sel => drawBatch(sel), bind: h => h.addEventListener('click', async e => { const b = e.target.closest('[data-act]'); if (!b) return; const id = b.closest('tr').dataset.id; const r = S[M.store].find(x => x.id === id); if (!r) return; const a = b.dataset.act;
        if (a === '__edit') editRec(key, r); else if (a === '__del') { const uso = M.emUso && M.emUso(r); if (uso) return toast(uso, 'warn', 6000); if (await confirmDlg('Excluir este registro? Esta ação não pode ser desfeita (os anexos permanecem na Central de Documentos).', { danger: true, ok: 'Excluir' })) { await removeRec(M.store, id); toast('Registro excluído.', 'ok'); render(); } } else M.onAct && M.onAct(a, r); }) });
    drawBatch(TABLES['tb_' + key].sel);
  };
  const drawBatch = sel => {
    const el = $('#ck_batch', host); if (!sel || !sel.size) { el.innerHTML = ''; return; }
    const stOpts = (M.fields.find(f => f.k === 'status') || {}).opts;
    el.innerHTML = `<span class="row"><span class="tag info">${sel.size} selecionado(s)</span>${stOpts ? `<select id="bst"><option value="">Alterar status…</option>${optList(stOpts)}</select>` : ''}${(M.batch || []).map((b, i) => `<button class="btn sm" data-bb="${i}">${esc(b.l)}</button>`).join('')}${can('excluir') ? `<button class="btn sm d" id="bdel">${icon('trash-2')} Excluir</button>` : ''}</span>`;
    refreshIcons(el);
    const bs = $('#bst', el); if (bs) bs.onchange = async () => { if (!bs.value) return; if (!await confirmDlg(`Alterar o status de ${sel.size} registro(s) para "${bs.value}"?`)) return; const arr = [...sel].map(id => S[M.store].find(x => x.id === id)).filter(Boolean); arr.forEach(r => r.status = bs.value); await saveMany(M.store, arr, `Status em lote → ${bs.value} (${arr.length})`); sel.clear(); toast('Status atualizado.', 'ok'); render(); };
    $$('[data-bb]', el).forEach(b => b.onclick = () => M.batch[+b.dataset.bb].fn([...sel]));
    if ($('#bdel', el)) $('#bdel', el).onclick = async () => { if (!await confirmDlg(`Excluir ${sel.size} registro(s)?`, { danger: true, ok: 'Excluir' })) return; for (const id of [...sel]) await removeRec(M.store, id); sel.clear(); toast('Registros excluídos.', 'ok'); render(); };
  };
  $('#ck_q', host).oninput = debounce(e => { F.q = e.target.value; UI.page['tb_' + key] = 1; draw(); });
  const cs = $('#ck_ct', host); if (cs) cs.onchange = e => { F.ct = e.target.value; UI.page['tb_' + key] = 1; draw(); };
  $$('[data-fl]', host).forEach(s => s.onchange = () => { F[s.dataset.fl] = s.value; UI.page['tb_' + key] = 1; draw(); });
  $('#ck_new', host).onclick = () => editRec(key, opt.novoDef ? opt.novoDef() : {});
  bindExport(host, () => ({ title: M.titulo, cols: M.cols.filter(c => c.k !== 'arq'), rows: TABLES['tb_' + key].sorted, filtros: filtrosTxt(key) }));
  draw();
  if (UI.qs.id) { const r = S[M.store].find(x => x.id === UI.qs.id); if (r) setTimeout(() => editRec(key, r), 50); UI.qs.id = null; }
}
function filtrosTxt(key) {
  const F = UI.f[key] || {}, M = MODS[key] || {};
  const p = []; if (UI.empresa) p.push('Empresa: ' + empNome(UI.empresa)); if (!M.noComp && UI.comp && UI.comp !== '*') p.push('Competência: ' + fmtComp(UI.comp));
  if (F.ct) p.push('Contrato: ' + ctNome(F.ct)); (M.filtros || []).forEach(f => { if (F[f.k]) p.push(f.l + ': ' + F[f.k]); }); if (F.q) p.push('Busca: "' + F.q + '"');
  return p.join(' · ');
}
function editRec(key, r) {
  const M = MODS[key]; const isNew = !r.id;
  const fields = M.fields.filter(f => !(f.novoOnly && !isNew));
  if (S.competencias.find(c => c.id === r.comp && c.status === 'Encerrada') && !isNew) toast('Atenção: a competência ' + fmtComp(r.comp) + ' está encerrada.', 'warn');
  if (key === 'contratos' && r.aliquotas) { const a = r.aliquotas, pct = v => has(v) ? round2(v * 100 * 1000) / 1000 : null; Object.assign(r, { aqISS: pct(a.iss), aqINSS: pct(a.inss), aqIRRF: pct(a.irrf), aqCSRF: pct(a.csrf) }); }
  openForm({ title: (isNew ? (M.novo || 'Novo registro') : 'Editar — ' + M.titulo), fields, rec: r, size: 'lg', ic: M.icon,
    after: m => { M.afterRender && M.afterRender(m, r); },
    onSave: async o => {
      if (!isNew && compFechada(o.comp || r.comp) && M.store !== 'contratos') { if (!await confirmDlg('A competência está encerrada. Salvar mesmo assim? A alteração será registrada no log.')) return false; }
      if (M.validate) { const er = M.validate(o, r); if (er) { toast(er, 'err', 6000); return false; } }
      if (M.customSave) { await M.customSave(o, r); }
      else { M.beforeSave && M.beforeSave(o, r); await save(M.store, Object.assign(r, o)); }
      if (o.resp || o.quem || o.respInterno) addResp(o.resp || o.quem || o.respInterno);
      toast('Registro salvo.', 'ok'); render();
    } });
}
async function addResp(n) { n = String(n || '').trim(); if (!n) return; const c = cfg(); if (!c.responsaveis.includes(n)) { c.responsaveis.push(n); c.responsaveis.sort(); await save('config', c, { silent: true }); } }
const compFechada = c => !!S.competencias.find(x => x.id === c && x.status === 'Encerrada');
