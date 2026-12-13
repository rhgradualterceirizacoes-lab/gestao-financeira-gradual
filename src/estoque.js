/* ===================== ESTOQUE E COMPRAS ===================== */
/* Estoque único do grupo. Saldo = último inventário (contagem) + movimentações posteriores. */
const EST_TIPOS = [
  { v: 'Entrada (compra/NF)', s: 1 }, { v: 'Devolução ao estoque', s: 1 },
  { v: 'Saída para contrato', s: -1 }, { v: 'Transferência', s: -1 }, { v: 'Descarte', s: -1 }, { v: 'Ajuste (perda/avaria)', s: -1 },
  { v: 'Inventário (contagem)', s: 0 }
];
const EST_INV = 'Inventário (contagem)';
const estSinal = t => (EST_TIPOS.find(x => x.v === t) || { s: 0 }).s;
const EST_CLASSES = ['UNIFORME', 'EPI', 'MATERIAL DE LIMPEZA', 'MATERIAL DE ESCRITÓRIO', 'SINALIZAÇÃO', 'EQUIPAMENTO'];
const EST_PERIOD = ['Sob demanda', 'Uso único', '30 dias – Mensal', '90 dias – Trimestral', '180 dias – Semestral', '365 dias – Anual', '730 dias – Bienal', '1095 dias – Trienal', '1825 dias – Quinquenal'];
const periodDias = t => { const m = String(t || '').match(/(\d+)\s*dias?/i); return m ? +m[1] : null; };
const prod = id => S.produtos.find(p => p.id === id);
const prodNome = id => { const p = prod(id); return p ? (p.codigo ? p.codigo + ' – ' : '') + (p.nome || '(sem nome)') : ''; };
const prodOpts = () => S.produtos.filter(p => p.status !== 'Inativo').slice().sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR')).map(p => ({ v: p.id, l: (p.nome || '(sem nome)') + (p.codigo ? ' · ' + p.codigo : '') + (p.unidade ? ' (' + p.unidade + ')' : '') }));
const ordMov = m => (m.data || '') + '|' + String(m.criadoEm || 0).padStart(15, '0');

let EST = null; // cache de saldos por render
function estCalc() {
  const map = new Map();
  S.produtos.forEach(p => map.set(p.id, { saldo: 0, ent: 0, sai: 0, inv: null, movs: 0 }));
  S.estmov.slice().sort((a, b) => ordMov(a) < ordMov(b) ? -1 : 1).forEach(m => {
    const x = map.get(m.produtoId); if (!x) return; const q = num(m.qtd); x.movs++;
    if (m.tipo === EST_INV) { x.saldo = q; x.inv = m; x.ent = 0; x.sai = 0; return; }
    const s = estSinal(m.tipo); x.saldo += s * q; if (s > 0) x.ent += q; else if (s < 0) x.sai += q;
  });
  map.forEach((x, id) => {
    const p = prod(id) || {}; const min = has(p.minimo) ? num(p.minimo) : null;
    x.valor = round2(Math.max(0, x.saldo) * num(p.valorUnit));
    x.sit = !x.inv ? 'Sem inventário' : x.saldo <= 0 ? 'Sem estoque' : min !== null && x.saldo < min ? 'Abaixo do mínimo' : 'OK';
    x.comprar = x.inv && min !== null && x.saldo < min ? round2(min - Math.max(0, x.saldo)) : 0;
  });
  EST = map; return map;
}
const estDe = id => (EST || estCalc()).get(id) || { saldo: 0, ent: 0, sai: 0, inv: null, valor: 0, sit: 'Sem inventário', comprar: 0 };
const movValor = m => round2(num(m.qtd) * num(has(m.valorUnit) ? m.valorUnit : (prod(m.produtoId) || {}).valorUnit));
const movDestino = m => ctNome(m.contratoId) || m.destino || '';
/* EPIs por colaborador — periodicidades padrão contam em meses (90 dias = 3 meses), como na planilha */
const PER_MESES = { 30: 1, 60: 2, 90: 3, 120: 4, 180: 6, 365: 12, 730: 24, 1095: 36, 1460: 48, 1825: 60 };
function somaPeriodo(iso, dias) { const mm = PER_MESES[dias]; if (!mm) return addDays(iso, dias); const d = parseDate(iso); const dia = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + mm); const ult = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(dia, ult)); return isoLocal(d); }
function epiCalc(e) {
  const p = prod(e.produtoId) || {};
  const per = has(e.periodicidadeDias) ? num(e.periodicidadeDias) : periodDias(p.periodicidade);
  const prox = e.dataEntrega && per ? somaPeriodo(e.dataEntrega, per) : '';
  const dias = prox ? daysBetween(today(), prox) : null;
  const chave = norm(e.colaborador || '') + '|' + (e.produtoId || norm(e.produtoTxt || ''));
  const novo = S.epis.some(x => x !== e && norm(x.colaborador || '') + '|' + (x.produtoId || norm(x.produtoTxt || '')) === chave && (x.dataEntrega || '') > (e.dataEntrega || ''));
  const sit = novo ? 'Substituída' : dias === null ? 'Sem prazo' : dias < 0 ? 'Vencido' : dias <= 15 ? 'Urgente' : dias <= 30 ? 'Atenção' : 'OK';
  return { per, prox, dias, sit };
}
const epiNome = e => prodNome(e.produtoId) || e.produtoTxt || '';
const estCatPagar = classe => { const c = catsPagar(); const n = IMP.normI(classe || ''); const tenta = rx => c.find(x => rx.test(IMP.normI(x))); return (/UNIFORME/.test(n) && tenta(/UNIFORME/)) || (/EPI/.test(n) && (tenta(/\bEPI/) || tenta(/UNIFORME/))) || (/LIMPEZA/.test(n) && tenta(/LIMPEZA/)) || (/ESCRIT/.test(n) && (tenta(/ESCRIT/) || tenta(/ADMINISTRAT/))) || (/EQUIP/.test(n) && tenta(/EQUIPAMENTO/)) || tenta(/^FORNECEDORES$/) || 'Fornecedores'; };

/* ---------- Cadastros (CRUD genérico) ---------- */
const prodCol = { k: 'produtoId', l: 'Produto', f: r => esc(prodNome(r.produtoId) || r.produtoTxt || '—'), v: r => prodNome(r.produtoId) || r.produtoTxt || '', x: r => prodNome(r.produtoId) || r.produtoTxt || '' };
Object.assign(MODS, {
  produtos: {
    titulo: 'Produtos do estoque', store: 'produtos', icon: 'package', noComp: true, grupo: true, novo: 'Novo produto',
    fields: [
      { k: 'codigo', l: 'Código', w: 'w3' }, { k: 'nome', l: 'Nome do produto', req: true, w: 'w6' }, { k: 'classe', l: 'Classe / categoria', t: 'select', opts: () => [...new Set(EST_CLASSES.concat(S.produtos.map(p => p.classe).filter(Boolean)))], w: 'w3' },
      { k: 'unidade', l: 'Unidade', t: 'select', opts: () => [...new Set(['UN', 'PAR', 'CX', 'PCT', 'KG', 'L', 'M'].concat(S.produtos.map(p => p.unidade).filter(Boolean)))], def: 'UN', w: 'w3' },
      { k: 'minimo', l: 'Estoque mínimo', t: 'number', min: 0, w: 'w3' }, { k: 'valorUnit', l: 'Valor unitário (R$)', t: 'money', min: 0, w: 'w3' }, { k: 'status', l: 'Status', t: 'select', opts: ['Ativo', 'Inativo'], def: 'Ativo', w: 'w3' },
      { k: 'periodicidade', l: 'Periodicidade de troca', t: 'select', opts: () => [...new Set(EST_PERIOD.concat(S.produtos.map(p => p.periodicidade).filter(Boolean)))], w: 'w4' }, { k: 'garantia', l: 'Prazo de garantia (dias)', w: 'w4' }, { k: 'fornecedor', l: 'Fornecedor', t: 'forn', w: 'w4' },
      { k: 'obs', l: 'Observações', t: 'textarea', w: 'w12' }
    ],
    cols: [{ k: 'codigo', l: 'Código', f: r => esc(r.codigo || '—') + (r.codigosAlt && r.codigosAlt.length ? `<div class="small muted">também ${esc(r.codigosAlt.join(', '))}</div>` : '') }, { k: 'nome', l: 'Produto', f: r => esc(r.nome || '(sem nome)') }, { k: 'classe', l: 'Classe' }, { k: 'unidade', l: 'UN' },
      { k: 'saldo', l: 'Saldo', num: true, f: r => { const e = estDe(r.id); return e.inv || e.movs ? fmtNum(e.saldo) : '<span class="muted">—</span>'; }, v: r => estDe(r.id).saldo, x: r => estDe(r.id).saldo },
      { k: 'minimo', l: 'Mínimo', num: true, f: r => has(r.minimo) ? fmtNum(r.minimo) : '—', v: r => num(r.minimo) }, mCol('valorUnit', 'Valor unit.'), mCol('vest', 'Valor em estoque', r => estDe(r.id).valor),
      stCol('sit', 'Situação', r => estDe(r.id).sit), { k: 'periodicidade', l: 'Troca', f: r => esc(r.periodicidade || '—') }, { k: 'fornecedor', l: 'Fornecedor' }, stCol('status', 'Status', r => r.status || 'Ativo')],
    foot: { vest: sumFoot(r => estDe(r.id).valor) },
    filtros: [{ k: 'classe', l: 'Classe', opts: () => [...new Set(S.produtos.map(p => p.classe).filter(Boolean))].sort(), get: r => r.classe }, { k: 'sit', l: 'Situação', opts: ['OK', 'Abaixo do mínimo', 'Sem estoque', 'Sem inventário'], get: r => estDe(r.id).sit }, { k: 'status', l: 'Status', opts: ['Ativo', 'Inativo'], get: r => r.status || 'Ativo' }],
    defSort: { k: 'nome', d: 1 },
    beforeSave: o => { o.nome = String(o.nome || '').trim(); o.codigo = String(o.codigo || '').trim().toUpperCase(); },
    kpis: rows => { const e = rows.map(r => estDe(r.id)); return [['Produtos', rows.length, 'package', 'var(--navy)'], ['Valor em estoque', fmtBRL(sum(e, 'valor')), 'coins', 'var(--verde)'], ['Abaixo do mínimo', e.filter(x => x.sit === 'Abaixo do mínimo').length, 'alert-triangle', 'var(--warn)'], ['Sem estoque', e.filter(x => x.sit === 'Sem estoque').length, 'package-x', 'var(--err)'], ['Sem inventário', e.filter(x => x.sit === 'Sem inventário').length, 'clipboard-list', 'var(--cinza)']]; }
  },
  estmov: {
    titulo: 'Movimentações de estoque', store: 'estmov', icon: 'arrow-left-right', noComp: true, grupo: true, novo: 'Nova movimentação',
    fields: [
      { k: 'data', l: 'Data', t: 'date', req: true, def: () => today(), w: 'w3' }, { k: 'tipo', l: 'Tipo', t: 'select', req: true, opts: EST_TIPOS.map(t => t.v), def: 'Saída para contrato', w: 'w4' }, { k: 'doc', l: 'Nº NF / documento', w: 'w5' },
      { k: 'produtoId', l: 'Produto', t: 'select', req: true, opts: prodOpts, w: 'w8' }, { k: 'qtd', l: 'Quantidade', t: 'number', req: true, min: 0, w: 'w2' }, { k: 'valorUnit', l: 'Valor unit. (R$)', t: 'money', min: 0, w: 'w2' },
      { k: 'contratoId', l: 'Contrato / posto de destino', t: 'contrato', blank: '— Nenhum —', w: 'w6' }, { k: 'destino', l: 'Outro destino / origem (departamento, fornecedor…)', w: 'w6' },
      { k: 'fornecedor', l: 'Fornecedor (entradas)', t: 'forn', w: 'w4' }, { k: 'responsavel', l: 'Responsável', t: 'resp', w: 'w4' }, { k: 'colaborador', l: 'Colaborador que recebeu', w: 'w4' },
      { k: 'obs', l: 'Observações', t: 'textarea', w: 'w12' }
    ],
    cols: [dCol('data', 'Data'), { k: 'tipo', l: 'Tipo', f: r => `<span class="tag ${estSinal(r.tipo) > 0 ? 'ok' : estSinal(r.tipo) < 0 ? 'warn' : 'info'}">${esc(r.tipo)}</span>` }, { k: 'doc', l: 'NF / doc.' }, prodCol,
      { k: 'qtd', l: 'Qtd', num: true, f: r => (r.tipo === EST_INV ? '= ' : estSinal(r.tipo) > 0 ? '+' : '−') + fmtNum(r.qtd), v: r => num(r.qtd) * (estSinal(r.tipo) || 1), x: r => num(r.qtd) * (estSinal(r.tipo) || 1) },
      { k: 'un', l: 'UN', f: r => esc((prod(r.produtoId) || {}).unidade || ''), v: r => (prod(r.produtoId) || {}).unidade || '' }, mCol('vt', 'Valor', movValor),
      { k: 'dest', l: 'Destino / origem', f: r => esc(movDestino(r) || (r.fornecedor ? 'Fornecedor ' + r.fornecedor : '—')), v: r => movDestino(r) || r.fornecedor || '' }, { k: 'responsavel', l: 'Responsável' }, { k: 'colaborador', l: 'Colaborador' }],
    foot: { vt: sumFoot(r => r.tipo === EST_INV ? 0 : movValor(r)) },
    filtros: [{ k: 'tipo', l: 'Tipo', opts: EST_TIPOS.map(t => t.v), get: r => r.tipo }, { k: 'mes', l: 'Mês', opts: () => [...new Set(S.estmov.map(m => (m.data || '').slice(0, 7)).filter(Boolean))].sort().reverse().map(c => ({ v: c, l: fmtComp(c) })), get: r => (r.data || '').slice(0, 7) }, { k: 'classe', l: 'Classe', opts: () => [...new Set(S.produtos.map(p => p.classe).filter(Boolean))].sort(), get: r => (prod(r.produtoId) || {}).classe }],
    defSort: { k: 'data', d: -1 },
    afterRender: m => { const p = $('[name=produtoId]', m.el), v = $('[name=valorUnit]', m.el); if (p && v) p.addEventListener('change', () => { const x = prod(p.value); if (x && !v.value && has(x.valorUnit)) v.value = maskMoneyStr(x.valorUnit); }); },
    beforeSave: (o, r) => { if (!has(o.valorUnit)) o.valorUnit = (prod(o.produtoId) || {}).valorUnit ?? null; if (estSinal(o.tipo) < 0 && o.produtoId) { const e = estDe(o.produtoId); const atual = r.id && r.produtoId === o.produtoId && estSinal(r.tipo) < 0 ? num(r.qtd) : 0; if ((e.inv || e.movs) && num(o.qtd) > e.saldo + atual) toast(`Atenção: a saída (${fmtNum(o.qtd)}) é maior que o saldo atual (${fmtNum(e.saldo + atual)}). Confira ou faça o inventário.`, 'warn', 7000); } if (o.fornecedor) addForn(o.fornecedor); },
    kpis: rows => { const ent = rows.filter(r => estSinal(r.tipo) > 0), sai = rows.filter(r => estSinal(r.tipo) < 0); return [['Movimentações', rows.length, 'arrow-left-right', 'var(--navy)'], ['Entradas', fmtBRL(sum(ent, movValor)), 'arrow-down-to-line', 'var(--ok)'], ['Saídas', fmtBRL(sum(sai, movValor)), 'arrow-up-from-line', 'var(--warn)'], ['Inventários', rows.filter(r => r.tipo === EST_INV).length, 'clipboard-list', 'var(--cinza)']]; }
  },
  epis: {
    titulo: 'Controle de EPIs e uniformes', store: 'epis', icon: 'hard-hat', noComp: true, grupo: true, novo: 'Registrar entrega',
    fields: [
      { k: 'colaborador', l: 'Colaborador', req: true, w: 'w6' }, { k: 'matricula', l: 'Matrícula', w: 'w3' }, { k: 'dataEntrega', l: 'Data da entrega', t: 'date', req: true, def: () => today(), w: 'w3' },
      { k: 'contratoId', l: 'Contrato / posto', t: 'contrato', blank: '— Não vinculado —', w: 'w6' }, { k: 'posto', l: 'Posto (texto, se não vinculado)', w: 'w6' },
      { k: 'produtoId', l: 'EPI / uniforme', t: 'select', opts: prodOpts, w: 'w6' }, { k: 'qtd', l: 'Quantidade', t: 'number', min: 0, def: 1, w: 'w2' }, { k: 'periodicidadeDias', l: 'Troca a cada (dias)', t: 'number', min: 0, w: 'w2' }, { k: 'termo', l: 'Termo assinado', t: 'checkbox', cl: 'Sim', w: 'w2' },
      { k: 'baixar', l: 'Estoque', t: 'checkbox', cl: 'Baixar do estoque (gera saída para o contrato)', def: true, novoOnly: true, w: 'w12' },
      { k: 'obs', l: 'Observações', t: 'textarea', w: 'w12' }
    ],
    cols: [{ k: 'colaborador', l: 'Colaborador' }, { k: 'matricula', l: 'Matrícula' }, { k: 'posto', l: 'Contrato / posto', f: r => esc(ctNome(r.contratoId) || r.posto || '—'), v: r => ctNome(r.contratoId) || r.posto || '' }, { k: 'epi', l: 'EPI / uniforme', f: r => esc(epiNome(r) || '—'), v: epiNome },
      dCol('dataEntrega', 'Entrega'), { k: 'prox', l: 'Próxima troca', f: r => fmtDate(epiCalc(r).prox), v: r => epiCalc(r).prox || '9999' },
      { k: 'dias', l: 'Dias restantes', num: true, f: r => { const d = epiCalc(r).dias; return d === null ? '—' : d < 0 ? `<span style="color:var(--err)">${d}</span>` : d; }, v: r => { const d = epiCalc(r).dias; return d === null ? 99999 : d; } },
      { k: 'qtd', l: 'Qtd', num: true }, { k: 'termo', l: 'Termo', f: r => r.termo ? '<span class="tag ok">Assinado</span>' : '<span class="tag warn">Pendente</span>', v: r => r.termo ? 1 : 0, x: r => r.termo ? 'Assinado' : 'Pendente' }, stCol('sit', 'Situação', r => epiCalc(r).sit)],
    filtros: [{ k: 'sit', l: 'Situação', opts: ['OK', 'Atenção', 'Urgente', 'Vencido', 'Sem prazo', 'Substituída'], get: r => epiCalc(r).sit }, { k: 'termo', l: 'Termo', opts: ['Assinado', 'Pendente'], get: r => r.termo ? 'Assinado' : 'Pendente' }],
    defSort: { k: 'dias', d: 1 },
    afterRender: m => { const p = $('[name=produtoId]', m.el), d = $('[name=periodicidadeDias]', m.el); if (p && d) p.addEventListener('change', () => { const x = prod(p.value); if (x && !d.value) { const n = periodDias(x.periodicidade); if (n) d.value = n; } }); },
    customSave: async (o, r) => {
      const isNew = !r.id; const baixar = o.baixar; delete o.baixar;
      if (!has(o.periodicidadeDias) && o.produtoId) o.periodicidadeDias = periodDias((prod(o.produtoId) || {}).periodicidade);
      Object.assign(r, o); await save('epis', r, { desc: `Entrega de EPI: ${r.colaborador} · ${epiNome(r)}` });
      if (isNew && baixar && r.produtoId) { const m = { data: r.dataEntrega, tipo: 'Saída para contrato', produtoId: r.produtoId, qtd: num(r.qtd) || 1, valorUnit: (prod(r.produtoId) || {}).valorUnit ?? null, contratoId: r.contratoId || '', destino: r.contratoId ? '' : (r.posto || ''), colaborador: r.colaborador, obs: 'Entrega de EPI/uniforme ao colaborador', epiId: r.id }; await save('estmov', m, { desc: `Saída de estoque (entrega de EPI): ${prodNome(m.produtoId)} → ${r.colaborador}` }); r.movId = m.id; await save('epis', r, { silent: true }); }
    },
    kpis: rows => { const c = rows.map(epiCalc).filter(x => x.sit !== 'Substituída'); return [['Entregas vigentes', c.length, 'hard-hat', 'var(--navy)'], ['Vencidas', c.filter(x => x.sit === 'Vencido').length, 'alert-octagon', 'var(--err)'], ['Urgente (≤15 dias)', c.filter(x => x.sit === 'Urgente').length, 'alarm-clock', 'var(--err)'], ['Atenção (≤30 dias)', c.filter(x => x.sit === 'Atenção').length, 'clock', 'var(--warn)'], ['Termos pendentes', rows.filter(r => !r.termo).length, 'file-signature', 'var(--warn)']]; }
  }
});
async function addForn(n) { n = String(n || '').trim(); if (!n) return; const c = cfg(); c.fornecedores = c.fornecedores || []; if (!c.fornecedores.some(f => norm(typeof f === 'string' ? f : (f.nome || f.chave || '')) === norm(n))) { c.fornecedores.push(n); await save('config', c, { silent: true }); } }

/* ---------- Tela principal ---------- */
const EST_TABS = [['painel', 'Painel', 'layout-dashboard'], ['saldo', 'Saldo e produtos', 'package'], ['mov', 'Movimentações', 'arrow-left-right'], ['compras', 'Compras e NFs', 'shopping-cart'], ['epis', 'Controle de EPIs', 'hard-hat'], ['inventario', 'Inventário', 'clipboard-list']];
V.estoque = host => {
  estCalc();
  const tab = EST_TABS.some(t => t[0] === UI.qs.tab) ? UI.qs.tab : 'painel';
  host.innerHTML = `<div class="tabs">${EST_TABS.map(([k, l, ic]) => `<button class="${tab === k ? 'on' : ''}" data-go="estoque?tab=${k}">${icon(ic)} ${l}</button>`).join('')}</div><div id="esth"></div>`;
  const h = $('#esth', host);
  if (!S.produtos.length && tab !== 'inventario') h.innerHTML = `<div class="card" style="margin-bottom:14px;border-left:4px solid var(--warn)"><b>Nenhum produto cadastrado.</b> Importe a planilha de estoque em <a href="#/importacao">Configurações › Importação</a> ou cadastre os produtos em <a href="#/estoque?tab=saldo">Saldo e produtos</a>.</div><div id="esth2"></div>`;
  const alvo = $('#esth2', h) || h;
  if (tab === 'painel') return estPainel(alvo);
  if (tab === 'saldo') return crudView('produtos', alvo);
  if (tab === 'mov') return crudView('estmov', alvo);
  if (tab === 'epis') return crudView('epis', alvo);
  if (tab === 'compras') return estCompras(alvo);
  if (tab === 'inventario') return estInventario(alvo);
};
function estPainel(h) {
  const prods = S.produtos.filter(p => p.status !== 'Inativo'); const e = prods.map(p => Object.assign({ p }, estDe(p.id)));
  const c = UI.comp && /^\d{4}-\d{2}$/.test(UI.comp) ? UI.comp : curComp();
  const saidasMes = S.estmov.filter(m => estSinal(m.tipo) < 0 && (m.data || '').slice(0, 7) === c && (!m.contratoId || matchEmp(m)));
  const epis = S.epis.map(x => Object.assign({ x }, epiCalc(x))).filter(x => x.sit !== 'Substituída' && (!x.x.contratoId || matchEmp(x.x)));
  const porClasse = {}; e.forEach(x => { const k = x.p.classe || 'Sem classe'; const o = porClasse[k] = porClasse[k] || { itens: 0, saldo: 0, crit: 0, valor: 0 }; o.itens++; o.saldo += Math.max(0, x.saldo); if (['Abaixo do mínimo', 'Sem estoque'].includes(x.sit) && has(x.p.minimo)) o.crit++; o.valor += x.valor; });
  const porCt = {}; saidasMes.forEach(m => { const k = movDestino(m) || 'Sem destino'; const o = porCt[k] = porCt[k] || { q: 0, v: 0, n: 0 }; o.q += num(m.qtd); o.v += movValor(m); o.n++; });
  const ult = S.estmov.filter(m => m.tipo !== EST_INV).slice().sort((a, b) => ordMov(a) < ordMov(b) ? 1 : -1).slice(0, 10);
  const semInv = e.filter(x => !x.inv).length;
  h.insertAdjacentHTML('beforeend', `${semInv && S.produtos.length ? `<div class="card" style="margin-bottom:14px;border-left:4px solid var(--info,#1D4C86)">${icon('clipboard-list')} <b>${semInv} produto(s) ainda sem inventário.</b> O saldo só fica confiável depois da contagem inicial. <button class="btn sm p" data-go="estoque?tab=inventario">Fazer inventário</button></div>` : ''}
  <div class="kpis" style="margin-bottom:14px">${kpiHTML([['Produtos ativos', prods.length, 'package', 'var(--navy)', '', 'estoque?tab=saldo'], ['Valor em estoque', fmtBRL(sum(e, 'valor')), 'coins', 'var(--verde)', 'itens com inventário', 'estoque?tab=saldo'], ['Abaixo do mínimo', e.filter(x => ['Abaixo do mínimo', 'Sem estoque'].includes(x.sit) && has(x.p.minimo)).length, 'alert-triangle', 'var(--warn)', 'itens inventariados', 'estoque?tab=compras'], ['Saídas em ' + fmtComp(c), fmtBRL(sum(saidasMes, movValor)), 'arrow-up-from-line', 'var(--cinza)', saidasMes.length + ' movimentação(ões)', 'estoque?tab=mov'], ['EPIs vencidos', epis.filter(x => x.sit === 'Vencido').length, 'alert-octagon', 'var(--err)', '', 'estoque?tab=epis'], ['EPIs a trocar (30 dias)', epis.filter(x => ['Urgente', 'Atenção'].includes(x.sit)).length, 'clock', 'var(--warn)', '', 'estoque?tab=epis']])}</div>
  <div class="grid g2"><div class="card"><h3>${icon('layers')} Estoque por classe</h3><div class="tw"><table class="t"><thead><tr><th>Classe</th><th class="num">Itens</th><th class="num">Saldo</th><th class="num">Críticos</th><th class="num">Valor</th></tr></thead><tbody>${Object.entries(porClasse).sort().map(([k, o]) => `<tr><td>${esc(k)}</td><td class="num">${o.itens}</td><td class="num">${fmtNum(o.saldo)}</td><td class="num">${o.crit ? `<span style="color:var(--warn)">${o.crit}</span>` : 0}</td><td class="num">${fmtBRL(o.valor)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Sem produtos.</td></tr>'}</tbody><tfoot><tr><td><b>Total</b></td><td class="num">${prods.length}</td><td class="num">${fmtNum(sum(Object.values(porClasse), 'saldo'))}</td><td class="num">${sum(Object.values(porClasse), 'crit')}</td><td class="num"><b>${fmtBRL(sum(e, 'valor'))}</b></td></tr></tfoot></table></div></div>
  <div class="card"><h3>${icon('building')} Consumo por contrato — ${fmtComp(c)}</h3><div class="tw"><table class="t"><thead><tr><th>Contrato / destino</th><th class="num">Saídas</th><th class="num">Quantidade</th><th class="num">Valor</th></tr></thead><tbody>${Object.entries(porCt).sort((a, b) => b[1].v - a[1].v).map(([k, o]) => `<tr><td>${esc(k)}</td><td class="num">${o.n}</td><td class="num">${fmtNum(o.q)}</td><td class="num">${fmtBRL(o.v)}</td></tr>`).join('') || `<tr><td colspan="4" class="muted">Nenhuma saída em ${fmtComp(c)}. Troque a competência no topo para ver outros meses.</td></tr>`}</tbody></table></div></div>
  <div class="card"><h3>${icon('history')} Últimas movimentações</h3><div class="tw"><table class="t"><thead><tr><th>Data</th><th>Tipo</th><th>Produto</th><th class="num">Qtd</th><th>Destino</th></tr></thead><tbody>${ult.map(m => `<tr><td>${fmtDate(m.data)}</td><td class="small">${esc(m.tipo)}</td><td class="small">${esc(prodNome(m.produtoId))}</td><td class="num">${fmtNum(m.qtd)}</td><td class="small">${esc(movDestino(m) || m.fornecedor || '—')}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Nenhuma movimentação.</td></tr>'}</tbody></table></div></div>
  <div class="card"><h3>${icon('hard-hat')} EPIs e uniformes a trocar</h3><div class="tw"><table class="t"><thead><tr><th>Colaborador</th><th>Item</th><th>Posto</th><th>Próx. troca</th><th>Situação</th></tr></thead><tbody>${epis.filter(x => ['Vencido', 'Urgente', 'Atenção'].includes(x.sit)).sort((a, b) => a.dias - b.dias).slice(0, 12).map(x => `<tr><td>${esc(x.x.colaborador)}</td><td class="small">${esc(epiNome(x.x))}</td><td class="small">${esc(ctNome(x.x.contratoId) || x.x.posto || '—')}</td><td>${fmtDate(x.prox)}</td><td>${tag(x.sit)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Nenhuma troca vencida ou nos próximos 30 dias.</td></tr>'}</tbody></table></div></div></div>`);
  refreshIcons(h); bindKpiGo(h);
}
/* Compras: notas fiscais de entrada (agrupadas) e sugestão de compra */
const nfChave = m => [m.data || '', norm(m.doc || ''), norm(m.fornecedor || m.destino || '')].join('|');
function estCompras(h) {
  const ents = S.estmov.filter(m => m.tipo === 'Entrada (compra/NF)');
  const g = {}; ents.forEach(m => { const k = nfChave(m); const o = g[k] = g[k] || { id: k, data: m.data, doc: m.doc, forn: m.fornecedor || m.destino || '', itens: [], valor: 0 }; o.itens.push(m); o.valor += movValor(m); });
  const nfs = Object.values(g).map(o => Object.assign(o, { valor: round2(o.valor), conta: S.pagar.find(p => p.estNF === o.id) }));
  const sug = S.produtos.filter(p => p.status !== 'Inativo' && has(p.minimo)).map(p => Object.assign({ id: p.id, p }, estDe(p.id))).filter(x => x.comprar > 0);
  h.insertAdjacentHTML('beforeend', `<div class="toolbar"><b>${icon('receipt')} Notas fiscais de compra</b><span class="sp"></span><button class="btn p" id="nfnew">${icon('plus')} Lançar NF de compra</button></div><div id="nftb"></div>
  <div class="toolbar" style="margin-top:18px"><b>${icon('shopping-cart')} Sugestão de compra</b><span class="small muted">produtos já inventariados cujo saldo está abaixo do estoque mínimo</span><span class="sp"></span><button class="btn sm" id="sugx">${icon('file-spreadsheet')} Exportar</button></div><div id="sugtb"></div>`);
  renderTable($('#nftb', h), { id: 'tb_estnf', rows: nfs, defSort: { k: 'data', d: -1 }, cols: [dCol('data', 'Data'), { k: 'doc', l: 'Nº NF', f: r => esc(r.doc || '—') }, { k: 'forn', l: 'Fornecedor' }, { k: 'n', l: 'Itens', num: true, f: r => r.itens.length, v: r => r.itens.length }, mCol('valor', 'Valor total'),
    { k: 'conta', l: 'Contas a Pagar', f: r => r.conta ? `<span class="tag ok">Lançada · ${fmtBRL(r.conta.valor)}</span>` : '<span class="tag">Não lançada</span>', v: r => r.conta ? 1 : 0 }],
    foot: { valor: sumFoot('valor') }, actions: r => `<button class="btn sm" data-act="ver" title="Itens">${icon('list')}</button>${r.conta ? `<button class="btn sm" data-act="cp" title="Ver conta a pagar">${icon('receipt')}</button>` : `<button class="btn sm p" data-act="gcp" title="Gerar conta a pagar">${icon('receipt')} Gerar conta a pagar</button>`}`,
    bind: t => t.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; const r = nfs.find(x => x.id === b.closest('tr').dataset.id); if (!r) return;
      if (b.dataset.act === 'ver') modal({ title: `NF ${esc(r.doc || 's/ nº')} — ${esc(r.forn)}`, size: 'lg', ic: 'receipt', body: `<div class="tw"><table class="t"><thead><tr><th>Produto</th><th class="num">Qtd</th><th class="num">Valor unit.</th><th class="num">Total</th></tr></thead><tbody>${r.itens.map(m => `<tr><td>${esc(prodNome(m.produtoId))}</td><td class="num">${fmtNum(m.qtd)}</td><td class="num">${fmtBRL(m.valorUnit)}</td><td class="num">${fmtBRL(movValor(m))}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="3"><b>Total</b></td><td class="num"><b>${fmtBRL(r.valor)}</b></td></tr></tfoot></table></div>` });
      else if (b.dataset.act === 'cp') go('pagar?id=' + r.conta.id);
      else gerarContaNF(r); }) });
  renderTable($('#sugtb', h), { id: 'tb_estsug', rows: sug, defSort: { k: 'v', d: -1 }, cols: [{ k: 'cod', l: 'Código', f: r => esc(r.p.codigo || '—'), v: r => r.p.codigo || '' }, { k: 'nome', l: 'Produto', f: r => esc(r.p.nome), v: r => r.p.nome }, { k: 'un', l: 'UN', f: r => esc(r.p.unidade || ''), v: r => r.p.unidade || '' }, { k: 'saldo', l: 'Saldo', num: true, f: r => fmtNum(r.saldo), v: r => r.saldo }, { k: 'min', l: 'Mínimo', num: true, f: r => fmtNum(r.p.minimo), v: r => num(r.p.minimo) }, { k: 'q', l: 'Comprar', num: true, f: r => `<b>${fmtNum(r.comprar)}</b>`, v: r => r.comprar }, mCol('vu', 'Valor unit.', r => r.p.valorUnit), mCol('v', 'Valor estimado', r => round2(r.comprar * num(r.p.valorUnit))), { k: 'forn', l: 'Fornecedor', f: r => esc(r.p.fornecedor || '—'), v: r => r.p.fornecedor || '' }],
    foot: { v: sumFoot(r => round2(r.comprar * num(r.p.valorUnit))) }, empty: 'Nenhum produto abaixo do mínimo (entre os que já têm inventário).' });
  $('#sugx', h).onclick = () => exportData({ fmt: 'xlsx', title: 'Sugestão de compra', cols: [{ l: 'Código', k: 'c' }, { l: 'Produto', k: 'n' }, { l: 'UN', k: 'u' }, { l: 'Saldo', k: 's' }, { l: 'Mínimo', k: 'm' }, { l: 'Comprar', k: 'q' }, { l: 'Valor unit.', k: 'vu' }, { l: 'Valor estimado', k: 'v' }, { l: 'Fornecedor', k: 'f' }], rows: sug.map(x => ({ c: x.p.codigo || '', n: x.p.nome, u: x.p.unidade || '', s: x.saldo, m: num(x.p.minimo), q: x.comprar, vu: round2(num(x.p.valorUnit)), v: round2(x.comprar * num(x.p.valorUnit)), f: x.p.fornecedor || '' })) });
  $('#nfnew', h).onclick = () => nfCompraDlg();
  refreshIcons(h);
}
function gerarContaNF(r) {
  const classes = {}; r.itens.forEach(m => { const c = (prod(m.produtoId) || {}).classe || ''; classes[c] = (classes[c] || 0) + movValor(m); });
  const cl = Object.entries(classes).sort((a, b) => b[1] - a[1])[0];
  editRec('pagar', { empresaId: empDef(), fornecedor: r.forn || '', categoria: estCatPagar(cl ? cl[0] : ''), comp: (r.data || today()).slice(0, 7), descricao: `Compra de estoque — NF ${r.doc || 's/ nº'} (${r.itens.length} item(ns))`, valor: r.valor, emissao: r.data || '', numDoc: r.doc || '', estNF: r.id, obs: 'Gerada a partir do Estoque e Compras' });
}
function nfCompraDlg() {
  let itens = [{ produtoId: '', qtd: '', valorUnit: '' }];
  const linhas = () => itens.map((it, i) => `<tr><td><select data-ip="${i}" style="min-width:260px"><option value="">Selecione…</option>${optList(prodOpts(), it.produtoId)}</select></td><td><input data-iq="${i}" type="number" min="0" step="any" style="width:90px" value="${esc(it.qtd)}"></td><td><input data-iv="${i}" data-money inputmode="decimal" style="width:110px" value="${esc(it.valorUnit === '' ? '' : maskMoneyStr(it.valorUnit))}"></td><td class="num" data-it="${i}">${fmtBRL(num(it.qtd) * num(it.valorUnit))}</td><td><button class="btn sm" data-irm="${i}" ${itens.length < 2 ? 'disabled' : ''}>${icon('x')}</button></td></tr>`).join('');
  const m = modal({ title: 'Lançar NF de compra (entrada no estoque)', size: 'lg', ic: 'receipt', body: `<div class="fg"><div class="w3"><label>Data da NF *</label><input type="date" id="nfd" value="${today()}"></div><div class="w3"><label>Nº da NF</label><input id="nfn"></div><div class="w6"><label>Fornecedor *</label><input id="nff" list="dl_forn2"></div></div><datalist id="dl_forn2">${[...new Set((cfg().fornecedores || []).map(f => typeof f === 'string' ? f : (f.cliente || f.nome || f.chave || '')).concat(S.produtos.map(p => p.fornecedor)).filter(Boolean))].map(f => `<option value="${esc(f)}">`).join('')}</datalist>
    <div class="tw" style="margin-top:10px"><table class="t"><thead><tr><th>Produto</th><th>Qtd</th><th>Valor unit.</th><th class="num">Total</th><th></th></tr></thead><tbody id="nfit"></tbody><tfoot><tr><td colspan="3"><button class="btn sm" id="nfadd">${icon('plus')} Adicionar item</button></td><td class="num"><b id="nftot"></b></td><td></td></tr></tfoot></table></div>
    <p class="small muted">Ao salvar, cada item entra no estoque. Em seguida o sistema pergunta se deve gerar a conta a pagar.</p>`, foot: `<button class="btn" data-x>Cancelar</button><button class="btn p" id="nfok">${icon('save')} Salvar NF</button>` });
  const tot = () => { $('#nftot', m.el).textContent = fmtBRL(sum(itens, it => num(it.qtd) * num(it.valorUnit))); };
  const draw = () => { $('#nfit', m.el).innerHTML = linhas(); bindMasks(m.el); refreshIcons(m.el); tot();
    $$('[data-ip]', m.el).forEach(s => s.onchange = () => { const i = +s.dataset.ip; itens[i].produtoId = s.value; const p = prod(s.value); if (p && itens[i].valorUnit === '' && has(p.valorUnit)) { itens[i].valorUnit = num(p.valorUnit); draw(); } });
    $$('[data-iq]', m.el).forEach(s => s.oninput = () => { const i = +s.dataset.iq; itens[i].qtd = s.value; $(`[data-it="${i}"]`, m.el).textContent = fmtBRL(num(itens[i].qtd) * num(itens[i].valorUnit)); tot(); });
    $$('[data-iv]', m.el).forEach(s => s.oninput = () => { const i = +s.dataset.iv; itens[i].valorUnit = parseMoney(s.value) ?? ''; $(`[data-it="${i}"]`, m.el).textContent = fmtBRL(num(itens[i].qtd) * num(itens[i].valorUnit)); tot(); });
    $$('[data-irm]', m.el).forEach(b => b.onclick = () => { itens.splice(+b.dataset.irm, 1); draw(); }); };
  draw();
  $('#nfadd', m.el).onclick = () => { itens.push({ produtoId: '', qtd: '', valorUnit: '' }); draw(); };
  $('#nfok', m.el).onclick = async () => {
    const data = $('#nfd', m.el).value, doc = $('#nfn', m.el).value.trim(), forn = $('#nff', m.el).value.trim();
    const ok = itens.filter(it => it.produtoId && num(it.qtd) > 0);
    if (!data || !forn) return toast('Informe a data e o fornecedor.', 'err');
    if (!ok.length) return toast('Inclua ao menos um item com produto e quantidade.', 'err');
    if (ok.length < itens.filter(it => it.produtoId || it.qtd).length) return toast('Há itens sem produto ou sem quantidade.', 'err');
    const movs = ok.map(it => ({ id: uid(), data, tipo: 'Entrada (compra/NF)', doc, fornecedor: forn, destino: '', produtoId: it.produtoId, qtd: num(it.qtd), valorUnit: it.valorUnit === '' ? ((prod(it.produtoId) || {}).valorUnit ?? null) : num(it.valorUnit) }));
    await saveMany('estmov', movs, `NF de compra ${doc || 's/ nº'} (${forn}): ${movs.length} item(ns) lançados no estoque`); await addForn(forn);
    for (const it of ok) { const p = prod(it.produtoId); if (p && it.valorUnit !== '' && num(it.valorUnit) > 0 && num(p.valorUnit) !== num(it.valorUnit)) { p.valorUnit = num(it.valorUnit); if (!p.fornecedor) p.fornecedor = forn; await save('produtos', p, { silent: true }); } }
    m.close(); estCalc();
    const r = { id: nfChave(movs[0]), data, doc, forn, itens: movs, valor: round2(sum(movs, movValor)) };
    if (await confirmDlg(`NF lançada no estoque (${fmtBRL(r.valor)}). Gerar a conta a pagar desta NF agora?`, { ok: 'Gerar conta a pagar', cancel: 'Agora não' })) gerarContaNF(r); else render();
  };
}
/* Inventário: contagem física que define o saldo a partir da data informada */
function estInventario(h) {
  const prods = S.produtos.filter(p => p.status !== 'Inativo').slice().sort((a, b) => (a.classe || '').localeCompare(b.classe || '') || (a.nome || '').localeCompare(b.nome || '', 'pt-BR'));
  const F = UI.f.inv = UI.f.inv || { q: '', classe: '' }; const cont = UI.f.invCont = UI.f.invCont || {};
  const temPl = prods.some(p => has(p.saldoPlanilha));
  h.insertAdjacentHTML('beforeend', `<div class="card" style="margin-bottom:12px"><p style="margin-top:0">Informe a <b>quantidade contada</b> de cada item. O saldo passa a ser essa contagem na data do inventário, mais as entradas e menos as saídas lançadas depois dela. Itens deixados em branco não são alterados.</p>
  <div class="toolbar" style="margin:0"><label class="row">Data do inventário <input type="date" id="ivd" value="${esc(F.data || today())}"></label><div class="gsearch"><i data-lucide="search"></i><input id="ivq" placeholder="Buscar produto…" value="${esc(F.q)}"></div><select id="ivc"><option value="">Classe: todas</option>${optList([...new Set(prods.map(p => p.classe).filter(Boolean))].sort(), F.classe)}</select><span class="sp"></span>${temPl ? `<button class="btn" id="ivpl" title="Preenche os campos vazios com o SALDO ATUAL da aba Estoque Principal da planilha">${icon('file-spreadsheet')} Usar saldo da planilha</button>` : ''}<button class="btn p" id="ivok">${icon('save')} Salvar inventário</button></div></div><div id="ivtb"></div>`);
  const linhas = () => prods.filter(p => (!F.classe || p.classe === F.classe) && (!F.q || norm((p.codigo || '') + ' ' + (p.nome || '')).includes(norm(F.q))));
  const draw = () => { const rows = linhas(); $('#ivtb', h).innerHTML = `<div class="tw" style="max-height:62vh"><table class="t"><thead><tr><th>Código</th><th>Produto</th><th>Classe</th><th>UN</th><th class="num">Saldo no sistema</th><th>Último inventário</th>${temPl ? '<th class="num">Saldo na planilha</th>' : ''}<th class="num" style="width:130px">Contagem</th><th class="num">Diferença</th></tr></thead><tbody>${rows.map(p => { const e = estDe(p.id); const v = cont[p.id]; const dif = v === undefined || v === '' ? '' : num(v) - e.saldo; return `<tr><td>${esc(p.codigo || '—')}</td><td>${esc(p.nome || '(sem nome)')}</td><td class="small">${esc(p.classe || '')}</td><td>${esc(p.unidade || '')}</td><td class="num">${e.inv || e.movs ? fmtNum(e.saldo) : '<span class="muted">—</span>'}</td><td class="small">${e.inv ? fmtDate(e.inv.data) : '<span class="muted">nunca</span>'}</td>${temPl ? `<td class="num">${has(p.saldoPlanilha) ? fmtNum(p.saldoPlanilha) : '—'}</td>` : ''}<td class="num"><input type="number" min="0" step="any" data-ivp="${p.id}" value="${esc(v ?? '')}" style="width:110px;text-align:right"></td><td class="num" data-ivd="${p.id}">${dif === '' ? '' : dif === 0 ? '0' : `<span style="color:${dif < 0 ? 'var(--err)' : 'var(--ok)'}">${dif > 0 ? '+' : ''}${fmtNum(dif)}</span>`}</td></tr>`; }).join('') || `<tr><td colspan="9" class="muted">Nenhum produto.</td></tr>`}</tbody></table></div><p class="small muted">${Object.values(cont).filter(v => v !== '' && v !== undefined).length} item(ns) com contagem informada.</p>`;
    $$('[data-ivp]', h).forEach(i => i.oninput = () => { cont[i.dataset.ivp] = i.value; const e = estDe(i.dataset.ivp); const d = i.value === '' ? '' : num(i.value) - e.saldo; $(`[data-ivd="${i.dataset.ivp}"]`, h).innerHTML = d === '' ? '' : d === 0 ? '0' : `<span style="color:${d < 0 ? 'var(--err)' : 'var(--ok)'}">${d > 0 ? '+' : ''}${fmtNum(d)}</span>`; }); };
  draw();
  $('#ivd', h).onchange = e => F.data = e.target.value;
  $('#ivq', h).oninput = debounce(e => { F.q = e.target.value; draw(); });
  $('#ivc', h).onchange = e => { F.classe = e.target.value; draw(); };
  const pl = $('#ivpl', h); if (pl) pl.onclick = () => { let n = 0; prods.forEach(p => { if (has(p.saldoPlanilha) && (cont[p.id] === undefined || cont[p.id] === '')) { cont[p.id] = String(p.saldoPlanilha); n++; } }); draw(); toast(n ? `${n} item(ns) preenchidos com o saldo da planilha. Confira com a contagem física antes de salvar.` : 'Nenhum campo vazio com saldo na planilha.', n ? 'ok' : 'warn', 6000); };
  $('#ivok', h).onclick = async () => {
    const data = $('#ivd', h).value; if (!data) return toast('Informe a data do inventário.', 'err');
    const itens = Object.entries(cont).filter(([id, v]) => v !== '' && v !== undefined && prod(id));
    if (!itens.length) return toast('Nenhuma contagem informada.', 'warn');
    if (itens.some(([, v]) => num(v) < 0)) return toast('A contagem não pode ser negativa.', 'err');
    if (!await confirmDlg(`Registrar o inventário de ${itens.length} item(ns) em ${fmtDate(data)}? O saldo desses itens passa a ser a quantidade contada.`)) return;
    const movs = itens.map(([id, v]) => ({ id: uid(), data, tipo: EST_INV, produtoId: id, qtd: num(v), valorUnit: (prod(id) || {}).valorUnit ?? null, obs: 'Inventário', saldoAnterior: estDe(id).saldo }));
    await saveMany('estmov', movs, `Inventário de estoque em ${fmtDate(data)}: ${movs.length} item(ns)`);
    UI.f.invCont = {}; toast('Inventário registrado.', 'ok'); render();
  };
  refreshIcons(h);
}
