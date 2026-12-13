/* ===================== REGRAS DE CÁLCULO ===================== */
const CALC = {
  /* Contas a receber */
  rec(r) {
    const bruto = num(r.valorBruto), ret = num(r.retencoes), desc = num(r.descontos), jur = num(r.juros), mul = num(r.multas);
    const liquido = round2(bruto - ret - desc + jur + mul);
    const recebido = round2(sum(r.pagamentos || [], 'valor'));
    const saldo = r.status === 'Cancelado' ? 0 : round2(liquido - recebido);
    let st;
    if (r.status === 'Cancelado') st = 'Cancelado';
    else if (recebido > 0 && saldo <= 0.009) st = 'Recebido';
    else if (r.vencimento && r.vencimento < today()) st = 'Em atraso';
    else if (recebido > 0) st = 'Parcial';
    else if (r.renegociado) st = 'Renegociado';
    else st = 'Em aberto';
    const atraso = st === 'Em atraso' ? daysBetween(r.vencimento, today()) : 0;
    const ultimo = (r.pagamentos || []).map(p => p.data).sort().pop() || '';
    return { liquido, recebido, saldo, st, atraso, ultimo };
  },
  pag(p) {
    const valor = round2(num(p.valor) + num(p.juros) - num(p.descontos));
    const pago = round2(sum(p.pagamentos || [], 'valor'));
    const saldo = p.status === 'Cancelado' ? 0 : round2(valor - pago);
    let st;
    if (p.status === 'Cancelado') st = 'Cancelado';
    else if (pago > 0 && saldo <= 0.009) st = 'Pago';
    else if (p.vencimento && p.vencimento < today()) st = 'Vencido';
    else if (pago > 0) st = 'Parcial';
    else st = 'A vencer';
    const ultimo = (p.pagamentos || []).map(x => x.data).sort().pop() || '';
    return { valor, pago, saldo, st, ultimo };
  },
  nf(n) { const ret = ['iss', 'inss', 'irrf', 'csrf', 'pis', 'cofins', 'csll'].reduce((a, k) => a + num(n[k]), 0); return { ret: round2(ret), liquido: round2(num(n.valorBruto) - ret) }; },
  med(m) { const medido = has(m.medido) ? num(m.medido) : round2(num(m.base) + num(m.reajuste) + num(m.extras) - num(m.glosas)); const fat = round2(sum(S.notas.filter(n => n.contratoId === m.contratoId && n.comp === m.comp && !['Cancelada', 'Substituída'].includes(n.status)), 'valorBruto')); const dif = round2(medido - fat) || 0; return { medido, faturado: fat, dif, sit: !fat ? 'Não faturado' : Math.abs(dif) < 0.01 ? 'OK' : dif > 0 ? 'Faturar diferença' : 'Faturado a maior' }; },
  cert(c) {
    if (!c.validade) return { dias: null, st: 'Sem validade' };
    const d = daysBetween(today(), c.validade);
    const lim = Math.max(...(cfg().alertasCert || [30]));
    return { dias: d, st: d < 0 ? 'Vencida' : d <= lim ? 'Próxima do vencimento' : 'Válida' };
  },
  benef(b) { const tot = has(b.valorTotal) && b.valorTotal !== null ? num(b.valorTotal) : round2(num(b.qtdColab) * num(b.valorUnit) * (has(b.dias) ? num(b.dias) : 1)); return { total: tot }; },
  /* Prestação de contas */
  prazoPrest(contrato, comp) {
    if (!comp || comp === 'SEM' || !contrato) return '';
    const dia = num(contrato.prazoDia) || cfg().prazoDiaPadrao || 10;
    const off = has(contrato.mesEntrega) ? num(contrato.mesEntrega) : (cfg().mesEntregaPadrao ?? 1);
    const c = compAdd(comp, off); const [y, m] = c.split('-').map(Number);
    const last = new Date(y, m, 0).getDate();
    return c + '-' + pad(Math.min(dia, last));
  },
  itemAplicavel(it) { if (it.status === 'na') return false; if (it.obrig === 'dispensado') return false; if (it.obrig === 'quando_necessario') return it.status === 'ok' || it.status === 'pendente'; return true; },
  prest(p) {
    const its = p.itens || [];
    const apl = its.filter(CALC.itemAplicavel);
    const ok = apl.filter(i => i.status === 'ok').length;
    const pend = apl.length - ok;
    const pct = apl.length ? ok / apl.length * 100 : null;
    const c = ct(p.contratoId);
    const limite = p.dataLimite || CALC.prazoPrest(c, p.comp);
    const enviado = p.envioStatus === 'Enviado';
    const dl = limite ? daysBetween(today(), limite) : null;
    let cor, st;
    if (!apl.length) { cor = ''; st = 'Não aplicável'; }
    else if (enviado && pct === 100) { cor = 'ok'; st = 'Concluída e enviada'; }
    else if (enviado) { cor = 'warn'; st = 'Enviada com pendências'; }
    else if (limite && dl < 0) { cor = 'err'; st = 'Atrasada'; }
    else if (pct === 100) { cor = 'info'; st = 'Preparada · aguardando envio'; }
    else if ((pct > 0) || (dl !== null && dl <= (cfg().alertaPrest || 3))) { cor = 'warn'; st = pct > 0 ? 'Parcialmente concluída' : 'Próxima do vencimento'; }
    else if (ok === 0 && apl.some(i => i.status === 'pendente')) { cor = 'info'; st = 'Em andamento'; }
    else { cor = ''; st = 'Não iniciada'; }
    return { apl: apl.length, ok, pend, pct, limite, dl, enviado, cor, st, total: its.length, na: its.length - apl.length };
  },
  ctrl(r) {
    const ks = ['nf', 'pc', 'va', 'cesta', 'vt', 'fgts', 'inss', 'folha'];
    const apl = ks.filter(k => r[k] && r[k] !== 'Não aplicável');
    const done = apl.filter(k => r[k] === 'Concluído' || r[k] === 'Enviado').length;
    const pct = apl.length ? done / apl.length * 100 : null;
    let st;
    if (!apl.length) st = 'Não aplicável';
    else if (done === apl.length) st = apl.every(k => r[k] === 'Enviado') ? 'Enviado' : 'Concluído';
    else if (apl.some(k => r[k] === 'Atrasado') || (r.prazo && r.prazo < today())) st = 'Atrasado';
    else if (apl.some(k => r[k] === 'Em conferência')) st = 'Em conferência';
    else if (done > 0 || apl.some(k => r[k] === 'Em andamento' || r[k] === 'Pendente')) st = 'Em andamento';
    else st = 'Não iniciado';
    return { pct, st, apl: apl.length, done };
  }
};
/* períodos: lista de competências entre a e b */
function compRange(a, b) { const out = []; if (!a || !b) return out; let c = a; let g = 0; while (c <= b && g++ < 240) { out.push(c); c = compAdd(c, 1); } return out; }
const last12 = (end = UI.comp && UI.comp !== '*' && UI.comp !== 'SEM' ? UI.comp : curComp()) => compRange(compAdd(end, -11), end);

/* ---------- Rateio de despesas ---------- */
function despesaPorContrato(p) { // retorna [{contratoId, valor}] de acordo com o rateio
  const base = CALC.pag(p).valor;
  if (p.rateio && p.rateio.length) { const sv = round2(sum(p.rateio, x => num(x.valor))); if (p.rateio.every(x => has(x.valor)) && Math.abs(sv - base) < 0.01) return p.rateio.map(x => ({ contratoId: x.contratoId, valor: round2(num(x.valor)) })); return p.rateio.map(x => ({ contratoId: x.contratoId, valor: round2(base * num(x.pct) / 100) })); }
  return [{ contratoId: p.contratoId || '', valor: base }];
}
/* ---------- DRE gerencial ---------- */
const grupoTipo = cat => ((cfg().tiposDespesa || []).find(t => norm(t.nome) === norm(cat)) || {}).grupo || '';
const DRE_MAP = { 'Salários': 'salarios', 'Rescisões trabalhistas': 'salarios', 'FGTS': 'encargos', 'INSS': 'encargos', 'Vale-alimentação': 'beneficios', 'Vale-transporte': 'beneficios', 'Cesta básica': 'beneficios',
  'Uniformes': 'materiais', 'EPIs': 'materiais', 'Materiais de limpeza': 'materiais', 'Equipamentos': 'materiais', 'Combustível': 'operacionais', 'Manutenção': 'operacionais', 'Fornecedores': 'operacionais', 'Serviços terceirizados': 'operacionais', 'Outras despesas': 'operacionais', 'Tributos': 'tributos', 'Despesas administrativas': 'administrativas' };
const DRE_LINHAS = [['bruta', 'Receita bruta'], ['deducoes', '(−) Deduções e tributos sobre faturamento'], ['liquida', '= Receita líquida'], ['salarios', '(−) Custos com salários'], ['encargos', '(−) Encargos trabalhistas'], ['beneficios', '(−) Benefícios'], ['materiais', '(−) Materiais e equipamentos'], ['operacionais', '(−) Custos operacionais'], ['administrativas', '(−) Despesas administrativas rateadas'], ['resultado', '= Resultado operacional'], ['margem', 'Margem operacional'], ['financeiras', '(−) Despesas financeiras (empréstimos, juros, tarifas, distribuição)'], ['investimentos', '(−) Investimentos (aquisição de bens)'], ['resultadoFinal', '= Resultado após financeiro e investimentos']];
function dre({ comps, empresaId = UI.empresa, contratoId = '', agrupar = 'contrato' }) {
  const inC = c => comps.includes(c);
  const grp = {}; const key = (cid, eid) => agrupar === 'empresa' ? (eid || '—') : agrupar === 'total' ? 'TOTAL' : (cid || '—');
  const G = k => grp[k] = grp[k] || { bruta: 0, deducoes: 0, salarios: 0, encargos: 0, beneficios: 0, materiais: 0, operacionais: 0, administrativas: 0, financeiras: 0, investimentos: 0 };
  S.receber.filter(r => inC(r.comp) && r.status !== 'Cancelado').forEach(r => {
    const eid = recEmp(r); if (empresaId ? eid !== empresaId : !empOk(eid)) return; if (contratoId && r.contratoId !== contratoId) return;
    const g = G(key(r.contratoId, eid)); g.bruta += num(r.valorBruto); g.deducoes += num(r.retencoes) + num(r.descontos);
  });
  S.pagar.filter(p => inC(p.comp) && p.status !== 'Cancelado').forEach(p => {
    despesaPorContrato(p).forEach(d => {
      const eid = p.empresaId || (ct(d.contratoId) || {}).empresaId || ''; if (empresaId ? eid !== empresaId : !empOk(eid)) return; if (contratoId && d.contratoId !== contratoId) return;
      const linha = DRE_MAP[p.categoria] || (typeof GRUPO_DRE !== 'undefined' && GRUPO_DRE[norm(p.grupo || grupoTipo(p.categoria)).toUpperCase().replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim()]) || 'operacionais';
      const g = G(key(d.contratoId, eid)); if (linha === 'tributos') g.deducoes += d.valor; else g[linha] += d.valor;
    });
  });
  Object.values(grp).forEach(g => { g.liquida = g.bruta - g.deducoes; const custos = g.salarios + g.encargos + g.beneficios + g.materiais + g.operacionais + g.administrativas; g.custos = custos; g.resultado = g.liquida - custos; g.margem = g.liquida ? g.resultado / g.liquida * 100 : null; g.resultadoFinal = g.resultado - g.financeiras - g.investimentos; });
  return grp;
}
/* ---------- Fluxo de caixa ---------- */
function movimentos({ empresaId = UI.empresa } = {}) {
  const mv = []; // {data, tipo:'E'|'S', prev:boolean, valor, desc, contaId, ref, conc}
  S.receber.forEach(r => {
    const eid = recEmp(r); if (empresaId ? eid !== empresaId : !empOk(eid)) return; if (r.status === 'Cancelado') return;
    (r.pagamentos || []).forEach((p, i) => mv.push({ data: p.data, tipo: 'E', prev: false, valor: num(p.valor), desc: 'Recebimento · ' + ctNome(r.contratoId) + (r.nf ? ' · NF ' + r.nf : ''), contaId: p.contaId || '', ref: { store: 'receber', id: r.id, i }, conc: !!p.conc, empresaId: eid }));
    const c = CALC.rec(r); if (c.saldo > 0.009) mv.push({ data: r.vencimento || r.emissao || '', tipo: 'E', prev: true, valor: c.saldo, desc: 'A receber · ' + ctNome(r.contratoId), contaId: '', ref: { store: 'receber', id: r.id }, empresaId: eid });
  });
  S.pagar.forEach(p => {
    const eid = recEmp(p); if (empresaId ? eid !== empresaId : !empOk(eid)) return; if (p.status === 'Cancelado') return;
    (p.pagamentos || []).forEach((x, i) => mv.push({ data: x.data, tipo: 'S', prev: false, valor: num(x.valor), desc: 'Pagamento · ' + (p.fornecedor || p.categoria || '') + (p.descricao ? ' · ' + p.descricao : ''), contaId: x.contaId || '', ref: { store: 'pagar', id: p.id, i }, conc: !!x.conc, empresaId: eid }));
    const c = CALC.pag(p); if (c.saldo > 0.009) mv.push({ data: p.vencimento || '', tipo: 'S', prev: true, valor: c.saldo, desc: 'A pagar · ' + (p.fornecedor || p.categoria || ''), contaId: '', ref: { store: 'pagar', id: p.id }, empresaId: eid });
  });
  return mv.filter(m => m.data);
}
function saldoInicialContas(empresaId = UI.empresa) { return sum(S.contas.filter(c => empresaId ? c.empresaId === empresaId : empOk(c.empresaId)), 'saldoInicial'); }
function saldoConta(conta, ate = '9999-12-31') {
  let s = num(conta.saldoInicial);
  movimentos({ empresaId: '' }).filter(m => !m.prev && m.contaId === conta.id && m.data <= ate && (!conta.dataSaldo || m.data >= conta.dataSaldo)).forEach(m => s += m.tipo === 'E' ? m.valor : -m.valor);
  S.transferencias.filter(t => t.data <= ate && (!conta.dataSaldo || t.data >= conta.dataSaldo)).forEach(t => { if (t.origem === conta.id) s -= num(t.valor); if (t.destino === conta.id) s += num(t.valor); });
  return round2(s);
}
/* ---------- Eventos do calendário ---------- */
const EV_CAT = { fatura: ['Vencimento de faturas', '#2563eb'], pagar: ['Contas a pagar', '#dc2626'], prest: ['Prestação de contas', '#0F5A61'], fiscal: ['Obrigações fiscais', '#7c3aed'], benef: ['Benefícios', '#d4a106'], salario: ['Salários', '#ea580c'], cert: ['Certidões', '#0891b2'], renov: ['Renovação contratual', '#0A2D5E'], reaj: ['Reajuste contratual', '#db2777'], plano: ['Plano de ação', '#8A9299'] };
function eventos() {
  const ev = []; const add = (data, cat, txt, go, eid) => { if (data && (!eid ? (!UI.allowed && !UI.empresa) : empOk(eid))) ev.push({ data: String(data).slice(0, 10), cat, txt, go }); };
  S.receber.forEach(r => { const c = CALC.rec(r); if (c.st !== 'Cancelado') add(r.vencimento, 'fatura', `${c.st === 'Recebido' ? '✓ ' : ''}Fatura ${ctNome(r.contratoId)} ${fmtBRL(c.liquido)}`, `receber?id=${r.id}`, recEmp(r)); });
  S.pagar.forEach(p => { const c = CALC.pag(p); if (c.st !== 'Cancelado') add(p.vencimento, ['FGTS', 'INSS', 'Tributos'].includes(p.categoria) ? 'fiscal' : p.categoria === 'Salários' ? 'salario' : 'pagar', `${c.st === 'Pago' ? '✓ ' : ''}${p.categoria}: ${p.fornecedor || p.descricao || ''} ${fmtBRL(c.valor)}`, `pagar?id=${p.id}`, recEmp(p)); });
  S.prestacoes.forEach(p => { const c = CALC.prest(p); if (c.limite) add(c.limite, 'prest', `${c.enviado ? '✓ ' : ''}Prest. contas ${ctNome(p.contratoId)} (${fmtComp(p.comp)})`, `prestacao?ct=${p.contratoId}&comp=${p.comp}`, recEmp(p)); });
  S.dctf.forEach(d => add(d.prazo, 'fiscal', `DCTFWeb/INSS ${fmtComp(d.comp)} ${empNome(d.empresaId)}`, `dctf?id=${d.id}`, d.empresaId));
  S.fgts.forEach(f => { if (f.vencimento) add(f.vencimento, 'fiscal', `FGTS ${ctNome(f.contratoId)}`, `fgts`, recEmp(f)); });
  S.beneficios.forEach(b => { add(b.vencimento, 'benef', `${b.tipo} ${ctNome(b.contratoId)} (venc.)`, `beneficios?id=${b.id}`, recEmp(b)); add(b.dataDisponibilizacao, 'benef', `${b.tipo} disponibilização ${ctNome(b.contratoId)}`, `beneficios?id=${b.id}`, recEmp(b)); });
  S.folha.forEach(f => add(f.dataPagamento || f.previsaoPagamento, 'salario', `Salários ${ctNome(f.contratoId)} ${fmtComp(f.comp)}`, `folha?id=${f.id}`, recEmp(f)));
  S.certidoes.forEach(c => add(c.validade, 'cert', `Certidão ${c.tipo} ${empNome(c.empresaId)} vence`, `certidoes?id=${c.id}`, c.empresaId));
  S.contratos.filter(c => !c.arquivado).forEach(c => { add(c.dataFim, 'renov', `Encerramento/renovação ${c.nome}`, `contratos?id=${c.id}`, c.empresaId); if (c.dataBase) { const y = today().slice(0, 4); const db = c.dataBase.length === 5 ? y + '-' + c.dataBase : y + c.dataBase.slice(4); add(db, 'reaj', `Data-base reajuste ${c.nome}`, `contratos?id=${c.id}`, c.empresaId); } });
  S.planos.forEach(p => { if (p.status !== 'Concluído') add(p.prazo, 'plano', `Plano: ${p.oque || p.problema}`, `planos?id=${p.id}`, recEmp(p)); });
  return ev;
}
/* ---------- Notificações ---------- */
function notificacoes() {
  const C = cfg(), out = [], t = today();
  const push = (id, nivel, tipo, txt, go, data) => out.push({ id, nivel, tipo, txt, go, data, lida: !!(C.lidas || {})[id] });
  S.prestacoes.forEach(p => { if (!empOk(recEmp(p))) return; const c = CALC.prest(p); if (!c.limite || c.enviado || !c.apl) return;
    if (c.dl < 0) push('pa-' + p.id, 'err', 'Prestação de contas atrasada', `${ctNome(p.contratoId)} · ${fmtComp(p.comp)} · prazo ${fmtDate(c.limite)} (${-c.dl} dia(s) de atraso)`, `prestacao?ct=${p.contratoId}&comp=${p.comp}`, c.limite);
    else if (c.dl <= C.alertaPrest) push('pp-' + p.id + c.limite, 'warn', 'Prestação de contas próxima do vencimento', `${ctNome(p.contratoId)} · ${fmtComp(p.comp)} · prazo ${fmtDate(c.limite)} · ${fmtPct(c.pct)} concluído`, `prestacao?ct=${p.contratoId}&comp=${p.comp}`, c.limite);
    if (c.pend && c.dl <= C.alertaPrest) push('df-' + p.id + c.limite, 'warn', 'Documento faltante', `${ctNome(p.contratoId)} · ${fmtComp(p.comp)}: ${c.pend} documento(s) aplicável(is) não concluído(s)`, `prestacao?ct=${p.contratoId}&comp=${p.comp}`, c.limite);
  });
  S.notas.forEach(n => { if (!empOk(recEmp(n))) return; if (n.status === 'Pendente') push('nf-' + n.id, 'warn', 'Nota fiscal pendente', `${ctNome(n.contratoId)} · ${fmtComp(n.comp)} · ${fmtBRL(n.valorBruto)}`, `notas?id=${n.id}`, n.vencimento || ''); });
  S.contratos.filter(c => !c.arquivado && (c.status || 'Ativo') === 'Ativo' && has(c.valorMensal) && empOk(c.empresaId)).forEach(c => { const cp = UI.comp && /^\d{4}-\d{2}$/.test(UI.comp) ? UI.comp : null; if (cp && !S.notas.some(n => n.contratoId === c.id && n.comp === cp && n.status !== 'Cancelada') && c.diaFaturamento && today() >= cp + '-' + pad(Math.min(28, c.diaFaturamento))) push('nfp-' + c.id + cp, 'warn', 'Nota fiscal pendente', `${c.nome}: competência ${fmtComp(cp)} sem nota fiscal registrada (faturamento dia ${c.diaFaturamento})`, `faturamento`, cp); });
  S.receber.forEach(r => { if (!empOk(recEmp(r))) return; const c = CALC.rec(r); if (c.st === 'Em atraso') push('fa-' + r.id, 'err', 'Fatura em atraso', `${ctNome(r.contratoId)} · venc. ${fmtDate(r.vencimento)} · saldo ${fmtBRL(c.saldo)} (${c.atraso} dia(s))`, `receber?id=${r.id}`, r.vencimento); });
  S.pagar.forEach(p => { if (!empOk(recEmp(p))) return; const c = CALC.pag(p); if (c.st === 'A vencer' || c.st === 'Parcial') { const d = daysBetween(t, p.vencimento); if (d >= 0 && d <= C.alertaConta) push('cp-' + p.id + p.vencimento, 'warn', 'Conta próxima do vencimento', `${p.categoria} · ${p.fornecedor || ''} · ${fmtBRL(c.saldo)} vence ${fmtDate(p.vencimento)}`, `pagar?id=${p.id}`, p.vencimento); } if (c.st === 'Vencido') push('cv-' + p.id, 'err', 'Conta a pagar vencida', `${p.categoria} · ${p.fornecedor || ''} · ${fmtBRL(c.saldo)} venceu ${fmtDate(p.vencimento)}`, `pagar?id=${p.id}`, p.vencimento); });
  S.beneficios.forEach(b => { if (!empOk(recEmp(b))) return; if (!['Concluído', 'Enviado', 'Não aplicável'].includes(b.status) && !b.dataPagamento) { const d = b.vencimento ? daysBetween(t, b.vencimento) : null; if (d === null || d <= C.alertaBenef) push('bn-' + b.id + (b.vencimento || ''), d !== null && d < 0 ? 'err' : 'warn', 'Benefício pendente', `${b.tipo} · ${ctNome(b.contratoId)} · ${fmtComp(b.comp)}${b.vencimento ? ' · venc. ' + fmtDate(b.vencimento) : ''}`, `beneficios?id=${b.id}`, b.vencimento || ''); } });
  S.fgts.forEach(f => { if (!empOk(recEmp(f))) return; if (['Pendente', 'Atrasado'].includes(f.status) || (f.vencimento && f.vencimento < t && !f.dataPagamento && !['Concluído', 'Enviado', 'Não aplicável'].includes(f.status))) push('fg-' + f.id, f.status === 'Atrasado' || (f.vencimento && f.vencimento < t) ? 'err' : 'warn', 'FGTS pendente', `${ctNome(f.contratoId)} · ${f.ano ? MES3[f.mes - 1] + '/' + f.ano : MES3[f.mes - 1] + ' (ano não informado)'}`, `fgts`, f.vencimento || ''); });
  S.certidoes.forEach(c => { if (!empOk(c.empresaId)) return; const k = CALC.cert(c); if (k.dias === null) return; if (k.dias < 0) push('ce-' + c.id + c.validade, 'err', 'Certidão vencida', `${c.tipo} · ${empNome(c.empresaId)} · venceu em ${fmtDate(c.validade)}`, `certidoes?id=${c.id}`, c.validade); else { const lim = (C.alertasCert || []).filter(a => k.dias <= a).sort((a, b) => a - b)[0]; if (lim !== undefined) push('cw-' + c.id + c.validade + lim, k.dias <= 7 ? 'err' : 'warn', 'Certidão próxima do vencimento', `${c.tipo} · ${empNome(c.empresaId)} · vence em ${k.dias} dia(s) (${fmtDate(c.validade)}) · alerta de ${lim} dias`, `certidoes?id=${c.id}`, c.validade); } });
  S.contratos.forEach(c => { if (c.arquivado || !c.dataFim || (!empOk(c.empresaId))) return; const d = daysBetween(t, c.dataFim); if (d >= 0 && d <= C.alertaContrato) push('ct-' + c.id + c.dataFim, 'warn', 'Contrato próximo do encerramento', `${c.nome} encerra em ${fmtDate(c.dataFim)} (${d} dia(s))`, `contratos?id=${c.id}`, c.dataFim); });
  S.planos.forEach(p => { if (!empOk(recEmp(p))) return; if (p.status !== 'Concluído' && p.status !== 'Cancelado' && p.prazo && p.prazo < t) push('pl-' + p.id + p.prazo, 'err', 'Plano de ação atrasado', `${p.oque || p.problema} · resp. ${p.quem || '—'} · prazo ${fmtDate(p.prazo)}`, `planos?id=${p.id}`, p.prazo); });
  if (typeof estCalc === 'function' && can('estoque') && S.produtos.length) {
    estCalc();
    S.produtos.forEach(p => { if (p.status === 'Inativo' || !has(p.minimo)) return; const e = estDe(p.id); if (!e.inv) return; if (e.sit === 'Sem estoque' || e.sit === 'Abaixo do mínimo') push('es-' + p.id + '-' + e.saldo, e.sit === 'Sem estoque' ? 'err' : 'warn', 'Estoque abaixo do mínimo', `${p.codigo ? p.codigo + ' – ' : ''}${p.nome}: saldo ${fmtNum(e.saldo)} ${p.unidade || ''} (mínimo ${fmtNum(p.minimo)}) · comprar ${fmtNum(e.comprar)}`, 'estoque?tab=compras', t); });
    S.epis.forEach(x => { if (x.contratoId && !empOk(recEmp(x))) return; const c = epiCalc(x); if (c.sit === 'Vencido' || c.sit === 'Urgente') push('ep-' + x.id + c.prox, c.sit === 'Vencido' ? 'err' : 'warn', c.sit === 'Vencido' ? 'Troca de EPI vencida' : 'Troca de EPI em até 15 dias', `${x.colaborador} · ${epiNome(x)} · ${ctNome(x.contratoId) || x.posto || ''} · troca em ${fmtDate(c.prox)}`, 'estoque?tab=epis', c.prox); });
  }
  if (typeof exVenc === 'function' && can('exvenc') && S.excolab.length) {
    S.excolab.forEach(c => { if ((c.status || 'Ativo') !== 'Ativo' || !matchEmp(c)) return; const v = exVenc(c); if (v.sit === 'Vencido') push('xv-' + c.id + v.prox, 'err', 'ASO vencido', `${c.nome} · ${ctNome(c.contratoId)} · venceu em ${fmtDate(v.prox)}${exHasOpen(c.id) ? ' (exame em aberto)' : ' · emitir encaminhamento'}`, 'exvenc', v.prox); else if (v.dias !== null && v.dias <= 15) push('xp-' + c.id + v.prox, 'warn', 'ASO vence em até 15 dias', `${c.nome} · ${ctNome(c.contratoId)} · vence em ${fmtDate(v.prox)}`, 'exvenc', v.prox); });
    S.exenc.forEach(e => { if (!matchEmp(e) || e.status === 'Cancelado' || exAssinSt(e) !== 'Pendente') return; const env = ((e.assin || {}).hist || []).filter(h => /Enviado/.test(h.acao)).pop(); push('xa-' + e.id, isGer() ? 'err' : 'warn', isGer() ? 'Encaminhamento aguardando a sua assinatura' : 'Encaminhamento aguardando assinatura do gerente', `${e.numero} · ${exEmpNome(e.empresaId)} · ${exN('excolab', e.colabId)} · ${exN('extipos', e.tipoAsoId)} · gerado em ${fmtDate(e.data)}${env ? ' · enviado a ' + env.para : ' · ainda não enviado por e-mail'}`, 'exenc?assin=1', e.data); });
    S.exenc.forEach(e => { if (!matchEmp(e) || e.status !== 'Emitido' || !e.validade || e.validade >= t || !S.exitens.some(i => i.encId === e.id && EX_OPEN.includes(i.status))) return; push('xe-' + e.id, 'warn', 'Encaminhamento com validade expirada', `${e.numero} · ${exN('excolab', e.colabId)} · válido até ${fmtDate(e.validade)} com exames em aberto`, 'exvenc', e.validade); });
  }
  return out.sort((a, b) => (a.lida - b.lida) || (a.nivel === b.nivel ? 0 : a.nivel === 'err' ? -1 : 1) || String(a.data).localeCompare(String(b.data)));
}
