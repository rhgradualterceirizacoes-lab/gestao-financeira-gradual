/* ===================== IMPORTADOR: planilha "Controle Financeiro e Fiscal" ===================== */
const IMPF = (() => {
  const n = s => IMP.normI(s);
  const iso = v => { if (v === null || v === undefined || v === '') return ''; if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); } if (v instanceof Date && !isNaN(v)) return v.getFullYear() + '-' + String(v.getMonth() + 1).padStart(2, '0') + '-' + String(v.getDate()).padStart(2, '0'); const m = String(v).match(/^(\d{2})\/(\d{2})\/(\d{4})/); if (m) return `${m[3]}-${m[2]}-${m[1]}`; const m2 = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/); return m2 ? m2[0] : ''; };
  const numv = v => typeof v === 'number' && isFinite(v) ? v : (typeof v === 'string' && /^[\d.,\s-]+$/.test(v.trim()) ? parseMoney(v) : null);
  const str = v => v === null || v === undefined ? '' : String(v).trim();
  const ref = (sh, r, c) => sh + '!' + XLSX.utils.encode_cell({ r, c });
  function rowsOf(wb, name) { const ws = wb.Sheets[name]; return ws ? XLSX.utils.sheet_to_json(ws, { header: 1, defval: null, raw: true, blankrows: true }) : []; }
  const sheetName = (wb, alvo) => wb.SheetNames.find(s => n(s) === n(alvo));
  function detect(wb) { const l = sheetName(wb, 'Lançamentos'), g = sheetName(wb, 'Listagem'); if (!l || !g) return false; return rowsOf(wb, l).slice(0, 10).some(r => (r || []).some(v => n(v).startsWith('VALOR BRUTO'))); }
  const isContrato = k => /^C?T[\s-]*\d+/i.test(str(k).replace(/^CT\s*-?\s*/i, 'CT-')) && /^CT/i.test(str(k));
  function parse(wb, arquivo) {
    const issues = [], res = { arquivo, tipo: 'financeiro', empresas: [], contratos: [], fornecedores: [], tiposReceita: [], tiposDespesa: [], formas: [], contas: [], lancamentos: [], medicoes: [], issues };
    // ---------- Listagem ----------
    const LN = sheetName(wb, 'Listagem'), L = rowsOf(wb, LN);
    let hr = -1, H = [];
    for (let r = 0; r < Math.min(40, L.length); r++) if ((L[r] || []).some(v => n(v).startsWith('CONTRATO CODIGO'))) { hr = r; H = (L[r] || []).map(n); break; }
    const col = (pref, from = 0) => H.findIndex((h, i) => i >= from && h.startsWith(pref));
    if (hr >= 0) {
      const c = { key: col('CONTRATO CODIGO'), cli: col('CLIENTE'), cnpj: col('CNPJ'), serv: col('SERVICO'), val: col('VALOR MENSAL'), ini: col('INICIO VIGENCIA'), fim: col('FIM VIGENCIA'), dia: col('DIA VENC'), iss: col('ISS'), inss: col('INSS'), irrf: col('IRRF'), csrf: col('CSRF'), st: col('STATUS'), emp: col('EMPRESA') };
      for (let r = hr + 1; r < L.length; r++) {
        const row = L[r] || []; const key = str(row[c.key]); if (!key) continue;
        const o = { chave: key, cliente: str(row[c.cli]), cnpj: str(row[c.cnpj]), servico: str(row[c.serv]), valorMensal: numv(row[c.val]), inicio: iso(row[c.ini]), fim: iso(row[c.fim]), diaVenc: numv(row[c.dia]), aliq: { iss: numv(row[c.iss]), inss: numv(row[c.inss]), irrf: numv(row[c.irrf]), csrf: numv(row[c.csrf]) }, status: str(row[c.st]) || 'Ativo', empresa: str(row[c.emp]), ref: ref(LN, r, c.key) };
        if (o.cnpj && !validCNPJ(o.cnpj) && o.cnpj !== '00.000.000/0001-00') issues.push({ tipo: 'CNPJ inválido', aba: LN, ref: ref(LN, r, c.cnpj), detalhe: `${key}: "${o.cnpj}" (importado como está; corrija no cadastro)` });
        (/^CT/i.test(key) ? res.contratos : res.fornecedores).push(o);
      }
      const lista = (hdr, grupoHdr) => { const ci = col(hdr); if (ci < 0) return []; const gi = grupoHdr ? ci + 1 : -1; const out = []; for (let r = hr + 1; r < L.length; r++) { const v = str((L[r] || [])[ci]); if (v) out.push(grupoHdr ? { nome: v, grupo: str((L[r] || [])[gi]) } : v); } return out; };
      res.tiposReceita = lista('TIPOS DE RECEITA'); res.tiposDespesa = lista('TIPOS DE DESPESA', true); res.formas = lista('FORMAS DE PAGAMENTO'); res.contas = lista('CONTAS BANCARIAS');
    } else issues.push({ tipo: 'Cabeçalho não encontrado', aba: LN, ref: '', detalhe: 'Tabela de contratos da Listagem não localizada.' });
    for (let r = 0; r < Math.min(30, L.length); r++) { const ci = (L[r] || []).findIndex(v => n(v) === 'EMPRESAS DO GRUPO'); if (ci >= 0) { for (let k = r + 1; k < r + 8; k++) { const nm = str((L[k] || [])[ci]); if (!nm) break; res.empresas.push({ nome: nm, cnpj: str((L[k] || [])[ci + 1]) }); } break; } }
    // ---------- Lançamentos ----------
    const LA = sheetName(wb, 'Lançamentos'), A = rowsOf(wb, LA);
    const ah = A.findIndex(r => (r || []).some(v => n(v) === 'EMPRESA') && (r || []).some(v => n(v).startsWith('COMPETENCIA')));
    const AH = (A[ah] || []).map(n); const ac = p => AH.findIndex(h => h.startsWith(p));
    const C = { emp: ac('EMPRESA'), comp: ac('COMPETENCIA'), tipo: AH.indexOf('TIPO'), cat: ac('CATEGORIA'), desc: ac('DESCRICAO'), ct: AH.indexOf('CONTRATO'), serv: AH.indexOf('SERVICO'), cf: ac('CLIENTE'), nf: ac('N NF'), em: ac('DATA EMISSAO'), venc: ac('DATA VENCIMENTO'), pag: ac('DATA PAGAMENTO'), bruto: ac('VALOR BRUTO'), iss: ac('ISS RETIDO'), inss: ac('INSS RETIDO'), irrf: ac('IRRF RETIDO'), csrf: ac('CSRF RETIDO'), liq: ac('VALOR LIQUIDO'), forma: ac('FORMA DE PAGAMENTO'), conta: ac('CONTA BANCARIA'), st: AH.indexOf('STATUS'), obs: ac('OBSERVACOES') };
    let semValor = 0;
    for (let r = ah + 1; r < A.length; r++) {
      const row = A[r] || []; const g = k => C[k] >= 0 ? row[C[k]] : null;
      const tipo = str(g('tipo')); const bruto = numv(g('bruto'));
      if (!tipo && bruto === null && !str(g('ct'))) { const entrada = row.slice(0, Math.max(C.obs, C.st) + 1); if (entrada.some(v => v !== null && v !== '' && v !== 0)) { const nz = entrada.filter(v => v !== null && v !== '' && v !== 0); if (nz.length) issues.push({ tipo: 'Linha ignorada', aba: LA, ref: 'linha ' + (r + 1), detalhe: 'Linha sem tipo/contrato com valores soltos: ' + nz.slice(0, 3).join(', ') }); } continue; }
      if (!tipo) { if (bruto === null) continue; issues.push({ tipo: 'Lançamento sem tipo', aba: LA, ref: 'linha ' + (r + 1), detalhe: 'Valor ' + (bruto ?? '') + ' — ignorado.' }); continue; }
      if (bruto === null || bruto === 0) { semValor++; issues.push({ tipo: 'Lançamento sem valor', aba: LA, ref: 'linha ' + (r + 1), detalhe: `${tipo} · ${str(g('ct'))} · ${str(g('desc'))} — não importado (a faturar/sem valor).` }); continue; }
      const ret = {}; for (const k of ['iss', 'inss', 'irrf', 'csrf']) { const v = g(k); const x = numv(v); if (v !== null && v !== '' && x === null) issues.push({ tipo: 'Retenção não numérica', aba: LA, ref: ref(LA, r, C[k]), detalhe: `"${v}" considerado 0.` }); ret[k] = x || 0; }
      const comp = iso(g('comp')).slice(0, 7);
      if (!comp) issues.push({ tipo: 'Competência ausente', aba: LA, ref: 'linha ' + (r + 1), detalhe: 'Usado o mês do vencimento.' });
      const l = { linha: r + 1, empresa: str(g('emp')), comp: comp || iso(g('venc')).slice(0, 7), tipo: n(tipo) === 'RECEITA' ? 'Receita' : 'Despesa', categoria: str(g('cat')), descricao: str(g('desc')), contrato: str(g('ct')), servico: str(g('serv')), clienteForn: str(g('cf')), nf: str(g('nf')), emissao: iso(g('em')), vencimento: iso(g('venc')), pagamento: iso(g('pag')), bruto, ret, liquido: numv(g('liq')), forma: str(g('forma')), conta: str(g('conta')), status: str(g('st')), obs: str(g('obs')) };
      if (l.liquido === null) l.liquido = round2(bruto - ret.iss - ret.inss - ret.irrf - ret.csrf);
      if (!l.vencimento) issues.push({ tipo: 'Vencimento ausente', aba: LA, ref: 'linha ' + l.linha, detalhe: `${l.tipo} ${l.contrato} — usado o 1º dia da competência.` });
      if (n(l.status) === 'PAGO' && !l.pagamento) issues.push({ tipo: 'Pago sem data', aba: LA, ref: 'linha ' + l.linha, detalhe: 'Status "Pago" sem data de pagamento — importado como em aberto.' });
      if (!l.empresa) issues.push({ tipo: 'Empresa ausente', aba: LA, ref: 'linha ' + l.linha, detalhe: 'Usada a empresa do contrato.' });
      l.key = [l.empresa, l.comp, l.tipo, l.categoria, l.descricao, l.contrato, l.clienteForn, l.nf, l.vencimento, round2(l.bruto)].map(n).join('|');
      res.lancamentos.push(l);
    }
    // ---------- Medições ----------
    const MN = sheetName(wb, 'Medições'), M = rowsOf(wb, MN);
    const mh = M.findIndex(r => (r || []).some(v => n(v) === 'COMPETENCIA') && (r || []).some(v => n(v) === 'CONTRATO'));
    if (mh >= 0) {
      const MH = M[mh].map(n); const mc = p => MH.findIndex(h => h.startsWith(p));
      const K = { comp: mc('COMPETENCIA'), ct: MH.indexOf('CONTRATO'), emp: MH.indexOf('EMPRESA'), cli: MH.indexOf('CLIENTE'), base: mc('VALOR BASE'), reaj: mc('REAJUSTE'), ext: mc('SERVICOS EXTRA'), dext: mc('DESCRICAO DOS SERVICOS'), glo: mc('GLOSAS'), mot: mc('MOTIVO'), med: mc('VALOR MEDIDO'), st: mc('STATUS'), apr: mc('DATA APROVACAO'), nf: mc('N NF'), obs: mc('OBSERVACOES') };
      for (let r = mh + 1; r < M.length; r++) {
        const row = M[r] || []; const g = k => K[k] >= 0 ? row[K[k]] : null;
        const comp = iso(g('comp')).slice(0, 7), ct = str(g('ct')); if (!comp || !ct) continue;
        const o = { linha: r + 1, comp, contrato: ct, empresa: str(g('emp')), cliente: str(g('cli')), base: numv(g('base')), reajuste: numv(g('reaj')), extras: numv(g('ext')), descExtras: str(g('dext')), glosas: numv(g('glo')), motivo: str(g('mot')), medido: numv(g('med')), status: str(g('st')), aprovacao: iso(g('apr')), nf: str(g('nf')), obs: str(g('obs')) };
        if (o.medido === null) o.medido = round2(num(o.base) + num(o.reajuste) + num(o.extras) - num(o.glosas));
        o.exemplo = /EXEMPLO/i.test(o.obs);
        if (o.exemplo) issues.push({ tipo: 'Linha marcada como EXEMPLO', aba: MN, ref: 'linha ' + o.linha, detalhe: `${ct} ${comp}: a planilha pede para apagar linhas de exemplo. Desmarque a opção na prévia se não for um dado real.` });
        res.medicoes.push(o);
      }
    }
    // chaves de contrato usadas em lançamentos que não existem na Listagem
    const chaves = new Set(res.contratos.concat(res.fornecedores).map(x => n(x.chave)));
    const orf = [...new Set(res.lancamentos.map(l => l.contrato).filter(k => k && !chaves.has(n(k))))];
    orf.forEach(k => issues.push({ tipo: 'Contrato/fornecedor não cadastrado na Listagem', aba: LA, ref: '', detalhe: `"${k}" — vinculado por semelhança quando possível.` }));
    res.semValor = semValor;
    return res;
  }
  return { detect, parse, iso };
})();

/* ---------- Prévia e gravação ---------- */
const GRUPO_DRE = { 'PESSOAL FOLHA': 'salarios', 'ENCARGOS SOCIAIS': 'encargos', 'BENEFICIOS': 'beneficios', 'TRIBUTOS E IMPOSTOS': 'tributos', 'OPERACIONAL': 'operacionais', 'ADMINISTRATIVO': 'administrativas', 'FINANCEIRO': 'financeiras', 'INVESTIMENTOS': 'investimentos' };
function empresaPorNome(nome) {
  if (!nome) return null; const k = IMP.normI(nome);
  return S.empresas.find(e => IMP.normI(e.razaoSocial) === k || IMP.normI(e.nomeFantasia) === k) || S.empresas.map(e => ({ e, s: Math.max(IMP.score(nome, e.razaoSocial || ''), IMP.score(e.razaoSocial || '', nome), IMP.score(nome, e.nomeFantasia || '')) })).filter(x => x.s >= 0.75).sort((a, b) => b.s - a.s).map(x => x.e)[0] || null;
}
function propostaContratosFin(res) {
  const temChecklist = x => S.prestacoes.some(p => p.contratoId === x.id) || ((x.origem || {}).abas || []).some(a => /^Aba /.test(a));
  const soFgts = x => { const ab = (x.origem || {}).abas || []; return ab.length > 0 && ab.every(a => /^FGTS/i.test(a)); };
  const lista = S.contratos.filter(x => !x.arquivado);
  const props = res.contratos.map((c, i) => {
    const nomeCurto = c.chave.replace(/^CT[\s-]*\d+\s*-?\s*/i, '').trim() || c.cliente;
    const e = empresaPorNome(c.empresa);
    const q = { corin: /CORIN/i.test(c.empresa), sub: /CORIN/i.test(c.empresa) ? (/APOIO/i.test(c.empresa) ? 'APOIO' : 'VIG') : '', empresaId: e ? e.id : '', forte: true };
    const cod = IMP.normI(c.chave.split(/\s+-\s+|\s/)[0]);
    const arqUnif = S.contratos.find(x => x.arquivado && x.codigo && IMP.normI(x.codigo) === cod && alvoUnificacao(x));
    const porCod = lista.find(x => x.codigo && IMP.normI(x.codigo) === cod) || (arqUnif ? alvoUnificacao(arqUnif) : null);
    let cands = porCod ? [{ x: porCod, s: 1.5 }] : IMP.candidatos([nomeCurto, c.cliente], q, lista).map(k => ({ x: k.x, s: Math.round((k.s * (soFgts(k.x) ? 0.8 : 1) + (temChecklist(k.x) ? 0.15 : 0)) * 100) / 100 })).sort((a, b) => b.s - a.s);
    return { i, c, nomeCurto, empresaId: e ? e.id : '', incluir: true, cands, unif: arqUnif && porCod && !lista.some(x => x.codigo && IMP.normI(x.codigo) === cod) ? porCod.id : '', aviso: [!e && c.empresa ? `Empresa "${c.empresa}" não encontrada no cadastro.` : '', arqUnif && porCod && !lista.some(x => x.codigo && IMP.normI(x.codigo) === cod) ? `${arqUnif.codigo} foi unificado em ${porCod.nome}${porCod.codigo ? ' (' + porCod.codigo + ')' : ''}: os lançamentos vão para ele.` : ''].filter(Boolean).join(' ') };
  });
  const usados = new Set();
  props.filter(p => !p.unif).map(p => ({ p, k: IMP.escolher(p.cands) })).filter(o => o.k).sort((a, b) => b.k.s - a.k.s).forEach(({ p, k }) => { if (usados.has(k.x.id)) return; p.destino = 'EX:' + k.x.id; p.score = k.s; usados.add(k.x.id); });
  props.forEach(p => { if (p.unif) { p.destino = 'EX:' + p.unif; p.score = 1.5; } });
  props.forEach(p => { if (!p.destino) { p.destino = 'NOVO'; p.score = 0; } const alt = p.cands.find(k => 'EX:' + k.x.id !== p.destino && k.s >= 0.5); p.sug = alt || null; });
  // nomes repetidos entre contratos novos (ex.: dois "CAXANGA") recebem a empresa no nome
  const cont = {}; props.forEach(p => { const k = IMP.normI(p.nomeCurto); cont[k] = (cont[k] || 0) + 1; });
  props.forEach(p => { if (cont[IMP.normI(p.nomeCurto)] > 1 && p.c.empresa) p.nomeCurto = p.nomeCurto + ' — ' + p.c.empresa.toUpperCase(); });
  return props;
}
/* Lançamentos de importações anteriores desta planilha que não existem mais nela (linha corrigida, trocada ou apagada) */
function obsoletosFin(res) {
  const keys = new Set(res.lancamentos.map(l => l.key));
  const daPlanilha = r => r.importKey && r.origem && /^Lançamentos linha/.test(r.origem.ref || '') && !keys.has(r.importKey);
  const manual = r => (r.pagamentos || []).some(x => x.obs !== 'Importado da planilha');
  const out = { pagar: [], receber: [], notas: [], mantidos: [] };
  S.pagar.filter(daPlanilha).forEach(r => (manual(r) ? out.mantidos : out.pagar).push(r));
  S.receber.filter(daPlanilha).forEach(r => (manual(r) ? out.mantidos : out.receber).push(r));
  const recMant = new Set(out.mantidos.map(r => r.notaId).filter(Boolean));
  S.notas.filter(daPlanilha).forEach(n => { if (!recMant.has(n.id)) out.notas.push(n); });
  out.total = out.pagar.length + out.receber.length;
  return out;
}
function importFinPreview(res) {
  const props = propostaContratosFin(res);
  const opts = { lanc: true, med: true, exemplo: true, cad: true, limpar: true };
  const obs = obsoletosFin(res);
  let tab = 'res';
  const tot = t => sum(res.lancamentos.filter(l => l.tipo === t), 'bruto');
  const comps = [...new Set(res.lancamentos.map(l => l.comp))].sort();
  const body = () => {
    const T = { res: 'Resumo', ct: `Contratos (${props.length})`, lanc: `Lançamentos (${res.lancamentos.length})`, med: `Medições (${res.medicoes.length})`, cad: 'Cadastros auxiliares', inc: `Inconsistências (${res.issues.length})` };
    let h = `<div class="small muted" style="margin-bottom:8px">Arquivo: <b>${esc(res.arquivo)}</b> · planilha de Controle Financeiro e Fiscal</div><div class="tabs">${Object.entries(T).map(([k, l]) => `<button data-ft="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    if (tab === 'res') h += `<div class="kpis">${kpiHTML([['Empresas', res.empresas.length, 'building-2', 'var(--navy)'], ['Contratos (CT)', res.contratos.length, 'file-signature', 'var(--verde)'], ['Fornecedores / centros de custo', res.fornecedores.length, 'truck', 'var(--cinza)'], ['Receitas', `${res.lancamentos.filter(l => l.tipo === 'Receita').length} · ${fmtBRL(tot('Receita'))}`, 'trending-up', 'var(--ok)'], ['Despesas', `${res.lancamentos.filter(l => l.tipo === 'Despesa').length} · ${fmtBRL(tot('Despesa'))}`, 'trending-down', 'var(--err)'], ['Competências', comps.length ? fmtComp(comps[0]) + ' a ' + fmtComp(comps[comps.length - 1]) : '—', 'calendar', 'var(--info)'], ['Medições', res.medicoes.length, 'ruler', 'var(--verde)'], ['Sem valor (não importados)', res.semValor, 'alert-triangle', 'var(--warn)']])}</div>
      <div class="card" style="margin-top:12px"><b>Para onde vai cada informação</b><ul class="small" style="margin:6px 0 0;padding-left:18px"><li><b>Listagem › Empresas do grupo</b> → Empresas (CNPJ).</li><li><b>Listagem › Contratos (CT-…)</b> → Clientes e Contratos: código, CNPJ, serviço, valor mensal, vigência, dia de vencimento, alíquotas de retenção e empresa.</li><li><b>Listagem › Fornecedores (FORNEC-…, FGTS, TRCT, Pensões…)</b> → cadastro de fornecedores e centros de custo, usado em Contas a Pagar.</li><li><b>Listagem › Tipos de despesa e grupos</b> → categorias de Contas a Pagar e linhas da DRE.</li><li><b>Listagem › Contas bancárias</b> → Fluxo de Caixa › Contas bancárias.</li><li><b>Lançamentos › Receita</b> → Notas Fiscais + Contas a Receber (com retenções ISS/INSS/IRRF/CSRF e recebimento quando houver data de pagamento).</li><li><b>Lançamentos › Despesa</b> → Contas a Pagar (com pagamento quando houver data).</li><li><b>Medições</b> → Faturamento › Medições.</li><li>Abas de consulta (Dashboard, Receber e Pagar, Pagamentos Diários, Histórico, DRE) são <b>recalculadas pelo sistema</b> a partir desses dados.</li></ul></div>`;
    if (tab === 'ct') h += `<p class="small muted" style="margin-top:0">Contratos já existentes (ex.: importados do checklist) são atualizados apenas nos campos vazios, recebendo o código CT. Revise os vínculos sugeridos.</p><div class="tw" style="max-height:52vh"><table class="t"><thead><tr><th>Incluir</th><th>Contrato na planilha</th><th>Empresa</th><th class="num">Valor mensal</th><th>Destino no sistema</th><th>Conferência</th></tr></thead><tbody>${props.map((p, i) => `<tr><td><input type="checkbox" data-fi="${i}" ${p.incluir ? 'checked' : ''}></td><td><b>${esc(p.c.chave)}</b><div class="small muted">${esc(p.c.cliente)}</div></td><td class="small">${esc(p.c.empresa || '—')}</td><td class="num">${fmtBRL(p.c.valorMensal)}</td><td><select data-fd="${i}" style="max-width:240px">${optList([{ v: 'NOVO', l: 'Criar novo: ' + p.nomeCurto }].concat(S.contratos.filter(x => !x.arquivado).sort((a, b) => a.nome.localeCompare(b.nome)).map(x => ({ v: 'EX:' + x.id, l: 'Atualizar: ' + x.nome + (x.codigo ? ' (' + x.codigo + ')' : '') }))), p.destino)}</select></td><td class="small">${p.destino !== 'NOVO' && p.score < 1 ? `<div style="color:#a07800">Contrato existente atualizado por semelhança de nome</div>` : ''}${p.sug ? `<div style="color:#a07800">${p.destino === 'NOVO' ? 'Semelhante a' : 'Também semelhante a'} "${esc(p.sug.x.nome)}" (${Math.round(Math.min(1, p.sug.s) * 100)}%). Confira.</div>` : ''}${p.aviso ? `<div style="color:var(--err)">${esc(p.aviso)}</div>` : ''}${!p.sug && !p.aviso && (p.destino === 'NOVO' || p.score >= 1) ? '<span class="tag ok">OK</span>' : ''}</td></tr>`).join('')}</tbody></table></div>`;
    if (tab === 'lanc') { const by = {}; res.lancamentos.forEach(l => { const k = l.empresa + '|' + l.comp + '|' + l.tipo; by[k] = by[k] || { e: l.empresa, c: l.comp, t: l.tipo, n: 0, v: 0, p: 0 }; by[k].n++; by[k].v += l.bruto; if (l.pagamento) by[k].p++; }); h += `<div class="tw" style="max-height:56vh"><table class="t"><thead><tr><th>Empresa</th><th>Competência</th><th>Tipo</th><th class="num">Qtd.</th><th class="num">Pagos/recebidos</th><th class="num">Valor bruto</th></tr></thead><tbody>${Object.values(by).sort((a, b) => a.c.localeCompare(b.c) || a.e.localeCompare(b.e)).map(x => `<tr><td>${esc(x.e || '(do contrato)')}</td><td>${fmtComp(x.c)}</td><td>${x.t === 'Receita' ? '<span class="tag ok">Receita</span>' : '<span class="tag err">Despesa</span>'}</td><td class="num">${x.n}</td><td class="num">${x.p}</td><td class="num">${fmtBRL(x.v)}</td></tr>`).join('')}</tbody></table></div>`; }
    if (tab === 'med') h += `<div class="tw" style="max-height:56vh"><table class="t"><thead><tr><th>Competência</th><th>Contrato</th><th>Empresa</th><th class="num">Base</th><th class="num">Extras</th><th class="num">Glosas</th><th class="num">Medido</th><th>Status</th></tr></thead><tbody>${res.medicoes.map(m => `<tr><td>${fmtComp(m.comp)}</td><td>${esc(m.contrato)}${m.exemplo ? ' <span class="tag warn">EXEMPLO</span>' : ''}</td><td class="small">${esc(m.empresa)}</td><td class="num">${fmtBRL(m.base)}</td><td class="num">${fmtBRL(m.extras)}</td><td class="num">${fmtBRL(m.glosas)}</td><td class="num"><b>${fmtBRL(m.medido)}</b></td><td>${tag(m.status)}</td></tr>`).join('')}</tbody></table></div>`;
    if (tab === 'cad') h += `<div class="grid g2"><div class="card"><b>Empresas</b>${res.empresas.map(e => `<div class="small">${esc(e.nome)} · ${esc(e.cnpj)} → ${esc((empresaPorNome(e.nome) || {}).razaoSocial || 'será criada')}</div>`).join('')}<b style="display:block;margin-top:10px">Contas bancárias</b><div class="small">${res.contas.map(esc).join(' · ')}</div><b style="display:block;margin-top:10px">Formas de pagamento</b><div class="small">${res.formas.map(esc).join(' · ')}</div><b style="display:block;margin-top:10px">Tipos de receita</b><div class="small">${res.tiposReceita.map(esc).join(' · ')}</div></div><div class="card"><b>Tipos de despesa (${res.tiposDespesa.length}) e grupo da DRE</b><div class="small" style="max-height:260px;overflow:auto">${res.tiposDespesa.map(t => `${esc(t.nome)} → <i>${esc(t.grupo || 'sem grupo')}</i>`).join('<br>')}</div><b style="display:block;margin-top:10px">Fornecedores e centros de custo (${res.fornecedores.length})</b><div class="small" style="max-height:160px;overflow:auto">${res.fornecedores.map(f => esc(f.chave) + (f.cliente ? ' — ' + esc(f.cliente) : '')).join('<br>')}</div></div></div>`;
    if (tab === 'inc') h += `<div class="tw" style="max-height:56vh"><table class="t"><thead><tr><th>Tipo</th><th>Origem</th><th>Referência</th><th>Detalhe</th></tr></thead><tbody>${res.issues.map(i => `<tr><td>${esc(i.tipo)}</td><td class="small">${esc(i.aba)}</td><td class="small">${esc(i.ref)}</td><td class="small">${esc(i.detalhe)}</td></tr>`).join('') || '<tr><td colspan="4">Nenhuma.</td></tr>'}</tbody></table></div><button class="btn sm" id="fincx" style="margin-top:8px">${icon('download')} Baixar relatório</button>`;
    h += `<div class="card" style="margin-top:12px;background:var(--card-2)"><b>Opções</b><label class="row"><input type="checkbox" id="fo1" ${opts.lanc ? 'checked' : ''}> Importar lançamentos (receitas → Notas Fiscais e Contas a Receber; despesas → Contas a Pagar)</label><label class="row"><input type="checkbox" id="fo2" ${opts.med ? 'checked' : ''}> Importar medições</label><label class="row"><input type="checkbox" id="fo3" ${opts.exemplo ? 'checked' : ''}> Incluir linhas marcadas como EXEMPLO</label>${obs.total ? `<label class="row"><input type="checkbox" id="fo5" ${opts.limpar ? 'checked' : ''}> <span><b>Substituir os ${obs.total} lançamento(s) de importações anteriores que não estão mais nesta planilha</b> (${obs.pagar.length} a pagar, ${obs.receber.length} a receber; linhas corrigidas ou apagadas na planilha). Sem isso, a linha antiga e a corrigida ficam somadas.${obs.mantidos.length ? ` ${obs.mantidos.length} com pagamento lançado manualmente no sistema serão mantidos.` : ''}</span></label>` : ''}<label class="row"><input type="checkbox" id="fo4" ${opts.cad ? 'checked' : ''}> Atualizar cadastros (CNPJ das empresas, contas bancárias, tipos de despesa, fornecedores)</label><p class="small muted" style="margin:6px 0 0">Reimportar uma versão atualizada da planilha não duplica lançamentos: registros já importados são atualizados (pagamentos, datas e valores).</p></div>`;
    return h;
  };
  const m = modal({ title: 'Prévia da importação — Controle Financeiro', size: 'lg', ic: 'file-search', body: body(), foot: `<button class="btn" data-x>Cancelar</button><button class="btn p" id="fimok">${icon('check')} Confirmar importação</button>` });
  const readOpts = () => { const a = $('#fo1', m.el); if (!a) return; opts.lanc = a.checked; opts.med = $('#fo2', m.el).checked; opts.exemplo = $('#fo3', m.el).checked; opts.cad = $('#fo4', m.el).checked; const l5 = $('#fo5', m.el); if (l5) opts.limpar = l5.checked; };
  const bind = () => {
    $$('[data-ft]', m.el).forEach(b => b.onclick = () => { readOpts(); tab = b.dataset.ft; m.body.innerHTML = body(); refreshIcons(m.el); bind(); });
    $$('[data-fi]', m.el).forEach(x => x.onchange = () => props[+x.dataset.fi].incluir = x.checked);
    $$('[data-fd]', m.el).forEach(x => x.onchange = () => { props[+x.dataset.fd].destino = x.value; props[+x.dataset.fd].score = 1; });
    const ix = $('#fincx', m.el); if (ix) ix.onclick = () => exportData({ title: 'Inconsistências da importação financeira', fmt: 'xlsx', cols: [{ l: 'Tipo', k: 'tipo' }, { l: 'Origem', k: 'aba' }, { l: 'Referência', k: 'ref' }, { l: 'Detalhe', k: 'detalhe' }], rows: res.issues, periodo: res.arquivo });
  };
  bind(); refreshIcons(m.el);
  $('#fimok', m.el).onclick = async () => {
    readOpts();
    if (!await confirmDlg(`Importar ${props.filter(p => p.incluir).length} contrato(s)${opts.lanc ? `, ${res.lancamentos.length} lançamento(s)` : ''}${opts.med ? ` e ${res.medicoes.filter(x => opts.exemplo || !x.exemplo).length} medição(ões)` : ''}?`)) return;
    try { $('#fimok', m.el).disabled = true; const r = await aplicarImportFin(res, props, opts); m.close(); toast(r, 'ok', 9000); go('receber'); } catch (e) { console.error(e); toast('Erro na importação: ' + esc(e.message), 'err', 8000); $('#fimok', m.el).disabled = false; }
  };
}
async function aplicarImportFin(res, props, opts) {
  const now = Date.now(), importId = uid(), log = [];
  // empresas
  const empMap = {};
  for (const e of res.empresas) { let x = empresaPorNome(e.nome); if (!x) { x = { id: uid(), razaoSocial: e.nome, nomeFantasia: e.nome, grupo: /corin/i.test(e.nome) ? 'Corin' : 'Gradual', cnpj: e.cnpj, status: 'Ativo', cor: /corin/i.test(e.nome) ? '#0A2D5E' : '#0F5A61' }; await save('empresas', x, { desc: 'Empresa criada na importação: ' + e.nome }); } else if (opts.cad && e.cnpj && !x.cnpj) { x.cnpj = e.cnpj; await save('empresas', x, { desc: 'CNPJ importado: ' + x.razaoSocial }); } empMap[IMP.normI(e.nome)] = x.id; }
  const empId = nome => nome ? (empMap[IMP.normI(nome)] || (empresaPorNome(nome) || {}).id || '') : '';
  // contratos
  const ctMap = {}; let ctNovo = 0, ctAtual = 0; const cts = [];
  for (const p of props.filter(p => p.incluir)) {
    const c = p.c; let x = p.destino.startsWith('EX:') ? ct(p.destino.slice(3)) : null;
    const eid = empId(c.empresa) || p.empresaId;
    const dados = { codigo: c.chave.split(/\s+-\s+|\s-|\s/)[0].toUpperCase(), cnpj: c.cnpj, servicos: c.servico, valorMensal: c.valorMensal, dataInicio: c.inicio, dataFim: c.fim, diaVencimento: c.diaVenc, aliquotas: c.aliq, empresaId: eid, clienteRazao: c.cliente };
    if (!x) { x = Object.assign({ id: uid(), nome: p.nomeCurto.toUpperCase(), status: /encerr/i.test(c.status) ? 'Encerrado' : 'Ativo', checklist: novoTemplate(), mesEntrega: 1, origem: { arquivo: res.arquivo, abas: [c.ref], importId } }, dados); ctNovo++; }
    else { for (const [k, v] of Object.entries(dados)) if (has(v) && (!has(x[k]) || (k === 'aliquotas' && !x.aliquotas))) x[k] = v; x.origem = x.origem || { arquivo: res.arquivo, abas: [], importId }; x.origem.abas = [...new Set((x.origem.abas || []).concat(c.ref))]; ctAtual++; }
    cts.push(x); ctMap[IMP.normI(c.chave)] = x.id;
  }
  if (cts.length) await saveMany('contratos', cts, `Importação financeira: ${ctNovo} contrato(s) novo(s), ${ctAtual} atualizado(s)`);
  const ctId = chave => { if (!chave) return ''; const k = IMP.normI(chave); if (ctMap[k]) return ctMap[k]; const cod = IMP.normI(chave.split(/\s+-\s+/)[0]); const byCod = S.contratos.find(x => !x.arquivado && x.codigo && IMP.normI(x.codigo) === cod) || alvoUnificacao(S.contratos.find(x => x.arquivado && x.codigo && IMP.normI(x.codigo) === cod)); if (byCod) return byCod.id; const best = Object.keys(ctMap).map(kk => ({ kk, s: IMP.score(chave, kk) })).sort((a, b) => b.s - a.s)[0]; return best && best.s >= 0.85 ? ctMap[best.kk] : ''; };
  // cadastros auxiliares
  const C = cfg();
  if (opts.cad) {
    C.tiposDespesa = res.tiposDespesa.length ? res.tiposDespesa : (C.tiposDespesa || []);
    C.tiposReceita = res.tiposReceita.length ? res.tiposReceita : (C.tiposReceita || []);
    const fmap = new Map((C.fornecedores || []).map(f => [IMP.normI(f.chave), f]));
    res.fornecedores.forEach(f => fmap.set(IMP.normI(f.chave), { chave: f.chave, nome: f.cliente || f.chave, cnpj: f.cnpj, valor: f.valorMensal, diaVenc: f.diaVenc, empresaId: empId(f.empresa), inicio: f.inicio, fim: f.fim, servico: f.servico, status: f.status }));
    C.fornecedores = [...fmap.values()];
    for (const nm of res.contas) if (!S.contas.some(x => IMP.normI(x.banco + ' ' + (x.descricao || '')).includes(IMP.normI(nm)) || IMP.normI(x.banco) === IMP.normI(nm))) await save('contas', { banco: nm, descricao: 'Importada da planilha', empresaId: '', saldoInicial: null }, { desc: 'Conta bancária importada: ' + nm });
    await save('config', C, { desc: 'Cadastros auxiliares importados (tipos de despesa, fornecedores)' });
  }
  const contaId = nm => { if (!nm || /NAO INFORMADA/.test(IMP.normI(nm))) return ''; const x = S.contas.find(c => IMP.normI(c.banco) === IMP.normI(nm)); return x ? x.id : ''; };
  const grupoDe = cat => ((C.tiposDespesa || []).find(t => IMP.normI(t.nome) === IMP.normI(cat)) || {}).grupo || '';
  let nr = 0, np = 0, nn = 0, up = 0;
  if (opts.lanc) {
    const recIdx = new Map(S.receber.filter(r => r.importKey).map(r => [r.importKey, r])), pagIdx = new Map(S.pagar.filter(r => r.importKey).map(r => [r.importKey, r])), nfIdx = new Map(S.notas.filter(r => r.importKey).map(r => [r.importKey, r]));
    const R = [], P = [], N = [];
    for (const l of res.lancamentos) {
      let cid = ctId(l.contrato); const eid = empId(l.empresa) || (ct(cid) || {}).empresaId || '';
      if (l.tipo !== 'Receita') cid = contratoFGTSPorEmpresa(cid, empId(l.empresa), l.categoria);
      if (cid && empId(l.empresa) && (ct(cid) || {}).empresaId && empId(l.empresa) !== ct(cid).empresaId && !(/CORIN/i.test(l.empresa) && /CORIN/i.test(empNome(ct(cid).empresaId)))) res.issues.push({ tipo: 'Empresa diferente da do contrato', aba: 'Lançamentos', ref: 'linha ' + l.linha, detalhe: `${l.contrato} é da ${empNome(ct(cid).empresaId)}, mas o lançamento (${l.categoria} ${fmtComp(l.comp)}, ${fmtBRL(l.bruto)}) está como ${l.empresa}. Confira se o código do contrato está certo.` });
      const venc = l.vencimento || (l.comp ? l.comp + '-01' : '');
      const pg = l.pagamento ? [{ id: uid(), data: l.pagamento, valor: l.tipo === 'Receita' ? l.liquido : l.bruto, forma: l.forma, contaId: contaId(l.conta), obs: 'Importado da planilha', ts: now }] : [];
      const origem = { arquivo: res.arquivo, ref: 'Lançamentos linha ' + l.linha, importId };
      if (l.tipo === 'Receita') {
        let nf = nfIdx.get(l.key); const nfDados = { empresaId: eid, contratoId: cid, comp: l.comp, numero: l.nf, dataEmissao: l.emissao, vencimento: venc, valorBruto: l.bruto, iss: l.ret.iss, inss: l.ret.inss, irrf: l.ret.irrf, csrf: l.ret.csrf, status: (nf && nf.status) || 'Emitida', boletoStatus: (nf && nf.boletoStatus) || (/BOLETO/i.test(l.forma) ? 'Emitido' : 'Não aplicável'), obs: [l.descricao, l.categoria !== 'Faturamento de Contrato' ? l.categoria : ''].filter(Boolean).join(' · '), importKey: l.key, origem };
        if (nf) { Object.assign(nf, nfDados); up++; } else { nf = Object.assign({ id: uid() }, nfDados); nn++; } N.push(nf);
        let r = recIdx.get(l.key); const rd = { empresaId: eid, contratoId: cid, comp: l.comp, nf: l.nf, valorBruto: l.bruto, retencoes: round2(l.ret.iss + l.ret.inss + l.ret.irrf + l.ret.csrf), emissao: l.emissao, vencimento: venc, formaPagamento: l.forma, categoriaReceita: l.categoria, obs: [l.descricao, l.obs].filter(Boolean).join(' · '), notaId: nf.id, importKey: l.key, origem };
        if (r) { Object.assign(r, rd); const manuais = (r.pagamentos || []).filter(x => x.obs !== 'Importado da planilha'); r.pagamentos = manuais.length ? manuais : pg; } else { r = Object.assign({ id: uid(), pagamentos: pg }, rd); nr++; } R.push(r);
      } else {
        let p = pagIdx.get(l.key); const cat = l.categoria || 'Outras despesas';
        const pd = { empresaId: eid, fornecedor: l.clienteForn || l.contrato || 'Não informado', categoria: cat, grupo: grupoDe(cat), contratoId: cid, centroCusto: cid ? '' : l.contrato, comp: l.comp, descricao: l.descricao, valor: l.bruto, vencimento: venc, emissao: l.emissao, numDoc: l.nf, formaPagamento: l.forma, obs: [l.obs, l.servico].filter(Boolean).join(' · '), importKey: l.key, origem };
        if (p) { Object.assign(p, pd); const manuais = (p.pagamentos || []).filter(x => x.obs !== 'Importado da planilha'); p.pagamentos = manuais.length ? manuais : pg; up++; } else { p = Object.assign({ id: uid(), pagamentos: pg }, pd); np++; } P.push(p);
      }
    }
    if (N.length) await saveMany('notas', N); if (R.length) await saveMany('receber', R); if (P.length) await saveMany('pagar', P);
    var rem = 0;
    if (opts.limpar) {
      const ob = obsoletosFin(res);
      for (const [st, arr] of [['pagar', ob.pagar], ['receber', ob.receber], ['notas', ob.notas]]) {
        if (!arr.length) continue; const ids = new Set(arr.map(r => r.id));
        for (const r of arr) await DB.del(st, r.id);
        S[st] = S[st].filter(r => !ids.has(r.id));
      }
      rem = ob.total;
      if (rem) await audit('Exclusão', 'importacao', importId, `Substituídos ${rem} lançamento(s) de importações anteriores que não estão mais na planilha (${ob.pagar.length} a pagar, ${ob.receber.length} a receber)`);
    }
    var fg = await sincronizarFGTS();
    await audit('Lote', 'importacao', importId, `Lançamentos importados: ${nr} a receber, ${nn} notas, ${np} a pagar, ${up} atualizados`);
  }
  let nm = 0;
  if (opts.med) {
    const idx = new Map(S.medicoes.map(x => [x.contratoId + '|' + x.comp, x])); const arr = [];
    for (const md of res.medicoes) {
      if (md.exemplo && !opts.exemplo) continue;
      const cid = ctId(md.contrato); if (!cid) { res.issues.push({ tipo: 'Medição sem contrato', aba: 'Medições', ref: 'linha ' + md.linha, detalhe: md.contrato + ' não encontrado — não importada.' }); continue; }
      const o = idx.get(cid + '|' + md.comp) || { id: uid() };
      Object.assign(o, { contratoId: cid, empresaId: empId(md.empresa) || (ct(cid) || {}).empresaId || '', comp: md.comp, base: md.base, reajuste: md.reajuste, extras: md.extras, descExtras: md.descExtras, glosas: md.glosas, motivo: md.motivo, medido: md.medido, status: md.status, dataAprovacao: md.aprovacao, nf: md.nf, obs: md.obs, origem: { arquivo: res.arquivo, ref: 'Medições linha ' + md.linha, importId } });
      arr.push(o); nm++;
    }
    if (arr.length) await saveMany('medicoes', arr, `Medições importadas: ${arr.length}`);
  }
  const resumo = `${ctNovo} contrato(s) criado(s), ${ctAtual} atualizado(s); ${nn} nota(s) fiscal(is), ${nr} título(s) a receber, ${np} conta(s) a pagar${up ? `, ${up} lançamento(s) atualizado(s)` : ''}; ${nm} medição(ões)${typeof rem !== 'undefined' && rem ? `; ${rem} lançamento(s) antigo(s) substituído(s)` : ''}${typeof fg !== 'undefined' && fg ? `; FGTS: ${fg.competencias} competência(s) por contrato` : ''}.`;
  await save('importacoes', { id: importId, ts: now, arquivo: res.arquivo, resumo, issues: res.issues }, { desc: 'Importação financeira: ' + resumo });
  return 'Importação concluída: ' + resumo + (res.issues.length ? ` ${res.issues.length} observação(ões) no relatório de inconsistências.` : '');
}
