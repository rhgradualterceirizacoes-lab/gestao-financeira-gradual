/* ===================== GESTÃO DE EXAMES OCUPACIONAIS (base: SIGEO) =====================
   Gradual e Corin. Contratos/clientes vêm do cadastro de Clientes e Contratos do site.
   Cada exame marcado num encaminhamento gera um registro individual (exitens).
   Controle administrativo: não armazena diagnósticos nem laudos clínicos. */
const EX_ST = ['Solicitado', 'Agendado', 'Realizado', 'Não compareceu', 'Reagendado', 'Cancelado'];
const EX_ASO = ['Aguardando realização', 'Aguardando recebimento do ASO', 'ASO recebido', 'Encaminhamento concluído'];
const EX_NF = ['Aguardando faturamento', 'Faturado', 'Aguardando pagamento', 'Pago', 'Em divergência', 'Cancelado'];
const EX_OPEN = ['Solicitado', 'Agendado', 'Reagendado'];
const EX_SITS = ['Ativo', 'Afastado', 'Férias', 'Desligado'];
const EX_CATS = ['Clínico', 'Audiológico', 'Visual', 'Laboratorial', 'Cardiológico', 'Respiratório', 'Imagem', 'Psicológico', 'Funcional', 'Outro'];
const EX_MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const exBy = (st, id) => id ? S[st].find(x => x.id === id) : undefined;
const exN = (st, id, k = 'nome') => { const o = exBy(st, id); return o ? (o[k] ?? '') : ''; };
const exComp = iso => iso ? iso.slice(5, 7) + '/' + iso.slice(0, 4) : '';
const exCompKey = c => c ? c.slice(3) + '-' + c.slice(0, 2) : '';
const exAddMonths = (iso, n) => { const d = parseDate(iso); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return isoLocal(d); };
const exUniq = a => [...new Set(a)];
const exGroup = (arr, fn) => { const m = new Map(); arr.forEach(x => { const k = fn(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }); return m; };
const exSort = (a, f, dir = 1) => [...a].sort((x, y) => { const p = f(x), q = f(y); return (p > q ? 1 : p < q ? -1 : 0) * dir; });
const exAtivo = o => (o.status || 'Ativo') !== 'Inativo';
const exOpts = (st, k = 'nome', cur) => () => exSort(S[st].filter(o => exAtivo(o) || o.id === cur), o => String(o[k] || '').toLowerCase()).map(o => ({ v: o.id, l: o[k] }));
const exColab = id => exBy('excolab', id) || {};
const exCtSup = c => c ? (c.supervisor || c.respInterno || '') : '';
const exSupOf = (postoId, contratoId) => (exBy('expostos', postoId) || {}).supervisor || exCtSup(ct(contratoId)) || '';
const exCcOf = (postoId, contratoId) => (exBy('expostos', postoId) || {}).centroCusto || (ct(contratoId) || {}).centroCusto || '';
const exCliente = contratoId => { const c = ct(contratoId); return c ? (c.clienteRazao || c.nome) : ''; };
const exCfg = () => Object.assign({ validadePadrao: 30, solicitante: '', gerente: '', gerenteEmail: '' }, cfg().exames || {});
const exEmpDe = r => r.empresaId || (ct(r.contratoId) || {}).empresaId || '';
const exEmpNome = id => { const e = emp(id); return e ? (e.razaoSocial || e.nomeFantasia) : ''; };
const exGrupo = id => { const e = emp(id); return e ? grupoEmp(e) : ''; };
function exPreco(clinicaId, exameId) { const p = S.exprecos.find(x => x.clinicaId === clinicaId && x.exameId === exameId); if (p) return num(p.valor); return num((exBy('exexames', exameId) || {}).valor); }
let EXNFC = null, EXNFK = '';
function exNfMap() { const k = S.exnf.length + '|' + S.exnf.reduce((m, n) => Math.max(m, n.atualizadoEm || 0), 0); if (EXNFC && k === EXNFK) return EXNFC; EXNFC = new Map(); EXNFK = k; S.exnf.forEach(n => (n.itens || []).forEach(i => EXNFC.set(i.id, { nf: n, valor: num(i.valor) }))); return EXNFC; }
const exNfOf = it => (exNfMap().get(it.id) || {}).nf || null;
const exCobrado = it => { const m = exNfMap().get(it.id); return m ? m.valor : null; };
function exAsoSt(it) {
  if (it.status === 'Cancelado') return 'Cancelado';
  if (it.status !== 'Realizado') return 'Aguardando realização';
  if (!it.dtASO) return 'Aguardando recebimento do ASO';
  const sib = S.exitens.filter(x => x.encId === it.encId && x.status !== 'Cancelado');
  return sib.every(x => x.status === 'Realizado' && x.dtASO) ? 'Encaminhamento concluído' : 'ASO recebido';
}
function exFinSt(it) { const nf = exNfOf(it); if (nf) return nf.status; return it.status === 'Realizado' ? 'Aguardando faturamento' : ''; }
function exItDate(it, t) { if (t === 'real') return it.dtReal || ''; if (t === 'aso') return it.dtASO || ''; if (t === 'fat') { const n = exNfOf(it); return n && n.compFat ? n.compFat.slice(3) + '-' + n.compFat.slice(0, 2) + '-01' : ''; } return it.dtSolic || ''; }
const exCompFat = it => { const n = exNfOf(it); return n ? n.compFat : ''; };
const exEncNum = i => (exBy('exenc', i.encId) || {}).numero || '';
function exVenc(c) {
  const its = S.exitens.filter(i => i.colabId === c.id && i.status === 'Realizado' && i.dtReal && exN('extipos', i.tipoAsoId) !== 'Demissional');
  const ult = its.reduce((m, i) => i.dtReal > m ? i.dtReal : m, '');
  const f = exBy('exfuncoes', c.funcaoId); const per = f ? num(f.periodicidade) : 0;
  if (!ult) return { ult: '', prox: '', dias: null, sit: 'Sem ASO registrado' };
  if (!per) return { ult, prox: '', dias: null, sit: 'Sem periodicidade PCMSO' };
  const prox = exAddMonths(ult, per), dias = daysBetween(today(), prox);
  return { ult, prox, dias, sit: dias < 0 ? 'Vencido' : dias <= 7 ? 'Vence em até 7 dias' : dias <= 15 ? 'Vence em até 15 dias' : dias <= 30 ? 'Vence em até 30 dias' : dias <= 60 ? 'Vence em até 60 dias' : 'Em dia' };
}
const exHasOpen = cid => S.exitens.some(i => i.colabId === cid && EX_OPEN.includes(i.status));
const exVencTag = s => `<span class="tag ${s === 'Vencido' ? 'err' : s.startsWith('Vence') ? 'warn' : s === 'Em dia' ? 'ok' : ''}">${esc(s)}</span>`;
const exStTag = s => { const c = { 'Solicitado': 'info', 'Agendado': 'info', 'Reagendado': 'warn', 'Realizado': 'ok', 'Não compareceu': 'warn', 'Cancelado': '', 'Emitido': 'info', 'Aguardando realização': '', 'Aguardando recebimento do ASO': 'warn', 'ASO recebido': 'info', 'Encaminhamento concluído': 'ok', 'Aguardando faturamento': 'warn', 'Faturado': 'info', 'Aguardando pagamento': 'warn', 'Pago': 'ok', 'Em divergência': 'err' }[s]; return s ? `<span class="tag ${c ?? ''}">${esc(s)}</span>` : ''; };
function exMetrics(items) {
  const solic = items.length, canc = items.filter(i => i.status === 'Cancelado').length, reals = items.filter(i => i.status === 'Realizado');
  const real = reals.length, pend = solic - real - canc, ativos = items.filter(i => i.status !== 'Cancelado');
  const tt = reals.filter(i => i.dtSolic && i.dtReal).map(i => daysBetween(i.dtSolic, i.dtReal)); const colabs = exUniq(items.map(i => i.colabId));
  let venc = 0, prox = 0; colabs.forEach(id => { const c = exBy('excolab', id); if (c && (c.status || 'Ativo') === 'Ativo') { const v = exVenc(c); if (v.sit === 'Vencido') venc++; else if (['Vence em até 7 dias', 'Vence em até 15 dias', 'Vence em até 30 dias'].includes(v.sit)) prox++; } });
  return { solic, real, canc, pend, ag: items.filter(i => i.status === 'Agendado' || i.status === 'Reagendado').length, nc: items.filter(i => i.status === 'Não compareceu').length, encaminhados: colabs.length, encs: exUniq(items.map(i => i.encId)).length, asoRec: reals.filter(i => i.dtASO).length, asoAg: reals.filter(i => !i.dtASO).length, asoVenc: venc, asoProx: prox, pctReal: ativos.length ? real / ativos.length * 100 : 0, tempo: tt.length ? sum(tt) / tt.length : 0, valSolic: sum(ativos, i => num(i.valor)), valReal: sum(reals, i => num(i.valor)), valMed: real ? sum(reals, i => num(i.valor)) / real : 0 };
}
const exPct = v => (isFinite(v) ? v : 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
const exDec = v => (isFinite(v) ? v : 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
function exNextCode(store, prefix) { const n = Math.max(0, ...S[store].map(o => { const m = String(o.codigo || '').match(/(\d+)$/); return m ? +m[1] : 0; })) + 1; return prefix + '-' + String(n).padStart(4, '0'); }
const exItensVis = () => S.exitens.filter(i => matchEmp(i));

/* ---------- Cadastros ---------- */
const EX_TIPO_ICONS = [['user-plus', 'Admissão'], ['refresh-cw', 'Periódico'], ['user-minus', 'Demissão'], ['undo-2', 'Retorno'], ['shuffle', 'Mudança'], ['stethoscope', 'Estetoscópio'], ['activity', 'Monitoração'], ['heart-pulse', 'Saúde'], ['clipboard-check', 'Checklist'], ['file-badge', 'Documento']];
const EX_TIPO_PADRAO = { 'ADMISSIONAL': 'user-plus', 'PERIODICO': 'refresh-cw', 'DEMISSIONAL': 'user-minus', 'RETORNO AO TRABALHO': 'undo-2', 'MUDANCA DE FUNCAO': 'shuffle', 'MONITORACAO PONTUAL': 'activity' };
const exTipoIcon = t => EX_TIPO_ICONS.some(x => x[0] === t.icone) ? t.icone : (EX_TIPO_PADRAO[IMP.normI(t.nome)] || 'file-badge');
const exStatusF = { k: 'status', l: 'Situação', t: 'select', opts: ['Ativo', 'Inativo'], def: 'Ativo', w: 'w3' };
const exCodF = prefix => ({ k: 'codigo', l: 'Código', w: 'w3', ph: 'Automático', hint: 'Gerado automaticamente se vazio' });
const exCodSave = (store, prefix) => o => { if (!o.codigo) o.codigo = exNextCode(store, prefix); };
const exEmUso = (msg, fn) => r => fn(r) ? msg : '';
Object.assign(MODS, {
  excolab: {
    titulo: 'Colaboradores', store: 'excolab', icon: 'users', noComp: true, novo: 'Novo colaborador',
    fields: [
      { t: 'sec', l: 'Identificação' }, exCodF(), { k: 'nome', l: 'Nome completo', req: true, w: 'w6' }, { k: 'cpf', l: 'CPF', t: 'cpf', req: true, w: 'w3' },
      { k: 'rg', l: 'RG', w: 'w3' }, { k: 'nascimento', l: 'Data de nascimento', t: 'date', req: true, w: 'w3', valid: v => v && v > today() ? 'Data de nascimento no futuro.' : '' }, { k: 'sexo', l: 'Sexo', t: 'select', opts: ['Masculino', 'Feminino', 'Outro / Não informado'], w: 'w3' }, { k: 'matricula', l: 'Matrícula', w: 'w3' },
      { k: 'telefone', l: 'Telefone', t: 'tel', w: 'w3' }, { k: 'email', l: 'E-mail', t: 'email', w: 'w6' }, { k: 'admissao', l: 'Data de admissão', t: 'date', w: 'w3' }, { k: 'desligamento', l: 'Data de desligamento', t: 'date', w: 'w3' },
      { t: 'sec', l: 'Função, contrato e posto' }, { k: 'funcaoId', l: 'Função', t: 'select', req: true, opts: () => exOpts('exfuncoes')(), w: 'w4' }, { k: 'cbo', l: 'CBO', w: 'w2' },
      { k: 'contratoId', l: 'Contrato / cliente', t: 'contrato', req: true, w: 'w6' }, { k: 'postoId', l: 'Posto de trabalho', t: 'select', opts: () => exSort(S.expostos.filter(exAtivo), p => p.nome).map(p => ({ v: p.id, l: p.nome + ' — ' + ctNome(p.contratoId) })), w: 'w6' },
      { k: 'supervisor', l: 'Supervisor', w: 'w3' }, { k: 'status', l: 'Situação', t: 'select', opts: EX_SITS, def: 'Ativo', w: 'w3' }, { k: 'obs', l: 'Observações', t: 'textarea', w: 'w12' }
    ],
    cols: [{ k: 'codigo', l: 'Código' }, { k: 'nome', l: 'Nome' }, { k: 'cpf', l: 'CPF' }, { k: 'fun', l: 'Função', f: r => esc(exN('exfuncoes', r.funcaoId)), v: r => exN('exfuncoes', r.funcaoId) }, ctCol, { k: 'posto', l: 'Posto', f: r => esc(exN('expostos', r.postoId)), v: r => exN('expostos', r.postoId) },
      { k: 'ult', l: 'Último ASO', f: r => fmtDate(exVenc(r).ult), v: r => exVenc(r).ult, x: r => fmtDate(exVenc(r).ult) }, { k: 'prox', l: 'Próximo exame', f: r => fmtDate(exVenc(r).prox), v: r => exVenc(r).prox, x: r => fmtDate(exVenc(r).prox) },
      { k: 'aso', l: 'ASO', f: r => exVencTag(exVenc(r).sit), v: r => exVenc(r).sit }, stCol('status', 'Situação', r => r.status || 'Ativo')],
    filtros: [{ k: 'status', l: 'Situação', opts: EX_SITS, get: r => r.status || 'Ativo' }, { k: 'aso', l: 'ASO', opts: ['Vencido', 'Vence em até 7 dias', 'Vence em até 15 dias', 'Vence em até 30 dias', 'Vence em até 60 dias', 'Em dia', 'Sem ASO registrado', 'Sem periodicidade PCMSO'], get: r => exVenc(r).sit }],
    defSort: { k: 'nome', d: 1 },
    actions: r => `<button class="btn sm" data-act="hist" title="Histórico individual">${icon('history')}</button><button class="btn sm" data-act="enc" title="Novo encaminhamento">${icon('file-plus-2')}</button>`,
    onAct: (a, r) => { if (a === 'hist') exHistColab(r.id); if (a === 'enc') exEncPara(r.id); },
    emUso: r => S.exitens.some(i => i.colabId === r.id) ? 'Este colaborador possui exames registrados: altere a situação para "Desligado" em vez de excluir.' : '',
    afterRender: m => {
      const g = n => $(`[name="${n}"]`, m.el);
      const filtraPostos = () => { const c = g('contratoId').value, sel = g('postoId'), cur = sel.value; sel.innerHTML = '<option value="">—</option>' + exSort(S.expostos.filter(p => exAtivo(p) && (!c || p.contratoId === c)), p => p.nome).map(p => `<option value="${p.id}" ${p.id === cur ? 'selected' : ''}>${esc(p.nome)}</option>`).join(''); };
      filtraPostos(); g('contratoId').addEventListener('change', () => { filtraPostos(); if (!g('supervisor').value) g('supervisor').value = exSupOf('', g('contratoId').value); });
      g('postoId').addEventListener('change', () => { if (!g('supervisor').value) g('supervisor').value = exSupOf(g('postoId').value, g('contratoId').value); });
      g('funcaoId').addEventListener('change', () => { if (!g('cbo').value) g('cbo').value = exN('exfuncoes', g('funcaoId').value, 'cbo'); });
    },
    validate: (o, r) => { const d = String(o.cpf || '').replace(/\D/g, ''); if (S.excolab.some(c => c.id !== r.id && String(c.cpf || '').replace(/\D/g, '') === d)) return 'CPF já cadastrado (duplicidade bloqueada).'; if (o.admissao && o.desligamento && o.desligamento < o.admissao) return 'Data de desligamento anterior à admissão.'; return ''; },
    customSave: async (o, r) => {
      const old = r.id ? Object.assign({}, r) : null; const isNew = !r.id;
      if (!o.codigo) o.codigo = exNextCode('excolab', 'COL'); o.cpf = maskCPF(o.cpf);
      if (!o.cbo && o.funcaoId) o.cbo = exN('exfuncoes', o.funcaoId, 'cbo'); if (!o.supervisor) o.supervisor = exSupOf(o.postoId, o.contratoId);
      if (o.desligamento && (o.status || 'Ativo') === 'Ativo') o.status = 'Desligado';
      Object.assign(r, o);
      if (old) { const ch = []; [['funcaoId', 'Função', 'exfuncoes'], ['postoId', 'Posto', 'expostos']].forEach(([k, lb, st]) => { if ((old[k] || '') !== (r[k] || '')) ch.push({ data: today(), campo: lb, de: exN(st, old[k]), para: exN(st, r[k]) }); }); if ((old.contratoId || '') !== (r.contratoId || '')) ch.push({ data: today(), campo: 'Contrato', de: ctNome(old.contratoId), para: ctNome(r.contratoId) }); if (ch.length) r.hist = (r.hist || []).concat(ch); }
      await save('excolab', r, { desc: `Colaborador ${r.nome} ${isNew ? 'cadastrado' : 'alterado'}` });
      if (old && r.hist && r.hist.length && old.hist?.length !== r.hist.length) for (const c of r.hist.slice((old.hist || []).length)) await audit('Alteração de vínculo', 'excolab', r.id, `${r.nome}: ${c.campo} "${c.de}" → "${c.para}"`);
      if (EXENC.wantColab && isNew) { EXENC.wantColab = false; exFillColab(EXENC.draft, r); }
    }
  },
  expostos: {
    titulo: 'Postos de trabalho', store: 'expostos', icon: 'map-pin', noComp: true, novo: 'Novo posto',
    fields: [exCodF(), { k: 'nome', l: 'Nome do posto', req: true, w: 'w5' }, { k: 'contratoId', l: 'Contrato', t: 'contrato', req: true, w: 'w4' }, { k: 'localizacao', l: 'Localização', w: 'w6' }, { k: 'supervisor', l: 'Supervisor', w: 'w3' }, { k: 'centroCusto', l: 'Centro de custo', w: 'w3' }, exStatusF, { k: 'obs', l: 'Observações', t: 'textarea', w: 'w12' }],
    cols: [{ k: 'codigo', l: 'Código' }, { k: 'nome', l: 'Posto' }, ctCol, { k: 'localizacao', l: 'Localização' }, { k: 'supervisor', l: 'Supervisor' }, { k: 'centroCusto', l: 'C. custo' }, { k: 'n', l: 'Colaboradores', num: true, f: r => S.excolab.filter(c => c.postoId === r.id && c.status !== 'Desligado').length, v: r => S.excolab.filter(c => c.postoId === r.id && c.status !== 'Desligado').length }, stCol('status', 'Situação', r => r.status || 'Ativo')],
    defSort: { k: 'nome', d: 1 }, validate: (o, r) => S.expostos.some(x => x.id !== r.id && x.contratoId === o.contratoId && norm(x.nome) === norm(o.nome)) ? 'Já existe um posto com este nome neste contrato.' : '', beforeSave: exCodSave('expostos', 'PST'),
    emUso: r => S.excolab.some(c => c.postoId === r.id) || S.exitens.some(i => i.postoId === r.id) ? 'Posto em uso: inative em vez de excluir.' : ''
  },
  exfuncoes: {
    titulo: 'Funções', store: 'exfuncoes', icon: 'briefcase', noComp: true, grupo: true, novo: 'Nova função',
    fields: [exCodF(), { k: 'nome', l: 'Função', req: true, w: 'w5' }, { k: 'cbo', l: 'CBO', ph: '0000-00', w: 'w2' }, { k: 'periodicidade', l: 'Periodicidade PCMSO (meses)', t: 'number', min: 0, w: 'w2', hint: 'Conforme o PCMSO' }, exStatusF, { k: 'descricao', l: 'Descrição', t: 'textarea', w: 'w12' }, { k: 'exames', l: 'Exames previstos no PCMSO (sugestão ao emitir encaminhamento)', t: 'multi', opts: () => exOpts('exexames')(), w: 'w12' }],
    cols: [{ k: 'codigo', l: 'Código' }, { k: 'nome', l: 'Função' }, { k: 'cbo', l: 'CBO' }, { k: 'periodicidade', l: 'Periodicidade', f: r => r.periodicidade ? r.periodicidade + ' meses' : '<span class="muted">— configurar</span>', v: r => num(r.periodicidade) }, { k: 'ex', l: 'Exames PCMSO', f: r => esc((r.exames || []).map(id => exN('exexames', id)).join(', ') || '—'), v: r => (r.exames || []).map(id => exN('exexames', id)).join(', ') }, { k: 'n', l: 'Colab.', num: true, f: r => S.excolab.filter(c => c.funcaoId === r.id && c.status !== 'Desligado').length, v: r => S.excolab.filter(c => c.funcaoId === r.id && c.status !== 'Desligado').length }, stCol('status', 'Situação', r => r.status || 'Ativo')],
    defSort: { k: 'nome', d: 1 }, validate: (o, r) => S.exfuncoes.some(x => x.id !== r.id && norm(x.nome) === norm(o.nome)) ? 'Função já cadastrada.' : '', beforeSave: exCodSave('exfuncoes', 'FUN'),
    emUso: r => S.excolab.some(c => c.funcaoId === r.id) || S.exitens.some(i => i.funcaoId === r.id) ? 'Função em uso: inative em vez de excluir.' : ''
  },
  extipos: {
    titulo: 'Tipos de ASO', store: 'extipos', icon: 'file-badge', noComp: true, grupo: true, novo: 'Novo tipo de ASO',
    fields: [exCodF(), { k: 'nome', l: 'Nome', req: true, w: 'w4' }, { k: 'icone', l: 'Ícone', t: 'select', opts: EX_TIPO_ICONS.map(([v, l]) => ({ v, l })), w: 'w3', hint: 'Vazio = ícone padrão do tipo' }, exStatusF, { k: 'descricao', l: 'Descrição', t: 'textarea', w: 'w12' }],
    cols: [{ k: 'codigo', l: 'Código' }, { k: 'nome', l: 'Tipo', f: r => `${icon(exTipoIcon(r))} ${esc(r.nome)}` }, { k: 'descricao', l: 'Descrição' }, { k: 'n', l: 'Encaminhamentos', num: true, f: r => S.exenc.filter(e => e.tipoAsoId === r.id).length, v: r => S.exenc.filter(e => e.tipoAsoId === r.id).length }, stCol('status', 'Situação', r => r.status || 'Ativo')],
    validate: (o, r) => S.extipos.some(x => x.id !== r.id && norm(x.nome) === norm(o.nome)) ? 'Tipo de ASO já cadastrado.' : '', beforeSave: exCodSave('extipos', 'ASO'),
    emUso: r => S.exenc.some(e => e.tipoAsoId === r.id) ? 'Tipo em uso: inative em vez de excluir.' : ''
  },
  exexames: {
    titulo: 'Exames ocupacionais', store: 'exexames', icon: 'flask-conical', noComp: true, grupo: true, novo: 'Novo exame',
    fields: [exCodF(), { k: 'nome', l: 'Exame', req: true, w: 'w5' }, { k: 'categoria', l: 'Categoria', t: 'select', opts: EX_CATS, w: 'w4' }, { k: 'valor', l: 'Valor unitário padrão (R$)', t: 'money', min: 0, w: 'w3' }, { k: 'clinicaId', l: 'Clínica padrão', t: 'select', opts: () => exOpts('exclinicas', 'fantasia')(), w: 'w4' }, { k: 'periodicidade', l: 'Periodicidade (meses)', t: 'number', min: 0, w: 'w3' }, { k: 'prazo', l: 'Prazo estimado (dias)', t: 'number', min: 0, w: 'w2' }, exStatusF, { k: 'descricao', l: 'Descrição', t: 'textarea', w: 'w12' }, { k: 'funcoesVinc', l: 'Funções vinculadas (PCMSO)', t: 'multi', opts: () => exOpts('exfuncoes')(), w: 'w12' }],
    cols: [{ k: 'codigo', l: 'Código' }, { k: 'nome', l: 'Exame' }, { k: 'categoria', l: 'Categoria' }, mCol('valor', 'Valor padrão'), { k: 'cli', l: 'Clínica', f: r => esc(exN('exclinicas', r.clinicaId, 'fantasia')), v: r => exN('exclinicas', r.clinicaId, 'fantasia') }, { k: 'prazo', l: 'Prazo (dias)', num: true }, { k: 'fv', l: 'Funções vinculadas', f: r => esc(S.exfuncoes.filter(f => (f.exames || []).includes(r.id)).map(f => f.nome).join(', ') || '—'), v: r => S.exfuncoes.filter(f => (f.exames || []).includes(r.id)).map(f => f.nome).join(', ') }, stCol('status', 'Situação', r => r.status || 'Ativo')],
    validate: (o, r) => S.exexames.some(x => x.id !== r.id && norm(x.nome) === norm(o.nome)) ? 'Exame já cadastrado.' : '',
    afterRender: (m, r) => { const box = $('[name="funcoesVinc"]', m.el); if (box && r.id) $$('input', box).forEach(i => { i.checked = S.exfuncoes.some(f => f.id === i.value && (f.exames || []).includes(r.id)); }); },
    customSave: async (o, r) => {
      const want = o.funcoesVinc || []; delete o.funcoesVinc; if (!o.codigo) o.codigo = exNextCode('exexames', 'EXM');
      Object.assign(r, o); await save('exexames', r, { desc: `Exame ${r.nome} salvo` });
      for (const f of S.exfuncoes) { const tem = (f.exames || []).includes(r.id), quer = want.includes(f.id); if (quer && !tem) { f.exames = (f.exames || []).concat(r.id); await save('exfuncoes', f, { silent: true }); } if (!quer && tem) { f.exames = f.exames.filter(x => x !== r.id); await save('exfuncoes', f, { silent: true }); } }
    },
    emUso: r => S.exitens.some(i => i.exameId === r.id) ? 'Exame já utilizado em encaminhamentos: inative em vez de excluir.' : ''
  },
  exclinicas: {
    titulo: 'Clínicas', store: 'exclinicas', icon: 'hospital', noComp: true, grupo: true, novo: 'Nova clínica',
    fields: [exCodF(), { k: 'razao', l: 'Razão social', req: true, w: 'w5' }, { k: 'fantasia', l: 'Nome fantasia', req: true, w: 'w4' }, { k: 'cnpj', l: 'CNPJ', t: 'cnpj', w: 'w3' }, { k: 'endereco', l: 'Endereço', w: 'w6' }, { k: 'municipio', l: 'Município', w: 'w3' }, { k: 'responsavel', l: 'Responsável', w: 'w3' }, { k: 'telefone', l: 'Telefone', t: 'tel', w: 'w3' }, { k: 'whatsapp', l: 'WhatsApp', t: 'tel', w: 'w3' }, { k: 'email', l: 'E-mail', t: 'email', w: 'w3' }, exStatusF, { k: 'obs', l: 'Observações', t: 'textarea', w: 'w12' }],
    cols: [{ k: 'codigo', l: 'Código' }, { k: 'fantasia', l: 'Clínica' }, { k: 'razao', l: 'Razão social' }, { k: 'cnpj', l: 'CNPJ' }, { k: 'municipio', l: 'Município' }, { k: 'telefone', l: 'Telefone' }, { k: 'np', l: 'Preços cadastrados', num: true, f: r => S.exprecos.filter(p => p.clinicaId === r.id).length, v: r => S.exprecos.filter(p => p.clinicaId === r.id).length }, stCol('status', 'Situação', r => r.status || 'Ativo')],
    validate: (o, r) => S.exclinicas.some(x => x.id !== r.id && norm(x.fantasia) === norm(o.fantasia)) ? 'Clínica já cadastrada.' : '', beforeSave: exCodSave('exclinicas', 'CLN'),
    actions: r => `<button class="btn sm" data-act="precos" title="Tabela de preços da clínica">${icon('badge-dollar-sign')}</button>`, onAct: (a, r) => { if (a === 'precos') exPrecosDlg(r.id); },
    emUso: r => S.exitens.some(i => i.clinicaId === r.id) || S.exnf.some(n => n.clinicaId === r.id) ? 'Clínica em uso: inative em vez de excluir.' : ''
  }
});
function exPrecosDlg(id) {
  const cl = exBy('exclinicas', id), ex = exSort(S.exexames.filter(exAtivo), e => e.nome);
  const m = modal({ title: 'Tabela de preços — ' + esc(cl.fantasia), size: 'lg', ic: 'badge-dollar-sign', body: `<p class="small muted" style="margin-top:0">Defina o valor de cada exame nesta clínica. Campos vazios usam o <b>valor padrão</b> do exame.</p><div class="tw" style="max-height:60vh"><table class="t"><thead><tr><th>Exame</th><th class="num">Valor padrão</th><th>Valor na clínica (R$)</th></tr></thead><tbody>${ex.map(e => { const p = S.exprecos.find(x => x.clinicaId === id && x.exameId === e.id); return `<tr><td>${esc(e.nome)}</td><td class="num">${fmtBRL(e.valor)}</td><td><input data-money data-pe="${e.id}" value="${p ? maskMoneyStr(p.valor) : ''}" style="max-width:150px"></td></tr>`; }).join('')}</tbody></table></div>`, foot: `<button class="btn" data-x>Cancelar</button><button class="btn p" id="pesv">${icon('save')} Salvar tabela</button>` });
  bindMasks(m.el);
  $('#pesv', m.el).onclick = async () => {
    for (const inp of $$('[data-pe]', m.el)) { const exId = inp.dataset.pe, cur = S.exprecos.find(x => x.clinicaId === id && x.exameId === exId), v = parseMoney(inp.value); if (v === null || inp.value.trim() === '') { if (cur) await removeRec('exprecos', cur.id, 'Preço removido'); } else { if (v < 0) return toast('Valores não podem ser negativos.', 'err'); await save('exprecos', Object.assign(cur || { clinicaId: id, exameId: exId }, { valor: v }), { silent: true }); } }
    await audit('Tabela de preços', 'exclinicas', id, 'Tabela de preços atualizada: ' + cl.fantasia); m.close(); toast('Tabela de preços salva.', 'ok'); render();
  };
}
function exHistColab(id) {
  const c = exBy('excolab', id), its = exSort(S.exitens.filter(i => i.colabId === id), i => i.dtSolic, -1), v = exVenc(c);
  modal({ title: 'Histórico individual — ' + esc(c.nome), size: 'lg', ic: 'history', body: `<div class="kpis" style="margin-bottom:12px">${kpiHTML([['Último ASO', fmtDate(v.ult), 'calendar-check', 'var(--verde)'], ['Próximo exame', fmtDate(v.prox), 'calendar-clock', 'var(--navy)'], ['Situação do ASO', esc(v.sit), 'shield-check', v.sit === 'Vencido' ? 'var(--err)' : 'var(--cinza)'], ['Exames solicitados', its.length, 'clipboard-list', 'var(--cinza)']])}</div>
    <div class="tw"><table class="t"><thead><tr><th>Encaminhamento</th><th>Solicitação</th><th>Tipo ASO</th><th>Exame</th><th>Status</th><th>Realização</th><th>ASO recebido</th></tr></thead><tbody>${its.map(i => `<tr><td>${esc(exEncNum(i))}</td><td>${fmtDate(i.dtSolic)}</td><td>${esc(exN('extipos', i.tipoAsoId))}</td><td>${esc(exN('exexames', i.exameId))}</td><td>${exStTag(i.status)}</td><td>${fmtDate(i.dtReal)}</td><td>${fmtDate(i.dtASO)}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">Sem exames solicitados.</td></tr>'}</tbody></table></div>
    <h4 style="margin:14px 0 6px">Alterações de função, posto e contrato</h4><ul class="small" style="padding-left:18px;margin:0">${(c.hist || []).map(h => `<li>${fmtDate(h.data)} — ${esc(h.campo)}: ${esc(h.de || '—')} → ${esc(h.para || '—')}</li>`).join('') || '<li class="muted">Nenhuma alteração registrada.</li>'}</ul>` });
}

/* ---------- Encaminhamento para ASO ---------- */
const EXENC = { tab: 'novo', draft: null, wantColab: false };
function exNewDraft() { const c = exCfg(), cl = S.exclinicas.find(x => exAtivo(x) && /segclin/i.test(x.fantasia)) || S.exclinicas.find(exAtivo); return { data: today(), clinicaId: cl ? cl.id : '', validadeDias: num(c.validadePadrao) || 30, exames: [], solicitante: c.solicitante || (SESS.nome || ''), gerente: c.gerente || '', gerenteEmail: c.gerenteEmail || '', outros: '', obs: '', tipoAsoId: '', colabId: '', funcaoId: '', contratoId: '', postoId: '', supervisor: '', dataPrevista: '', empresaId: empDef() }; }
const exValEnc = (d, id) => d.valores && has(d.valores[id]) ? num(d.valores[id]) : exPreco(d.clinicaId, id);
const exEncTotal = d => sum(d.exames || [], id => exValEnc(d, id));
const exValidade = d => d.data && d.validadeDias ? addDays(d.data, +d.validadeDias) : '';
function exFillColab(d, c) { d.colabId = c.id; d.funcaoId = c.funcaoId || ''; d.contratoId = c.contratoId || ''; d.postoId = c.postoId || ''; d.supervisor = c.supervisor || exSupOf(c.postoId, c.contratoId); d.empresaId = (ct(c.contratoId) || {}).empresaId || d.empresaId; }
function exNextSeq(ano, empresaId) { return Math.max(0, ...S.exenc.filter(e => e.ano === ano && (e.empresaId || '') === (empresaId || '')).map(e => e.seq || 0)) + 1; }
const exEmpEnc = d => d.empresaId || (ct(d.contratoId) || {}).empresaId || '';
function exHeadHTML(d, numero, cancelado) {
  const e = exEmpEnc(d), g = exGrupo(e), logo = (emp(e) || {}).logo || (g ? logoGrupo(g) : '') || '', cl = exBy('exclinicas', d.clinicaId) || {};
  return `<div class="exh"><div class="exh-b"><div class="exh-logo">${logo ? `<img src="${logo}" alt="">` : icon('building-2')}</div><div class="exh-tx"><p class="exh-co">${esc(exEmpNome(e) || 'Selecione o contrato para definir a empresa')}</p><h1>Encaminhamento para ASO</h1><p class="exh-sub">Atestado de Saúde Ocupacional · Documento oficial de encaminhamento</p></div><div class="exh-bd"><span class="exh-tag">${esc(cl.fantasia || 'CLÍNICA')}</span><span class="exh-num">${esc(numero)}</span>${cancelado ? '<span class="exh-tag" style="background:#dc2626">CANCELADO</span>' : ''}</div></div></div>`;
}
const exSec = (n, t, body) => `<div class="exs"><div class="exs-l"><span>${n}</span><h2>${t}</h2></div>${body}</div>`;
const exClinicBox = cl => `<div class="ex-clinic"><span>${icon('hospital')}</span><div><b>${esc(cl.fantasia || '')} — Clínica de Medicina do Trabalho</b><p>Encaminhamos o colaborador abaixo identificado para a realização de exame <strong>ASO – Atestado de Saúde Ocupacional</strong>, conforme determinação da <strong>NR-7 (PCMSO)</strong>. Solicitamos o retorno do atestado devidamente assinado pelo médico do trabalho responsável.</p></div></div>`;
function exEncFormHTML(d) {
  const c = exBy('excolab', d.colabId) || {}, cl = exBy('exclinicas', d.clinicaId) || {}, fn = exBy('exfuncoes', d.funcaoId) || {};
  const colabs = exSort(S.excolab.filter(x => (x.status !== 'Desligado' || x.id === d.colabId) && matchEmp(x)), x => x.nome);
  const postos = S.expostos.filter(p => exAtivo(p) && (!d.contratoId || p.contratoId === d.contratoId));
  const ano = (d.data || today()).slice(0, 4);
  const numero = d.numero ? 'Nº ' + d.numero.replace('/', ' / ') : 'Nº ' + String(exNextSeq(+ano, exEmpEnc(d))).padStart(4, '0') + ' / ' + ano + ' (prévia)';
  const tipos = exSort(S.extipos.filter(t => exAtivo(t) || t.id === d.tipoAsoId), t => t.codigo || t.nome), exs = S.exexames.filter(e => exAtivo(e) || (d.exames || []).includes(e.id));
  const F = (l, inner, w = 'w6', req) => `<div class="f ${w}"><label>${l}${req ? ' <span class="rq">*</span>' : ''}</label>${inner}</div>`;
  const ro = v => `<input readonly value="${esc(v || '')}">`;
  const ctE = (ct(d.contratoId) || {}).empresaId;
  return exHeadHTML(d, numero, d.status === 'Cancelado') + `<div class="exc" id="exForm">
   ${exSec(1, 'Clínica destinatária', `<div class="fg" style="margin-bottom:10px">${F('Clínica', `<select id="e_clinicaId">${S.exclinicas.filter(x => exAtivo(x) || x.id === d.clinicaId).map(x => `<option value="${x.id}" ${x.id === d.clinicaId ? 'selected' : ''}>${esc(x.fantasia)}</option>`).join('') || '<option value="">Cadastre uma clínica</option>'}</select>`, 'w6', true)}</div>${exClinicBox(cl)}`)}
   ${exSec(2, 'Dados do colaborador', `<div class="fg">${F('Colaborador (digite nome, CPF ou matrícula)', `<div class="row" style="flex-wrap:nowrap"><input id="e_colab" list="e_colabs" placeholder="Selecione ou busque o colaborador" value="${esc(c.nome ? c.nome + ' — ' + c.cpf : '')}" style="flex:1"><button type="button" class="btn sm" id="e_novoColab">${icon('user-plus')} Novo</button></div><datalist id="e_colabs">${colabs.map(x => `<option value="${esc(x.nome + ' — ' + x.cpf)}">${esc(x.matricula || '')}</option>`).join('')}</datalist>`, 'w12', true)}
     ${F('CPF', ro(c.cpf), 'w3')}${F('RG', ro(c.rg), 'w3')}${F('Data de nascimento', ro(fmtDate(c.nascimento)), 'w3')}${F('Sexo', ro(c.sexo), 'w3')}${F('Matrícula', ro(c.matricula), 'w3')}${F('Data de admissão', ro(fmtDate(c.admissao)), 'w3')}</div>`)}
   ${exSec(3, 'Função e contrato', `<div class="fg">${F('Função / cargo', `<select id="e_funcaoId"><option value="">Selecione a função…</option>${S.exfuncoes.filter(f => exAtivo(f) || f.id === d.funcaoId).map(f => `<option value="${f.id}" ${f.id === d.funcaoId ? 'selected' : ''}>${esc(f.nome)}</option>`).join('')}</select>`, 'w6', true)}${F('CBO (código da função)', ro(fn.cbo), 'w3')}
     ${F('Contrato / cliente', `<select id="e_contratoId">${optList(ctOpts('Selecione o contrato…'), d.contratoId)}</select>`, 'w6', true)}${F('Empresa emissora', ctE ? ro(exEmpNome(ctE)) : `<select id="e_empresaId">${optList(empOpts('Selecione…'), d.empresaId)}</select>`, 'w6', true)}
     ${F('Posto de trabalho', `<select id="e_postoId"><option value="">${postos.length ? 'Selecione o posto…' : 'Sem postos cadastrados neste contrato'}</option>${postos.map(p => `<option value="${p.id}" ${p.id === d.postoId ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select>`, 'w6')}${F('Supervisor', `<input id="e_supervisor" value="${esc(d.supervisor || '')}">`, 'w3')}${F('Centro de custo', ro(exCcOf(d.postoId, d.contratoId)), 'w3')}</div>`)}
   ${exSec(4, 'Tipo de ASO <span style="color:var(--err)">*</span>', `<div class="ex-tipos">${tipos.map(t => `<label class="ex-tipo"><input type="radio" name="e_tipo" value="${t.id}" ${t.id === d.tipoAsoId ? 'checked' : ''}><span>${icon(exTipoIcon(t))}${esc(t.nome)}</span></label>`).join('') || '<span class="muted small">Cadastre os tipos de ASO.</span>'}</div>`)}
   ${exSec(5, 'Exames solicitados', `<div class="row" style="margin-bottom:10px"><button type="button" class="btn sm" id="e_sugerir">${icon('wand-2')} Sugerir exames previstos para a função (PCMSO)</button><span class="small muted">A sugestão não substitui a validação médica do PCMSO — confirme a seleção. O valor de cada exame marcado pode ser editado.</span></div>
     <div class="ex-exs">${exs.map(e => { const on = (d.exames || []).includes(e.id), alt = on && d.valores && has(d.valores[e.id]) && num(d.valores[e.id]) !== exPreco(d.clinicaId, e.id); return `<div class="ex-exw"><label class="ex-ex"><input type="checkbox" value="${e.id}" ${on ? 'checked' : ''}><span><i></i>${esc(e.nome)}${on ? '' : `<em>${fmtBRL(exPreco(d.clinicaId, e.id))}</em>`}</span></label>${on ? `<div class="ex-val"><span>R$</span><input data-exv="${e.id}" data-money inputmode="decimal" value="${maskMoneyStr(exValEnc(d, e.id))}" title="Valor deste exame neste encaminhamento">${alt ? `<small title="Valor da tabela: ${fmtBRL(exPreco(d.clinicaId, e.id))}">editado</small>` : ''}</div>` : ''}</div>`; }).join('') || '<span class="muted small">Cadastre os exames.</span>'}</div>
     <div class="row" style="justify-content:space-between;margin:10px 0"><span class="small muted">${(d.exames || []).length} exame(s) selecionado(s)</span><b style="color:var(--verde)">Total previsto: ${fmtBRL(exEncTotal(d))}</b></div>
     <div class="fg">${F('Outros exames / observações', `<textarea id="e_outros" placeholder="Exames adicionais ou observações relevantes (não registre diagnósticos)…">${esc(d.outros || '')}</textarea>`, 'w12')}</div>`)}
   ${exSec(6, 'Data e observações', `<div class="fg">${F('Data de emissão', `<input type="date" id="e_data" value="${d.data || ''}">`, 'w3', true)}${F('Competência (solicitação)', ro(exComp(d.data)), 'w3')}${F('Validade do encaminhamento', `<select id="e_validadeDias">${[15, 30, 60].map(v => `<option value="${v}" ${+d.validadeDias === v ? 'selected' : ''}>${v} dias</option>`).join('')}</select>`, 'w3')}${F('Válido até', ro(fmtDate(exValidade(d))), 'w3')}
     ${F('Data prevista de realização', `<input type="date" id="e_dataPrevista" value="${d.dataPrevista || ''}">`, 'w3')}${F('Responsável RH (solicitante)', `<input id="e_solicitante" value="${esc(d.solicitante || '')}">`, 'w4')}${F('Gerente administrativo', `<input id="e_gerente" value="${esc(d.gerente || '')}">`, 'w5')}${F('Observações gerais', `<textarea id="e_obs">${esc(d.obs || '')}</textarea>`, 'w12')}</div>`)}
   <div class="ex-sig"><div><b>${esc(d.solicitante || '')}</b>Responsável RH (solicitante)</div><div><b>${esc(d.gerente || '')}</b>Gerente administrativo</div><div><b>&nbsp;</b>Assinatura do colaborador</div></div>
   <div class="ex-act"><button class="btn" id="e_limpar">${icon('rotate-ccw')} Limpar</button>${d.id ? `<button class="btn" id="e_dup">${icon('copy')} Duplicar</button>${d.status !== 'Cancelado' ? `<button class="btn d" id="e_cancel">${icon('ban')} Cancelar encaminhamento</button>` : ''}` : ''}<button class="btn" id="e_salvar">${icon('save')} Salvar</button><button class="btn" id="e_print">${icon('printer')} Imprimir</button><button class="btn" id="e_pdf">${icon('file-down')} Salvar em PDF</button><button class="btn p" id="e_gerar">${icon('file-check')} Gerar encaminhamento</button></div></div>
  <p class="small muted" style="text-align:center;margin-top:10px">Documento de uso interno: entregar à clínica junto com documento de identificação do colaborador. Controle administrativo — não registre diagnósticos.</p>`;
}
function exEncRead(root) {
  const d = EXENC.draft, g = id => { const e = $('#' + id, root); return e ? e.value : undefined; };
  ['clinicaId', 'funcaoId', 'contratoId', 'postoId', 'supervisor', 'outros', 'obs', 'data', 'dataPrevista', 'solicitante', 'gerente', 'empresaId'].forEach(k => { const v = g('e_' + k); if (v !== undefined) d[k] = v; });
  const v = g('e_validadeDias'); if (v) d.validadeDias = +v;
  const t = $('input[name="e_tipo"]:checked', root); d.tipoAsoId = t ? t.value : '';
  d.exames = $$('.ex-exs input[type=checkbox]:checked', root).map(i => i.value);
  const vals = {}; $$('[data-exv]', root).forEach(i => { const v = parseMoney(i.value); if (v !== null && d.exames.includes(i.dataset.exv) && Math.abs(v - exPreco(d.clinicaId, i.dataset.exv)) > 0.004) vals[i.dataset.exv] = v; }); d.valores = vals;
  const ce = (ct(d.contratoId) || {}).empresaId; if (ce) d.empresaId = ce;
}
async function exEncSave(root, silent) {
  if (root) exEncRead(root); const d = EXENC.draft, errs = [];
  if (!d.colabId) errs.push('Selecione o colaborador'); if (!d.funcaoId) errs.push('Selecione a função'); if (!d.contratoId) errs.push('Selecione o contrato');
  if (!exEmpEnc(d)) errs.push('Defina a empresa emissora (Gradual ou Corin)');
  if (!d.tipoAsoId) errs.push('Selecione o tipo de ASO'); if (!d.clinicaId) errs.push('Selecione a clínica'); if (!d.data) errs.push('Informe a data de emissão');
  if (!d.exames.length) errs.push('Selecione ao menos um exame'); if (d.dataPrevista && d.data && d.dataPrevista < d.data) errs.push('Data prevista anterior à emissão');
  if (errs.length) { toast(errs.join('<br>'), 'err', 6000); return null; }
  const dups = d.exames.filter(x => S.exitens.some(i => i.colabId === d.colabId && i.exameId === x && EX_OPEN.includes(i.status) && i.encId !== d.id));
  if (dups.length && !await confirmDlg(`Já existe(m) exame(s) <b>em aberto</b> para este colaborador: <b>${esc(dups.map(x => exN('exexames', x)).join(', '))}</b>.<br>Deseja emitir mesmo assim?`, { ok: 'Emitir mesmo assim' })) return null;
  const isNew = !d.id, ano = +d.data.slice(0, 4);
  const enc = Object.assign({}, d); enc.empresaId = exEmpEnc(d);
  if (isNew) { enc.id = uid(); enc.ano = ano; enc.seq = exNextSeq(ano, enc.empresaId); enc.numero = String(enc.seq).padStart(4, '0') + '/' + ano; enc.status = 'Emitido'; enc.assin = { status: 'Pendente', solicitadaEm: Date.now(), hist: [{ ts: Date.now(), acao: 'Gerado — aguardando assinatura do gerente', quem: SESS.nome || '' }] }; }
  else { const prev = exBy('exenc', enc.id); if (prev) { enc.assin = prev.assin; enc.anexos = prev.anexos; } if (prev && prev.assin && prev.assin.status === 'Assinado' && exHashEnc(prev) !== exHashEnc(enc)) { enc.assin = Object.assign({}, prev.assin, { status: 'Pendente', hist: (prev.assin.hist || []).concat({ ts: Date.now(), acao: 'Alterado após assinatura — assinatura desfeita', quem: SESS.nome || '' }) }); delete enc.assin.cod; toast('O encaminhamento foi alterado depois de assinado: ele voltou a aguardar assinatura do gerente.', 'warn', 7000); } }
  enc.comp = exComp(enc.data); enc.validade = exValidade(enc); enc.centroCusto = exCcOf(enc.postoId, enc.contratoId); enc.total = exEncTotal(enc);
  const c = exBy('excolab', enc.colabId), fn = exBy('exfuncoes', enc.funcaoId); enc.cbo = fn ? fn.cbo : ''; enc.nomeColab = c ? c.nome : '';
  const cur = S.exitens.filter(i => i.encId === enc.id);
  for (const it of cur) {
    if (!enc.exames.includes(it.exameId)) { if (it.status === 'Realizado') { enc.exames.push(it.exameId); toast('Exame já realizado não pode ser removido: ' + exN('exexames', it.exameId), 'warn'); } else await removeRec('exitens', it.id, `Exame ${exN('exexames', it.exameId)} removido do encaminhamento ${enc.numero}`); }
    else if (it.status !== 'Realizado' && it.status !== 'Cancelado') { Object.assign(it, { clinicaId: enc.clinicaId, tipoAsoId: enc.tipoAsoId, contratoId: enc.contratoId, postoId: enc.postoId, funcaoId: enc.funcaoId, empresaId: enc.empresaId, valor: exValEnc(enc, it.exameId), dtSolic: enc.data }); await save('exitens', it, { silent: true }); }
  }
  const novos = enc.exames.filter(x => !cur.some(i => i.exameId === x)).map(x => ({ id: uid(), encId: enc.id, colabId: enc.colabId, exameId: x, contratoId: enc.contratoId, postoId: enc.postoId, funcaoId: enc.funcaoId, tipoAsoId: enc.tipoAsoId, clinicaId: enc.clinicaId, empresaId: enc.empresaId, status: 'Solicitado', dtSolic: enc.data, dtAgend: '', dtReal: '', dtASO: '', valor: exValEnc(enc, x), responsavel: enc.solicitante || '' }));
  if (novos.length) await saveMany('exitens', novos);
  await save('exenc', enc, { desc: `Encaminhamento ${enc.numero} ${isNew ? 'emitido' : 'alterado'} (${c ? c.nome : ''}) — ${enc.exames.length} exame(s) — ${exN('extipos', enc.tipoAsoId)} — ${exEmpNome(enc.empresaId)}` });
  EXENC.draft = JSON.parse(JSON.stringify(enc)); if (!silent) toast(`Encaminhamento ${enc.numero} ${isNew ? 'salvo' : 'atualizado'}.`, 'ok'); return enc;
}
async function exEncCancel(id) {
  const e = exBy('exenc', id); if (e.status === 'Cancelado') return toast('Já cancelado.', 'warn');
  if (!await confirmDlg(`Cancelar o encaminhamento <b>${esc(e.numero)}</b>? Os exames ainda não realizados serão marcados como <b>Cancelado</b> (continuam contando como solicitados nos indicadores).`, { danger: true, ok: 'Cancelar encaminhamento' })) return;
  e.status = 'Cancelado'; await save('exenc', e, { desc: 'Encaminhamento ' + e.numero + ' cancelado' });
  for (const it of S.exitens.filter(i => i.encId === id && i.status !== 'Realizado' && i.status !== 'Cancelado')) { it.status = 'Cancelado'; await save('exitens', it, { silent: true }); }
  toast('Encaminhamento cancelado.', 'ok'); if (EXENC.draft && EXENC.draft.id === id) EXENC.draft = JSON.parse(JSON.stringify(e)); render();
}
function exEncDup(id) { const e = exBy('exenc', id); EXENC.draft = Object.assign(exNewDraft(), { colabId: e.colabId, funcaoId: e.funcaoId, contratoId: e.contratoId, postoId: e.postoId, supervisor: e.supervisor, tipoAsoId: e.tipoAsoId, clinicaId: e.clinicaId, exames: [...e.exames], outros: e.outros, obs: e.obs, validadeDias: e.validadeDias, empresaId: e.empresaId, gerente: e.gerente || exCfg().gerente || '' }); EXENC.tab = 'novo'; go('exenc'); toast('Encaminhamento duplicado como rascunho: revise e salve.', 'ok'); }
function exEncPara(colabId) { const c = exBy('excolab', colabId), d = exNewDraft(); exFillColab(d, c); const t = S.extipos.find(x => x.nome === 'Periódico'); if (t) d.tipoAsoId = t.id; const f = exBy('exfuncoes', c.funcaoId); if (f) d.exames = (f.exames || []).filter(x => exBy('exexames', x)); EXENC.draft = d; EXENC.tab = 'novo'; go('exenc'); }
/* documento (visualização / impressão) */
function exDocHTML(e) {
  const c = exBy('excolab', e.colabId) || {}, cl = exBy('exclinicas', e.clinicaId) || {};
  const tipos = exSort(S.extipos.filter(t => exAtivo(t) || t.id === e.tipoAsoId), t => t.codigo || t.nome), exs = S.exexames.filter(x => exAtivo(x) || e.exames.includes(x.id));
  const K = (l, v, full) => `<div class="${full ? 'full' : ''}"><small>${l}</small>${esc(v || '—')}</div>`;
  return `<div class="exdoc">${exHeadHTML(e, 'Nº ' + e.numero.replace('/', ' / '), e.status === 'Cancelado')}<div class="exc">
   ${exSec(1, 'Clínica destinatária', exClinicBox(cl))}
   ${exSec(2, 'Dados do colaborador', `<div class="ex-kv">${K('Nome completo', c.nome, 1)}${K('CPF', c.cpf)}${K('RG', c.rg)}${K('Data de nascimento', fmtDate(c.nascimento))}${K('Sexo', c.sexo)}${K('Matrícula', c.matricula)}${K('Data de admissão', fmtDate(c.admissao))}</div>`)}
   ${exSec(3, 'Função e contrato', `<div class="ex-kv">${K('Função / cargo', exN('exfuncoes', e.funcaoId))}${K('CBO', e.cbo)}${K('Contrato / cliente', ctNome(e.contratoId))}${K('Posto de trabalho', exN('expostos', e.postoId))}${K('Supervisor', e.supervisor)}${K('Centro de custo', e.centroCusto)}</div>`)}
   ${exSec(4, 'Tipo de ASO', `<div class="ex-tipos">${tipos.map(t => `<div class="ex-tipo"><span class="${t.id === e.tipoAsoId ? 'sel' : ''}">${icon(exTipoIcon(t))}${esc(t.nome)}</span></div>`).join('')}</div>`)}
   ${exSec(5, 'Exames solicitados', `<div class="ex-exs">${exs.map(x => `<div class="ex-ex"><span class="${e.exames.includes(x.id) ? 'sel' : ''}"><i></i>${esc(x.nome)}</span></div>`).join('')}</div><div class="ex-kv" style="margin-top:10px">${K('Outros exames / observações', e.outros, 1)}</div>`)}
   ${exSec(6, 'Data e observações', `<div class="ex-kv">${K('Data de emissão', fmtDate(e.data))}${K('Validade do encaminhamento', e.validadeDias + ' dias (até ' + fmtDate(e.validade) + ')')}${K('Data prevista de realização', fmtDate(e.dataPrevista))}${K('Competência', e.comp)}${K('Observações gerais', e.obs, 1)}</div>`)}
   <div class="ex-sig"><div><b>${esc(e.solicitante || '')}</b>Responsável RH (solicitante)</div><div><b>${esc(e.gerente || '')}</b>Gerente administrativo${e.assin && e.assin.status === 'Assinado' ? `<em class="ex-ass">${icon('badge-check')} ${e.assin.externo ? 'Documento assinado anexado' : 'Assinado eletronicamente'} em ${fmtDT(e.assin.em)}${e.assin.cod ? ' · Cód. ' + e.assin.cod : ''}</em>` : `<em class="ex-ass pend">Aguardando assinatura</em>`}</div><div><b>&nbsp;</b>Assinatura do colaborador</div></div></div>
   <p class="exdoc-foot"><b>${esc(exEmpNome(e.empresaId))}</b> · Documento de encaminhamento para realização de ASO · Clínica credenciada: <b>${esc(cl.fantasia || '')}</b> · Conforme NR-7 / PCMSO<br>Uso interno — entregar à clínica junto com documento de identificação do colaborador.</p></div>`;
}
function exShowDoc(id) {
  const e = exBy('exenc', id);
  const m = modal({ title: 'Encaminhamento ' + esc(e.numero) + ' — ' + esc(exEmpNome(e.empresaId)), size: 'lg', ic: 'file-check', body: exDocHTML(e), foot: `<button class="btn" data-x>Fechar</button><button class="btn" id="dpdf">${icon('file-down')} Salvar em PDF</button><button class="btn p" id="dprt">${icon('printer')} Imprimir</button>` });
  $('#dpdf', m.el).onclick = () => exPdfEnc(id); $('#dprt', m.el).onclick = () => exPrintEnc(id);
}
function exPrintEnc(id) {
  const e = exBy('exenc', id), w = window.open('', '_blank'); if (!w) return toast('Permita pop-ups para imprimir.', 'warn');
  const css = [...document.styleSheets].map(s => { try { return [...s.cssRules].map(r => r.cssText).join('\n'); } catch (x) { return ''; } }).join('\n');
  const tmp = document.createElement('div'); tmp.style.cssText = 'position:absolute;left:-9999px'; tmp.innerHTML = exDocHTML(e); document.body.appendChild(tmp); refreshIcons(tmp); const docH = tmp.innerHTML; tmp.remove();
  w.document.write(`<html><head><title>Encaminhamento ${esc(e.numero)}</title><style>${css}\nbody{background:#fff;padding:0;margin:0}.exdoc{max-width:820px;margin:0 auto;font-size:12px}@page{size:A4;margin:10mm}</style></head><body>${docH}<script>window.onload=()=>setTimeout(()=>window.print(),300)<\/script></body></html>`); w.document.close();
  audit('Impressão', 'exenc', id, 'Impressão do encaminhamento ' + e.numero);
}
function exLogoPng(src) { return new Promise(res => { if (!src) return res(null); const img = new Image(); img.onload = () => { try { const c = document.createElement('canvas'); c.width = 240; c.height = 240 * (img.naturalHeight / img.naturalWidth || 1); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); res({ d: c.toDataURL('image/png'), r: c.height / c.width }); } catch (e) { res(null); } }; img.onerror = () => res(null); img.src = src; }); }
async function exPdfEnc(id, opt = {}) {
  if (!libOk('jspdf')) return toast('Biblioteca de PDF indisponível (requer internet).', 'err');
  const e = exBy('exenc', id), c = exBy('excolab', e.colabId) || {}, cl = exBy('exclinicas', e.clinicaId) || {}, g = exGrupo(e.empresaId);
  const logo = await exLogoPng((emp(e.empresaId) || {}).logo || (g ? logoGrupo(g) : ''));
  const doc = new jspdf.jsPDF({ unit: 'mm', format: 'a4' }), W = 210, M = 14; let y = 0;
  const NV = [10, 45, 94], VD = [15, 90, 97], GR = [138, 146, 153];
  doc.setFillColor(...NV); doc.rect(0, 0, W, 36, 'F'); doc.setFillColor(...VD); doc.rect(0, 34, W, 2, 'F');
  if (logo) { doc.setFillColor(255, 255, 255); doc.roundedRect(M, 6, 24, 24, 2, 2, 'F'); const h = Math.min(20, 20 * logo.r), w = h / logo.r; try { doc.addImage(logo.d, 'PNG', M + 12 - w / 2, 18 - h / 2, w, h); } catch (x) { } }
  doc.setTextColor(180, 205, 230); doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.text(exEmpNome(e.empresaId).toUpperCase(), 44, 13);
  doc.setTextColor(255, 255, 255); doc.setFontSize(18); doc.text('Encaminhamento para ASO', 44, 21);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(200, 215, 230); doc.text('Atestado de Saúde Ocupacional · Documento oficial de encaminhamento', 44, 27);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(255, 255, 255); doc.text((cl.fantasia || '').toUpperCase(), W - M, 13, { align: 'right' });
  doc.setFontSize(11); doc.text('Nº ' + e.numero.replace('/', ' / '), W - M, 21, { align: 'right' }); if (e.status === 'Cancelado') { doc.setTextColor(255, 120, 100); doc.text('CANCELADO', W - M, 28, { align: 'right' }); }
  y = 44;
  const need = h => { if (y + h > 280) { doc.addPage(); y = 16; } };
  const sec = (n, t) => { need(14); doc.setFillColor(...NV); doc.circle(M + 3, y, 3, 'F'); doc.setTextColor(255, 255, 255); doc.setFontSize(7.5); doc.setFont('helvetica', 'bold'); doc.text(String(n), M + 3, y + 1, { align: 'center' }); doc.setTextColor(...NV); doc.setFontSize(9); doc.text(t.toUpperCase(), M + 9, y + 1.2); y += 7; };
  const kv = (l, v, x, w) => { doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor(...GR); doc.text(l.toUpperCase(), x, y); doc.setFontSize(9); doc.setTextColor(30, 30, 30); doc.text(doc.splitTextToSize(String(v || '—'), w - 2)[0], x, y + 4.5); doc.setDrawColor(200); doc.line(x, y + 6, x + w - 4, y + 6); };
  const row2 = (a, b) => { need(10); kv(a[0], a[1], M, 90); if (b) kv(b[0], b[1], M + 92, 90); y += 9.5; };
  sec(1, 'Clínica destinatária'); doc.setFillColor(226, 239, 240); doc.setDrawColor(190, 220, 222); doc.roundedRect(M, y - 2, W - 2 * M, 20, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...VD); doc.text((cl.fantasia || '') + ' – Clínica de Medicina do Trabalho', M + 4, y + 3);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.8); doc.setTextColor(40, 70, 75); doc.text(doc.splitTextToSize('Encaminhamos o colaborador abaixo identificado para a realização de exame ASO – Atestado de Saúde Ocupacional, conforme determinação da NR-7 (PCMSO). Solicitamos o retorno do atestado devidamente assinado pelo médico do trabalho responsável.', W - 2 * M - 8), M + 4, y + 8); y += 23;
  sec(2, 'Dados do colaborador'); need(10); kv('Nome completo', c.nome, M, 180); y += 9.5;
  row2(['CPF', c.cpf], ['RG', c.rg]); row2(['Data de nascimento', fmtDate(c.nascimento)], ['Sexo', c.sexo]); row2(['Matrícula', c.matricula], ['Data de admissão', fmtDate(c.admissao)]);
  sec(3, 'Função e contrato'); row2(['Função / cargo', exN('exfuncoes', e.funcaoId)], ['CBO', e.cbo]); row2(['Contrato / cliente', ctNome(e.contratoId)], ['Posto de trabalho', exN('expostos', e.postoId)]); row2(['Supervisor', e.supervisor], ['Centro de custo', e.centroCusto]);
  sec(4, 'Tipo de ASO'); const tipos = exSort(S.extipos.filter(t => exAtivo(t) || t.id === e.tipoAsoId), t => t.codigo || t.nome); need(Math.ceil(tipos.length / 3) * 10 + 4);
  tipos.forEach((t, i) => { const x = M + (i % 3) * 61, yy = y + Math.floor(i / 3) * 10, sel = t.id === e.tipoAsoId; if (sel) { doc.setFillColor(...NV); doc.roundedRect(x, yy - 3, 58, 8, 1.5, 1.5, 'F'); doc.setTextColor(255, 255, 255); } else { doc.setDrawColor(200); doc.roundedRect(x, yy - 3, 58, 8, 1.5, 1.5, 'S'); doc.setTextColor(60, 60, 60); } doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.text(t.nome.toUpperCase(), x + 29, yy + 1.8, { align: 'center' }); });
  y += Math.ceil(tipos.length / 3) * 10 + 4;
  sec(5, 'Exames solicitados'); const exs = S.exexames.filter(x => exAtivo(x) || e.exames.includes(x.id)); need(Math.ceil(exs.length / 3) * 8 + 4);
  exs.forEach((x, i) => { const xx = M + (i % 3) * 61, yy = y + Math.floor(i / 3) * 8, sel = e.exames.includes(x.id); if (sel) { doc.setFillColor(...VD); doc.rect(xx, yy - 3, 4, 4, 'F'); doc.setTextColor(255); doc.setFontSize(7); doc.text('x', xx + 1.2, yy + .2); } else { doc.setDrawColor(150); doc.rect(xx, yy - 3, 4, 4, 'S'); } doc.setTextColor(...(sel ? VD : [70, 70, 70])); doc.setFont('helvetica', sel ? 'bold' : 'normal'); doc.setFontSize(8); doc.text(doc.splitTextToSize(x.nome, 52)[0], xx + 6, yy); });
  y += Math.ceil(exs.length / 3) * 8 + 2; if (e.outros) { need(12); kv('Outros exames / observações', e.outros, M, 180); y += 11; }
  sec(6, 'Data e observações'); row2(['Data de emissão', fmtDate(e.data)], ['Validade', e.validadeDias + ' dias (até ' + fmtDate(e.validade) + ')']); row2(['Data prevista de realização', fmtDate(e.dataPrevista)], ['Competência', e.comp]);
  need(24); if (e.obs) { const ls = doc.splitTextToSize(e.obs, 176); doc.setFontSize(6.5); doc.setTextColor(...GR); doc.text('OBSERVAÇÕES GERAIS', M, y); doc.setFontSize(9); doc.setTextColor(30); doc.text(ls.slice(0, 4), M, y + 4.5); y += 6 + Math.min(4, ls.length) * 4; }
  need(24); y += 12; [[e.solicitante, 'Responsável RH (solicitante)'], [e.gerente, 'Gerente administrativo'], ['', 'Assinatura do colaborador']].forEach((s, i) => { const x = M + i * 61; doc.setDrawColor(...GR); doc.line(x, y, x + 56, y); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(40); if (s[0]) doc.text(s[0], x + 28, y - 1.5, { align: 'center' }); doc.setFontSize(6.5); doc.setTextColor(...GR); doc.text(s[1].toUpperCase(), x + 28, y + 3.5, { align: 'center' }); if (i === 1 && e.assin && e.assin.status === 'Assinado') { doc.setFontSize(6); doc.setTextColor(...VD); doc.text(doc.splitTextToSize((e.assin.externo ? 'Documento assinado anexado em ' : 'Assinado eletronicamente em ') + fmtDT(e.assin.em) + (e.assin.cod ? ' · Cód. ' + e.assin.cod : ''), 58), x + 28, y + 7, { align: 'center' }); } });
  const pc = doc.getNumberOfPages(); for (let p = 1; p <= pc; p++) { doc.setPage(p); doc.setFontSize(6.8); doc.setTextColor(...GR); doc.text(exEmpNome(e.empresaId) + ' · Encaminhamento para ASO · Clínica: ' + (cl.fantasia || '') + ' · NR-7 / PCMSO · Uso interno – entregar com documento de identificação', W / 2, 290, { align: 'center' }); doc.text(`Página ${p}/${pc}`, W - M, 294, { align: 'right' }); }
  if (opt.blob) return doc.output('blob');
  doc.save('Encaminhamento_ASO_' + (g || 'Empresa') + '_' + e.numero.replace('/', '-') + '.pdf'); audit('PDF', 'exenc', id, 'PDF do encaminhamento ' + e.numero + ' gerado'); toast('PDF gerado.', 'ok');
}
/* ---------- Assinatura do gerente administrativo ---------- */
const exAssinSt = e => e.status === 'Cancelado' ? 'Cancelado' : ((e.assin || {}).status || 'Pendente');
const exAssinTag = e => { const st = exAssinSt(e); return `<span class="tag ${st === 'Assinado' ? 'ok' : st === 'Cancelado' ? '' : 'warn'}">${st === 'Pendente' ? 'Aguardando assinatura' : esc(st)}</span>`; };
const exAssinTxt = e => e.assin && e.assin.status === 'Assinado' ? `Assinado eletronicamente por ${e.assin.por} em ${fmtDT(e.assin.em)} · Cód. ${e.assin.cod}` : '';
const exHashEnc = e => { const str = JSON.stringify([e.numero, e.empresaId, e.colabId, e.contratoId, e.tipoAsoId, e.clinicaId, e.data, [...(e.exames || [])].sort(), e.solicitante, e.gerente, e.funcaoId, e.postoId, e.supervisor, e.outros, e.obs, e.validadeDias, e.dataPrevista, Object.entries(e.valores || {}).sort()]); let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).toUpperCase().padStart(8, '0'); };
const exPodeAssinar = () => isGer();
async function exAssinHist(e, acao, extra = {}) { e.assin = e.assin || { status: 'Pendente', hist: [] }; e.assin.hist = (e.assin.hist || []).concat(Object.assign({ ts: Date.now(), acao, quem: SESS.nome || '' }, extra)); await save('exenc', e, { desc: `Encaminhamento ${e.numero}: ${acao}${extra.para ? ' → ' + extra.para : ''}` }); }
async function exEnviarAssin(id) {
  const e = exBy('exenc', id); const c = exCfg(); const colab = exN('excolab', e.colabId);
  const assunto = `Assinatura do encaminhamento para ASO ${e.numero} — ${colab} (${exGrupo(e.empresaId) || exEmpNome(e.empresaId)})`;
  const corpo = l => `Olá${e.gerente ? ', ' + e.gerente : ''},\n\nSegue para sua assinatura o encaminhamento para ASO nº ${e.numero}:\n\n• Empresa: ${exEmpNome(e.empresaId)}\n• Colaborador: ${colab}\n• Contrato: ${ctNome(e.contratoId)}\n• Tipo de ASO: ${exN('extipos', e.tipoAsoId)}\n• Clínica: ${exN('exclinicas', e.clinicaId, 'fantasia')}\n• Exames: ${e.exames.map(x => exN('exexames', x)).join(', ')}\n• Emissão: ${fmtDate(e.data)} · válido até ${fmtDate(e.validade)}\n\n${l}\n\nResponsável RH (solicitante): ${e.solicitante || ''}`;
  const m = modal({ title: 'Enviar para assinatura do gerente — ' + esc(e.numero), size: 'lg', ic: 'pen-tool', body: `<p class="small muted" style="margin-top:0">O encaminhamento fica <b>aguardando assinatura</b> até o gerente assinar no sistema (perfil Gerência) ou até ser anexado o documento assinado.</p>
    <div class="fg"><div class="f w6"><label>Gerente administrativo</label><input id="as_nome" value="${esc(e.gerente || c.gerente || '')}"></div><div class="f w6"><label>E-mail do gerente</label><input id="as_mail" type="email" value="${esc(e.gerenteEmail || c.gerenteEmail || '')}" placeholder="gerente@empresa.com.br"></div><div class="f w12"><label>Assunto</label><input id="as_ass" value="${esc(assunto)}"></div></div>
    <div class="card" style="margin-top:10px;background:var(--card-2)"><b>${icon('info')} Como o arquivo vai junto</b><ul class="small" style="margin:6px 0 0;padding-left:18px"><li><b>Enviar com o PDF</b>: no celular e no Windows/Chrome abre o compartilhamento do sistema já com o PDF anexado (escolha o Outlook, Gmail ou WhatsApp).</li><li>Onde isso não estiver disponível, o PDF é <b>baixado</b> e o seu programa de e-mail abre com destinatário, assunto e mensagem prontos: é só <b>anexar o arquivo baixado</b> e enviar.</li></ul></div>`,
    foot: `<button class="btn" data-x>Fechar</button><button class="btn" id="as_doc">${icon('eye')} Ver documento</button><button class="btn" id="as_pdf">${icon('file-down')} Baixar PDF</button><button class="btn" id="as_reg">${icon('check')} Só registrar o envio</button><button class="btn p" id="as_env">${icon('send')} Enviar por e-mail com o PDF</button>` });
  const dados = async () => { const nome = $('#as_nome', m.el).value.trim(), mail = $('#as_mail', m.el).value.trim(); if (mail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) { toast('E-mail inválido.', 'err'); return null; } if (nome !== (e.gerente || '') || mail !== (e.gerenteEmail || '')) { e.gerente = nome; e.gerenteEmail = mail; if (e.assin && e.assin.status === 'Assinado') { e.assin.status = 'Pendente'; } await save('exenc', e, { silent: true }); } const C = cfg(); C.exames = Object.assign(exCfg(), C.exames || {}); if (!C.exames.gerente && nome) C.exames.gerente = nome; if (!C.exames.gerenteEmail && mail) C.exames.gerenteEmail = mail; await save('config', C, { silent: true }); return { nome, mail }; };
  $('#as_doc', m.el).onclick = () => exShowDoc(id);
  $('#as_pdf', m.el).onclick = async () => { if (await dados()) exPdfEnc(id); };
  $('#as_reg', m.el).onclick = async () => { const d = await dados(); if (!d) return; await exAssinHist(e, 'Enviado para assinatura', { meio: 'Registro manual', para: d.nome + (d.mail ? ' <' + d.mail + '>' : '') }); m.close(); toast('Envio registrado. O encaminhamento continua aguardando assinatura.', 'ok'); render(); };
  $('#as_env', m.el).onclick = async () => {
    const d = await dados(); if (!d) return; if (!d.mail) return toast('Informe o e-mail do gerente.', 'warn');
    const blob = await exPdfEnc(id, { blob: true }); if (!blob) return;
    const nomeArq = 'Encaminhamento_ASO_' + (exGrupo(e.empresaId) || 'Empresa') + '_' + e.numero.replace('/', '-') + '.pdf', ass = $('#as_ass', m.el).value.trim() || assunto;
    let meio = '';
    try { const f = new File([blob], nomeArq, { type: 'application/pdf' }); if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: ass, text: corpo('O arquivo PDF do encaminhamento está anexado. Por favor, assine e devolva ao RH.') }); meio = 'Compartilhamento com PDF anexado'; } } catch (x) { if (x && x.name === 'AbortError') return toast('Envio cancelado.', 'warn'); }
    if (!meio) { download(blob, nomeArq); setTimeout(() => { location.href = `mailto:${encodeURIComponent(d.mail)}?subject=${encodeURIComponent(ass)}&body=${encodeURIComponent(corpo('O arquivo "' + nomeArq + '" foi baixado neste computador: anexe-o a este e-mail. Por favor, assine e devolva ao RH.'))}`; }, 400); meio = 'E-mail (PDF baixado para anexar)'; }
    await exAssinHist(e, 'Enviado para assinatura', { meio, para: d.nome + ' <' + d.mail + '>' }); m.close(); toast(meio.startsWith('E-mail') ? `PDF baixado e e-mail aberto para ${d.mail}. Anexe o arquivo "${nomeArq}" antes de enviar.` : 'PDF compartilhado.', 'ok', 9000); render();
  };
  refreshIcons(m.el);
}
function exAssinarDlg(id) {
  const e = exBy('exenc', id); if (!exPodeAssinar()) return toast('Somente usuários do perfil Gerência podem assinar no sistema.', 'warn');
  if (exAssinSt(e) !== 'Pendente') return toast('Este encaminhamento não está aguardando assinatura.', 'warn');
  const m = modal({ title: 'Assinar encaminhamento ' + esc(e.numero), size: 'lg', ic: 'pen-tool', body: exDocHTML(e) + `<div class="card" style="margin-top:12px;border-left:4px solid var(--verde)"><label class="row"><input type="checkbox" id="as_ok"> <span>Eu, <b>${esc(SESS.nome || '')}</b>, conferi este encaminhamento e o assino eletronicamente como <b>Gerente administrativo</b>.</span></label><p class="small muted" style="margin:6px 0 0">A assinatura registra usuário, data, hora e um código de verificação do conteúdo. Se o encaminhamento for alterado depois, a assinatura é desfeita e ele volta a aguardar assinatura.</p></div>`, foot: `<button class="btn" data-x>Cancelar</button><button class="btn" id="as_anx">${icon('paperclip')} Anexar documento assinado</button><button class="btn p" id="as_go">${icon('pen-tool')} Assinar</button>` });
  $('#as_anx', m.el).onclick = () => { m.close(); exAnexoAssin(id); };
  $('#as_go', m.el).onclick = async () => { if (!$('#as_ok', m.el).checked) return toast('Marque a confirmação para assinar.', 'warn'); e.gerente = SESS.nome || e.gerente; e.assin = Object.assign(e.assin || { hist: [] }, { status: 'Assinado', por: SESS.nome || '', userId: SESS.userId || '', em: Date.now(), cod: exHashEnc(e) }); await exAssinHist(e, 'Assinado eletronicamente'); m.close(); toast(`Encaminhamento ${e.numero} assinado.`, 'ok'); render(); };
}
function exAnexoAssin(id) {
  const e = exBy('exenc', id); const antes = (e.anexos || []).length;
  anexosDlg('exenc', e, { categoria: 'Encaminhamentos ASO assinados', aceita: '.pdf,image/*' });
  const iv = setInterval(async () => { if (document.querySelector('.ov')) return; clearInterval(iv); const x = exBy('exenc', id); if ((x.anexos || []).length > antes && exAssinSt(x) === 'Pendente' && await confirmDlg('Documento anexado. Marcar o encaminhamento como <b>assinado</b> (assinatura feita fora do sistema)?', { ok: 'Marcar como assinado' })) { x.assin = Object.assign(x.assin || { hist: [] }, { status: 'Assinado', por: x.gerente || 'Gerente administrativo', em: Date.now(), cod: exHashEnc(x), externo: true }); await exAssinHist(x, 'Documento assinado anexado', { meio: 'Anexo' }); render(); } }, 700);
}
function exAssinHistDlg(id) { const e = exBy('exenc', id); modal({ title: 'Assinatura — ' + esc(e.numero), ic: 'history', body: `<p>Situação: ${exAssinTag(e)} ${exAssinTxt(e) ? '<br><span class="small">' + esc(exAssinTxt(e)) + '</span>' : ''}</p><div class="tw"><table class="t"><thead><tr><th>Data/hora</th><th>Ação</th><th>Por</th><th>Meio / destinatário</th></tr></thead><tbody>${((e.assin || {}).hist || []).slice().reverse().map(h => `<tr><td>${fmtDT(h.ts)}</td><td>${esc(h.acao)}</td><td>${esc(h.quem || '')}</td><td class="small">${esc([h.meio, h.para].filter(Boolean).join(' · '))}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Sem registros.</td></tr>'}</tbody></table></div>` }); }
function exMaisAcoes(id) {
  const e = exBy('exenc', id); const B = (k, ic, l, cls = '') => `<button class="btn ${cls}" data-m="${k}" style="justify-content:flex-start">${icon(ic)} ${l}</button>`;
  const m = modal({ title: 'Encaminhamento ' + esc(e.numero), size: 'sm', ic: 'more-horizontal', body: `<div style="display:grid;gap:8px">${B('prt', 'printer', 'Imprimir')}${B('ahi', 'badge-check', 'Histórico da assinatura')}${B('anx', 'paperclip', 'Anexar / ver documento assinado')}${exAssinSt(e) === 'Assinado' ? B('env', 'send', 'Reenviar por e-mail') : ''}${B('dup', 'copy', 'Duplicar')}${e.status !== 'Cancelado' ? B('canc', 'ban', 'Cancelar encaminhamento', 'd') : ''}</div>` });
  $$('[data-m]', m.el).forEach(b => b.onclick = () => { m.close(); const a = b.dataset.m; if (a === 'prt') exPrintEnc(id); if (a === 'ahi') exAssinHistDlg(id); if (a === 'anx') exAnexoAssin(id); if (a === 'env') exEnviarAssin(id); if (a === 'dup') exEncDup(id); if (a === 'canc') exEncCancel(id); });
}
V.exenc = host => {
  if (EXENC.wantColab) { /* aguardando cadastro de colaborador */ }
  if (UI.qs.assin) { EXENC.tab = 'lista'; EXENC.fAss = 'Pendente'; UI.qs = {}; }
  if (!EXENC.draft) EXENC.draft = exNewDraft();
  const encs = S.exenc.filter(matchEmp);
  host.innerHTML = `<div class="tabs"><button class="${EXENC.tab === 'novo' ? 'on' : ''}" id="et_novo">${icon('file-plus-2')} ${EXENC.draft.id ? 'Editando ' + esc(EXENC.draft.numero) : 'Novo encaminhamento'}</button><button class="${EXENC.tab === 'lista' ? 'on' : ''}" id="et_lista">${icon('files')} Emitidos (${encs.length})</button></div><div id="exw"></div>`;
  $('#et_novo', host).onclick = () => { if (EXENC.tab === 'novo' && EXENC.draft.id) EXENC.draft = exNewDraft(); EXENC.tab = 'novo'; render(); };
  $('#et_lista', host).onclick = () => { EXENC.tab = 'lista'; render(); };
  const w = $('#exw', host);
  if (EXENC.tab === 'lista') {
    const pend = encs.filter(e => exAssinSt(e) === 'Pendente');
    w.innerHTML = `<div class="toolbar"><select id="as_f"><option value="">Assinatura: todas</option><option value="Pendente" ${EXENC.fAss === 'Pendente' ? 'selected' : ''}>Aguardando assinatura (${pend.length})</option><option value="Assinado" ${EXENC.fAss === 'Assinado' ? 'selected' : ''}>Assinados</option></select>${pend.length && exPodeAssinar() ? `<span class="tag warn">${pend.length} aguardando a sua assinatura</span>` : ''}</div><div id="enc_tb"></div>`;
    $('#as_f', w).onchange = ev => { EXENC.fAss = ev.target.value; render(); };
    renderTable($('#enc_tb', w), { id: 'tb_exenc', rows: encs.filter(e => !EXENC.fAss || exAssinSt(e) === EXENC.fAss), defSort: { k: 'num', d: -1 }, cols: [{ k: 'num', l: 'Nº', f: r => esc(r.numero), v: r => (r.ano || 0) * 100000 + (r.seq || 0), x: r => r.numero }, { k: 'emp', l: 'Empresa', f: r => esc(exGrupo(r.empresaId) || exEmpNome(r.empresaId)), v: r => exGrupo(r.empresaId) }, dCol('data', 'Data'), { k: 'comp', l: 'Comp.' }, { k: 'col', l: 'Colaborador', f: r => esc(exN('excolab', r.colabId)), v: r => exN('excolab', r.colabId) }, ctCol, { k: 'tipo', l: 'Tipo ASO', f: r => esc(exN('extipos', r.tipoAsoId)), v: r => exN('extipos', r.tipoAsoId) }, { k: 'cli', l: 'Clínica', f: r => esc(exN('exclinicas', r.clinicaId, 'fantasia')), v: r => exN('exclinicas', r.clinicaId, 'fantasia') }, { k: 'n', l: 'Exames', num: true, f: r => S.exitens.filter(i => i.encId === r.id).length, v: r => S.exitens.filter(i => i.encId === r.id).length }, mCol('total', 'Total'), stCol('status', 'Status'), { k: 'assin', l: 'Assinatura do gerente', f: r => exAssinTag(r), v: r => exAssinSt(r) }],
      actions: r => `${exAssinSt(r) === 'Pendente' ? `${exPodeAssinar() ? `<button class="btn sm p" data-act="ass" title="Assinar">${icon('pen-tool')}</button>` : ''}<button class="btn sm" data-act="env" title="Enviar para assinatura por e-mail">${icon('send')}</button>` : ''}<button class="btn sm" data-act="doc" title="Ver documento">${icon('eye')}</button><button class="btn sm" data-act="pdf" title="PDF">${icon('file-down')}</button><button class="btn sm" data-act="edit" title="Editar">${icon('pencil')}</button><button class="btn sm" data-act="mais" title="Mais ações">${icon('more-horizontal')}</button>`,
      bind: h => h.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; const id = b.closest('tr').dataset.id, a = b.dataset.act; if (a === 'doc') exShowDoc(id); if (a === 'prt') exPrintEnc(id); if (a === 'pdf') exPdfEnc(id); if (a === 'edit') { EXENC.draft = JSON.parse(JSON.stringify(exBy('exenc', id))); EXENC.tab = 'novo'; render(); window.scrollTo(0, 0); } if (a === 'dup') exEncDup(id); if (a === 'canc') exEncCancel(id); if (a === 'ass') exAssinarDlg(id); if (a === 'mais') exMaisAcoes(id); if (a === 'env') exEnviarAssin(id); if (a === 'ahi') exAssinHistDlg(id); if (a === 'anx') exAnexoAssin(id); }) });
    refreshIcons(host); return;
  }
  const paint = () => {
    w.innerHTML = `<div class="exwrap">${exEncFormHTML(EXENC.draft)}</div>`; refreshIcons(w); bindMasks(w);
    const root = w;
    let busy = false; const repaint = () => { if (busy) return; busy = true; setTimeout(() => { busy = false; paint(); }, 0); };
    root.querySelector('#exForm').addEventListener('change', ev => {
      if (busy) return; const t = ev.target; exEncRead(root); const d = EXENC.draft; const paint = repaint;
      if (t.id === 'e_colab') { const v = t.value.trim().toLowerCase(), dv = v.replace(/\D/g, ''); const c = S.excolab.find(x => (x.nome + ' — ' + x.cpf).toLowerCase() === v) || S.excolab.find(x => dv.length >= 6 && (String(x.cpf).replace(/\D/g, '') === dv || x.matricula === t.value.trim())) || S.excolab.find(x => x.nome.toLowerCase() === v); if (c) { exFillColab(d, c); paint(); } else if (v) toast('Colaborador não encontrado. Use "Novo" para cadastrá-lo.', 'warn'); }
      else if (t.id === 'e_contratoId') { d.postoId = ''; d.supervisor = exSupOf('', d.contratoId); d.empresaId = (ct(d.contratoId) || {}).empresaId || d.empresaId; paint(); }
      else if (t.id === 'e_postoId') { d.supervisor = exSupOf(d.postoId, d.contratoId) || d.supervisor; paint(); }
      else if (t.id === 'e_clinicaId') { d.valores = {}; paint(); }
      else if (['e_funcaoId', 'e_data', 'e_validadeDias', 'e_empresaId', 'e_solicitante', 'e_gerente', 'e_supervisor'].includes(t.id) || t.closest('.ex-exs') || t.name === 'e_tipo') paint();
    });
    $('#e_novoColab', root).onclick = () => { exEncRead(root); EXENC.wantColab = true; editRec('excolab', { contratoId: EXENC.draft.contratoId || '', funcaoId: EXENC.draft.funcaoId || '' }); };
    $('#e_sugerir', root).onclick = () => { exEncRead(root); const d = EXENC.draft, f = exBy('exfuncoes', d.funcaoId); if (!f) return toast('Selecione a função primeiro.', 'warn'); if (!(f.exames || []).length) return toast('Esta função não tem exames previstos configurados (cadastre em Cadastros › Funções, conforme o PCMSO validado).', 'warn'); d.exames = exUniq([...(d.exames || []), ...f.exames.filter(id => exBy('exexames', id))]); paint(); toast('Exames sugeridos pela configuração da função: confirme antes de emitir.', 'ok'); };
    $('#e_limpar', root).onclick = async () => { if (!await confirmDlg('Limpar todos os campos do formulário?')) return; EXENC.draft = exNewDraft(); paint(); };
    $('#e_salvar', root).onclick = async () => { if (await exEncSave(root)) paint(); };
    $('#e_gerar', root).onclick = async () => { const e = await exEncSave(root, true); if (!e) return; paint(); toast(`Encaminhamento ${e.numero} gerado e aguardando assinatura do gerente.`, 'ok'); if (exAssinSt(e) === 'Pendente') exEnviarAssin(e.id); else exShowDoc(e.id); };
    $('#e_print', root).onclick = async () => { const e = await exEncSave(root, true); if (!e) return; paint(); exPrintEnc(e.id); };
    $('#e_pdf', root).onclick = async () => { const e = await exEncSave(root, true); if (!e) return; paint(); exPdfEnc(e.id); };
    const dp = $('#e_dup', root); if (dp) dp.onclick = () => exEncDup(EXENC.draft.id);
    const cc = $('#e_cancel', root); if (cc) cc.onclick = () => exEncCancel(EXENC.draft.id);
  };
  paint();
};

/* ---------- Gestão de exames (cada linha = 1 exame) ---------- */
const EXG = { st: '', aso: '', contrato: '', comp: '', tipo: '', clinica: '', fin: '', q: '' };
async function exAplicarItem(it, p) {
  const n = Object.assign({}, it, p), old = it.status;
  if (n.status === 'Realizado') { if (!n.dtReal) return 'Informe a data efetiva de realização'; if (n.dtSolic && n.dtReal < n.dtSolic) return 'Data de realização anterior à solicitação'; if (n.dtReal > today()) return 'Data de realização não pode ser futura'; }
  else { n.dtReal = ''; n.dtASO = ''; }
  if (['Agendado', 'Reagendado'].includes(n.status) && !n.dtAgend) return 'Informe a data do agendamento';
  if (n.dtASO) { if (n.dtReal && n.dtASO < n.dtReal) return 'Recebimento do ASO anterior à realização'; if (n.dtASO > today()) return 'Data de recebimento futura'; }
  n.valor = num(n.valor); if (n.valor < 0) return 'Valor inválido';
  const ch = []; if (old !== n.status) ch.push(`status ${old} → ${n.status}`); if ((it.dtReal || '') !== n.dtReal) ch.push('realização ' + (fmtDate(n.dtReal) || '—')); if ((it.dtAgend || '') !== (n.dtAgend || '')) ch.push('agendamento ' + (fmtDate(n.dtAgend) || '—')); if ((it.dtASO || '') !== (n.dtASO || '')) ch.push('ASO recebido ' + (fmtDate(n.dtASO) || '—')); if (num(it.valor) !== n.valor) ch.push('valor ' + fmtBRL(n.valor)); if ((it.responsavel || '') !== (n.responsavel || '')) ch.push('responsável ' + (n.responsavel || '—'));
  Object.assign(it, n); await save('exitens', it, ch.length ? { desc: `${exColab(it.colabId).nome} – ${exN('exexames', it.exameId)} (${exEncNum(it)}): ${ch.join('; ')}` } : { silent: true });
  return null;
}
function exItemEdit(id) {
  const it = exBy('exitens', id), F = (l, inner, w = 'w6') => `<div class="f ${w}"><label>${l}</label>${inner}</div>`;
  const m = modal({ title: 'Atualizar exame — ' + esc(exN('exexames', it.exameId)), size: 'lg', ic: 'clipboard-check', body: `<p class="small muted" style="margin-top:0"><b>${esc(exColab(it.colabId).nome)}</b> · ${esc(ctNome(it.contratoId))} · Encaminhamento ${esc(exEncNum(it))} · solicitado em ${fmtDate(it.dtSolic)} (comp. ${exComp(it.dtSolic)})</p>
    <div class="fg">${F('Status do exame', `<select id="i_st">${EX_ST.map(s => `<option ${it.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>`)}${F('Data do agendamento', `<input type="date" id="i_ag" value="${it.dtAgend || ''}">`)}${F('Data efetiva de realização', `<input type="date" id="i_re" value="${it.dtReal || ''}" max="${today()}">`)}${F('Data de recebimento do ASO', `<input type="date" id="i_aso" value="${it.dtASO || ''}" max="${today()}">`)}${F('Valor (R$)', `<input id="i_val" data-money value="${maskMoneyStr(it.valor)}">`)}${F('Responsável', `<input id="i_resp" list="dl_resp" value="${esc(it.responsavel || '')}">`)}</div>
    <div class="card" style="margin-top:10px;background:var(--card-2)">Status do ASO: ${exStTag(exAsoSt(it))} · Competência de realização: <b>${exComp(it.dtReal) || '—'}</b> · Competência do ASO: <b>${exComp(it.dtASO) || '—'}</b> (independentes da competência de solicitação).</div><datalist id="dl_resp">${(cfg().responsaveis || []).map(r => `<option value="${esc(r)}">`).join('')}</datalist>`, foot: `<button class="btn" data-x>Cancelar</button><button class="btn p" id="i_ok">${icon('save')} Salvar</button>` });
  bindMasks(m.el); const st = $('#i_st', m.el), re = $('#i_re', m.el); st.onchange = () => { if (st.value === 'Realizado' && !re.value) re.value = today(); };
  $('#i_ok', m.el).onclick = async () => { const er = await exAplicarItem(it, { status: st.value, dtAgend: $('#i_ag', m.el).value, dtReal: re.value, dtASO: $('#i_aso', m.el).value, valor: parseMoney($('#i_val', m.el).value) ?? 0, responsavel: $('#i_resp', m.el).value.trim() }); if (er) return toast(er, 'err'); if ($('#i_resp', m.el).value.trim()) addResp($('#i_resp', m.el).value.trim()); m.close(); toast('Exame atualizado.', 'ok'); render(); };
}
function exItemHist(id) {
  const it = exBy('exitens', id), h = S.log.filter(x => x.recId === id).sort((a, b) => b.ts - a.ts);
  modal({ title: 'Histórico de alterações — ' + esc(exN('exexames', it.exameId)), size: 'lg', ic: 'history', body: `<div class="tw"><table class="t"><thead><tr><th>Data/hora</th><th>Usuário</th><th>Ação</th><th>Descrição</th></tr></thead><tbody>${h.map(x => `<tr><td>${fmtDT(x.ts)}</td><td>${esc(x.quem || '')}</td><td>${esc(x.acao)}</td><td class="small">${esc(x.desc)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Sem alterações registradas após a solicitação.</td></tr>'}</tbody></table></div>` });
}
function exLote(ids) {
  if (!ids.length) return toast('Selecione ao menos um exame na tabela.', 'warn');
  const m = modal({ title: `Atualização em lote — ${ids.length} exame(s)`, ic: 'list-checks', body: `<div class="fg"><div class="f w12"><label>Novo status do exame</label><select id="l_st"><option value="">(manter)</option>${EX_ST.map(s => `<option>${s}</option>`).join('')}</select></div><div class="f w4"><label>Data de agendamento</label><input type="date" id="l_ag"></div><div class="f w4"><label>Data efetiva de realização</label><input type="date" id="l_re" max="${today()}"></div><div class="f w4"><label>Recebimento do ASO</label><input type="date" id="l_aso" max="${today()}"></div></div><p class="small muted">"Realizado" exige a data efetiva. A data do ASO só é aplicada a exames realizados. Cada alteração fica no histórico.</p>`, foot: `<button class="btn" data-x>Cancelar</button><button class="btn p" id="l_ok">${icon('check')} Aplicar</button>` });
  $('#l_ok', m.el).onclick = async () => {
    const st = $('#l_st', m.el).value, ag = $('#l_ag', m.el).value, re = $('#l_re', m.el).value, aso = $('#l_aso', m.el).value;
    if (!st && !aso && !ag) return toast('Informe o novo status ou uma data.', 'warn'); if (st === 'Realizado' && !re) return toast('Informe a data efetiva de realização.', 'err');
    let ok = 0; const fail = [];
    for (const id of ids) { const it = exBy('exitens', id), p = {}; if (st) p.status = st; if (ag) p.dtAgend = ag; if (re && (st === 'Realizado' || (!st && it.status === 'Realizado'))) p.dtReal = re; if (aso) { if ((p.status || it.status) !== 'Realizado') { fail.push(exN('exexames', it.exameId) + ': ASO só para realizados'); continue; } p.dtASO = aso; } const er = await exAplicarItem(it, p); if (er) fail.push(`${exColab(it.colabId).nome} – ${exN('exexames', it.exameId)}: ${er}`); else ok++; }
    m.close(); toast(`${ok} exame(s) atualizado(s)` + (fail.length ? ` · ${fail.length} não aplicado(s)` : ''), fail.length ? 'warn' : 'ok', 6000);
    if (fail.length) modal({ title: 'Itens não atualizados', body: '<ul class="small" style="padding-left:18px">' + fail.map(f => `<li>${esc(f)}</li>`).join('') + '</ul>' });
    if (TABLES.tb_exgest) TABLES.tb_exgest.sel = new Set(); render();
  };
}
V.exgest = host => {
  const base = exItensVis(); const comps = exUniq(base.map(i => exComp(i.dtSolic)).filter(Boolean)).sort((a, b) => exCompKey(b).localeCompare(exCompKey(a)));
  const sel = (k, l, opts) => `<select data-g="${k}"><option value="">${l}: todos</option>${opts.map(o => { const v = o.v ?? o, lb = o.l ?? o; return `<option value="${esc(v)}" ${EXG[k] === v ? 'selected' : ''}>${esc(lb)}</option>`; }).join('')}</select>`;
  host.innerHTML = `<p class="small muted" style="margin-top:0">Cada linha é um exame individual solicitado. Atualize o status individualmente ou em lote.</p><div class="toolbar"><div class="gsearch"><i data-lucide="search"></i><input id="g_q" placeholder="Buscar colaborador, exame…" value="${esc(EXG.q)}"></div>${sel('st', 'Status', EX_ST)}${sel('aso', 'ASO', EX_ASO)}${sel('contrato', 'Contrato', exSort(S.contratos.filter(c => base.some(i => i.contratoId === c.id)), c => c.nome).map(c => ({ v: c.id, l: c.nome })))}${sel('comp', 'Competência', comps)}${sel('tipo', 'Tipo ASO', S.extipos.map(t => ({ v: t.id, l: t.nome })))}${sel('clinica', 'Clínica', S.exclinicas.map(c => ({ v: c.id, l: c.fantasia })))}${sel('fin', 'Financeiro', EX_NF)}<button class="btn" id="g_clr">Limpar filtros</button><span class="sp"></span>${exportMenu()}<button class="btn p" id="g_lote">${icon('list-checks')} Atualizar em lote (<span id="g_n">0</span>)</button></div><div id="g_tb"></div>`;
  const rows = () => base.filter(i => (!EXG.st || i.status === EXG.st) && (!EXG.aso || exAsoSt(i) === EXG.aso) && (!EXG.contrato || i.contratoId === EXG.contrato) && (!EXG.comp || exComp(i.dtSolic) === EXG.comp) && (!EXG.tipo || i.tipoAsoId === EXG.tipo) && (!EXG.clinica || i.clinicaId === EXG.clinica) && (!EXG.fin || exFinSt(i) === EXG.fin) && (!EXG.q || norm(exColab(i.colabId).nome + ' ' + exN('exexames', i.exameId) + ' ' + exEncNum(i) + ' ' + ctNome(i.contratoId)).includes(norm(EXG.q))));
  const COLS = [{ k: 'num', l: 'Nº', f: r => esc(exEncNum(r)), v: exEncNum }, { k: 'comp', l: 'Comp.', f: r => exComp(r.dtSolic), v: r => exCompKey(exComp(r.dtSolic)), x: r => exComp(r.dtSolic) }, dCol('dtSolic', 'Solicitação'), { k: 'col', l: 'Colaborador', f: r => esc(exColab(r.colabId).nome || ''), v: r => exColab(r.colabId).nome || '' }, ctCol, { k: 'posto', l: 'Posto', f: r => esc(exN('expostos', r.postoId)), v: r => exN('expostos', r.postoId) }, { k: 'fun', l: 'Função', f: r => esc(exN('exfuncoes', r.funcaoId)), v: r => exN('exfuncoes', r.funcaoId) }, { k: 'tipo', l: 'Tipo ASO', f: r => esc(exN('extipos', r.tipoAsoId)), v: r => exN('extipos', r.tipoAsoId) }, { k: 'ex', l: 'Exame', f: r => esc(exN('exexames', r.exameId)), v: r => exN('exexames', r.exameId) }, { k: 'cli', l: 'Clínica', f: r => esc(exN('exclinicas', r.clinicaId, 'fantasia')), v: r => exN('exclinicas', r.clinicaId, 'fantasia') }, dCol('dtAgend', 'Agendamento'), dCol('dtReal', 'Realização'), { k: 'status', l: 'Status', f: r => exStTag(r.status), v: r => r.status }, { k: 'aso', l: 'ASO', f: r => exStTag(exAsoSt(r)), v: exAsoSt }, mCol('valor', 'Valor'), { k: 'responsavel', l: 'Responsável' }];
  const draw = () => { renderTable($('#g_tb', host), { id: 'tb_exgest', rows: rows(), cols: COLS, select: true, defSort: { k: 'dtSolic', d: -1 }, foot: { valor: sumFoot(r => num(r.valor)) }, onSel: s => { $('#g_n', host).textContent = s.size; },
    actions: r => `<button class="btn sm" data-act="ed" title="Atualizar status">${icon('pencil')}</button><button class="btn sm" data-act="hi" title="Histórico">${icon('history')}</button>`,
    bind: h => h.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; const id = b.closest('tr').dataset.id; if (b.dataset.act === 'ed') exItemEdit(id); else exItemHist(id); }) }); $('#g_n', host).textContent = (TABLES.tb_exgest.sel || new Set()).size; };
  $$('[data-g]', host).forEach(s => s.onchange = () => { EXG[s.dataset.g] = s.value; UI.page.tb_exgest = 1; TABLES.tb_exgest && (TABLES.tb_exgest.sel = new Set()); draw(); });
  $('#g_q', host).oninput = debounce(e => { EXG.q = e.target.value; UI.page.tb_exgest = 1; draw(); });
  $('#g_clr', host).onclick = () => { Object.keys(EXG).forEach(k => EXG[k] = ''); render(); };
  $('#g_lote', host).onclick = () => exLote([...(TABLES.tb_exgest.sel || [])]);
  bindExport(host, () => ({ title: 'Gestão de exames', cols: COLS, rows: TABLES.tb_exgest.sorted }));
  draw(); refreshIcons(host);
};

/* ---------- Vencimentos ---------- */
const EXV = { tab: 'venc' };
function exVencLists() {
  const ativos = S.excolab.filter(c => (c.status || 'Ativo') === 'Ativo' && matchEmp(c)).map(c => ({ id: c.id, c, v: exVenc(c) }));
  const within = n => ativos.filter(x => x.v.dias != null && x.v.dias >= 0 && x.v.dias <= n); const its = exItensVis();
  return { venc: ativos.filter(x => x.v.sit === 'Vencido'), d7: within(7), d15: within(15), d30: within(30), d60: within(60), novo: ativos.filter(x => x.v.dias != null && x.v.dias <= 30 && !exHasOpen(x.c.id)), cfg: ativos.filter(x => x.v.sit === 'Sem periodicidade PCMSO' || x.v.sit === 'Sem ASO registrado'),
    pend: its.filter(i => EX_OPEN.includes(i.status) || i.status === 'Não compareceu'), encExp: S.exenc.filter(e => matchEmp(e) && e.status === 'Emitido' && e.validade && e.validade < today() && S.exitens.some(i => i.encId === e.id && EX_OPEN.includes(i.status))), asoAg: its.filter(i => i.status === 'Realizado' && !i.dtASO) };
}
V.exvenc = host => {
  const L = exVencLists();
  const tabs = [['venc', 'ASOs vencidos', L.venc.length, 1], ['d7', 'Vencem em 7 dias', L.d7.length], ['d15', 'Em 15 dias', L.d15.length], ['d30', 'Em 30 dias', L.d30.length], ['d60', 'Em 60 dias', L.d60.length], ['novo', 'Precisam de novo encaminhamento', L.novo.length, 1], ['pend', 'Solicitados não realizados', L.pend.length], ['encExp', 'Encaminhamentos com validade expirada', L.encExp.length, 1], ['asoAg', 'ASOs realizados não recebidos', L.asoAg.length], ['cfg', 'Pendências de configuração', L.cfg.length]];
  const cc = [{ k: 'nome', l: 'Colaborador', f: x => esc(x.c.nome), v: x => x.c.nome }, { k: 'ct', l: 'Contrato', f: x => esc(ctNome(x.c.contratoId)), v: x => ctNome(x.c.contratoId) }, { k: 'fun', l: 'Função', f: x => esc(exN('exfuncoes', x.c.funcaoId)), v: x => exN('exfuncoes', x.c.funcaoId) }, { k: 'ult', l: 'Último ASO', f: x => fmtDate(x.v.ult), v: x => x.v.ult, x: x => fmtDate(x.v.ult) }, { k: 'prox', l: 'Vencimento', f: x => fmtDate(x.v.prox), v: x => x.v.prox, x: x => fmtDate(x.v.prox) }, { k: 'dias', l: 'Dias', num: true, f: x => x.v.dias ?? '', v: x => x.v.dias ?? 99999 }, { k: 'sit', l: 'Situação', f: x => exVencTag(x.v.sit), v: x => x.v.sit }, { k: 'ab', l: 'Encaminh. em aberto', f: x => exHasOpen(x.c.id) ? 'Sim' : 'Não', v: x => exHasOpen(x.c.id) ? 'Sim' : 'Não' }];
  const ca = x => `<button class="btn sm p" data-act="enc" title="Novo encaminhamento">${icon('file-plus-2')} Encaminhar</button>`;
  const ic = [{ k: 'num', l: 'Nº', f: i => esc(exEncNum(i)), v: exEncNum }, { k: 'col', l: 'Colaborador', f: i => esc(exColab(i.colabId).nome || ''), v: i => exColab(i.colabId).nome || '' }, ctCol, { k: 'ex', l: 'Exame', f: i => esc(exN('exexames', i.exameId)), v: i => exN('exexames', i.exameId) }];
  const T = {
    venc: { rows: L.venc, cols: cc, act: ca, desc: 'Colaboradores ativos com ASO vencido conforme a periodicidade PCMSO configurada na função.' }, d7: { rows: L.d7, cols: cc, act: ca }, d15: { rows: L.d15, cols: cc, act: ca }, d30: { rows: L.d30, cols: cc, act: ca }, d60: { rows: L.d60, cols: cc, act: ca },
    novo: { rows: L.novo, cols: cc, act: ca, desc: 'Vencidos ou vencendo em até 30 dias, sem exame em aberto: precisam de novo encaminhamento.' }, cfg: { rows: L.cfg, cols: cc, act: ca, desc: 'Sem periodicidade configurada na função (PCMSO) ou sem nenhum ASO registrado: o sistema não presume prazos.' },
    pend: { rows: L.pend, cols: ic.concat([dCol('dtSolic', 'Solicitado em'), { k: 'd', l: 'Dias em aberto', num: true, f: i => daysBetween(i.dtSolic, today()), v: i => daysBetween(i.dtSolic, today()) }, { k: 'status', l: 'Status', f: i => exStTag(i.status), v: i => i.status }, dCol('dtAgend', 'Agendamento')]), act: () => `<button class="btn sm" data-act="ed" title="Atualizar status">${icon('pencil')}</button>` },
    encExp: { rows: L.encExp, cols: [{ k: 'numero', l: 'Nº' }, { k: 'col', l: 'Colaborador', f: e => esc(exN('excolab', e.colabId)), v: e => exN('excolab', e.colabId) }, ctCol, dCol('data', 'Emissão'), dCol('validade', 'Validade'), { k: 'dv', l: 'Dias vencido', num: true, f: e => daysBetween(e.validade, today()), v: e => daysBetween(e.validade, today()) }, { k: 'ab', l: 'Exames em aberto', num: true, f: e => S.exitens.filter(i => i.encId === e.id && EX_OPEN.includes(i.status)).length, v: e => S.exitens.filter(i => i.encId === e.id && EX_OPEN.includes(i.status)).length }], act: () => `<button class="btn sm" data-act="doc" title="Ver">${icon('eye')}</button><button class="btn sm" data-act="dup" title="Duplicar para reemitir">${icon('copy')}</button>`, desc: 'Encaminhamentos emitidos cuja validade expirou com exames ainda não realizados.' },
    asoAg: { rows: L.asoAg, cols: ic.concat([dCol('dtReal', 'Realizado em'), { k: 'd', l: 'Dias aguardando', num: true, f: i => daysBetween(i.dtReal, today()), v: i => daysBetween(i.dtReal, today()) }, { k: 'cli', l: 'Clínica', f: i => esc(exN('exclinicas', i.clinicaId, 'fantasia')), v: i => exN('exclinicas', i.clinicaId, 'fantasia') }]), act: () => `<button class="btn sm" data-act="ed" title="Registrar recebimento do ASO">${icon('pencil')}</button>` }
  };
  const cur = T[EXV.tab] || T.venc;
  host.innerHTML = `<p class="small muted" style="margin-top:0">Prazos calculados a partir da periodicidade PCMSO configurada em cada função. Não há prazo automático único.</p><div class="tabs" style="flex-wrap:wrap">${tabs.map(t => `<button class="${EXV.tab === t[0] ? 'on' : ''}" data-vt="${t[0]}">${t[1]} <span class="tag ${t[3] && t[2] ? 'err' : ''}">${t[2]}</span></button>`).join('')}</div>${cur.desc ? `<div class="card" style="margin-bottom:10px;background:var(--card-2)">${icon('info')} ${cur.desc}</div>` : ''}<div class="toolbar"><span class="sp"></span>${exportMenu()}</div><div id="v_tb"></div>`;
  $$('[data-vt]', host).forEach(b => b.onclick = () => { EXV.tab = b.dataset.vt; UI.page.tb_exvenc = 1; render(); });
  renderTable($('#v_tb', host), { id: 'tb_exvenc', rows: cur.rows, cols: cur.cols, defSort: cur.cols.find(c => c.k === 'dias') ? { k: 'dias', d: 1 } : null, actions: cur.act,
    bind: h => h.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; const id = b.closest('tr').dataset.id, a = b.dataset.act; if (a === 'enc') exEncPara(id); if (a === 'ed') exItemEdit(id); if (a === 'doc') exShowDoc(id); if (a === 'dup') exEncDup(id); }) });
  bindExport(host, () => ({ title: 'Vencimentos — ' + tabs.find(t => t[0] === EXV.tab)[1], cols: cur.cols, rows: TABLES.tb_exvenc.sorted }));
  refreshIcons(host);
};

/* ---------- Financeiro das clínicas ---------- */
const EXF = { tab: 'resumo', grp: 'contrato' };
const exNfSoma = nf => sum(nf.itens || [], i => num(i.valor));
function exConcilia() {
  const out = [], nfs = S.exnf.filter(n => n.status !== 'Cancelado'), seen = new Map();
  nfs.forEach(n => {
    (n.itens || []).forEach(x => {
      const it = exBy('exitens', x.id); if (!it) { out.push({ tipo: 'Item inexistente', nf: n, it: null, det: 'Item removido do sistema', prev: 0, cob: num(x.valor) }); return; }
      if (it.status !== 'Realizado') out.push({ tipo: 'Cobrado e não realizado', nf: n, it, det: `Status atual do exame: ${it.status}`, prev: num(it.valor), cob: num(x.valor) });
      if (Math.abs(num(x.valor) - num(it.valor)) > 0.005) out.push({ tipo: 'Divergência de valor', nf: n, it, det: `Previsto ${fmtBRL(it.valor)} × cobrado ${fmtBRL(x.valor)}`, prev: num(it.valor), cob: num(x.valor) });
      const k = [it.colabId, it.exameId, it.tipoAsoId, it.dtReal || it.dtSolic].join('|'); if (seen.has(k)) out.push({ tipo: 'Cobrança em duplicidade', nf: n, it, det: `Mesmo colaborador/exame/tipo/data já cobrado na NF ${seen.get(k).numero}`, prev: num(it.valor), cob: num(x.valor) }); else seen.set(k, n);
    });
    if (has(n.valorNF) && Math.abs(num(n.valorNF) - exNfSoma(n)) > 0.005) out.push({ tipo: 'Total da NF difere dos itens', nf: n, it: null, det: `Valor da NF ${fmtBRL(n.valorNF)} × soma dos itens ${fmtBRL(exNfSoma(n))}`, prev: exNfSoma(n), cob: num(n.valorNF) });
  });
  return out.map((o, i) => Object.assign(o, { id: 'c' + i }));
}
const EX_GROUPS = {
  cliente: { l: 'Cliente', fn: i => exCliente(i.contratoId) }, empresa: { l: 'Empresa', fn: i => exGrupo(exEmpDe(i)) || exEmpNome(exEmpDe(i)) }, contrato: { l: 'Contrato', fn: i => ctNome(i.contratoId) }, posto: { l: 'Posto de trabalho', fn: i => exN('expostos', i.postoId) }, funcao: { l: 'Função', fn: i => exN('exfuncoes', i.funcaoId) },
  tipoAso: { l: 'Tipo de ASO', fn: i => exN('extipos', i.tipoAsoId) }, exame: { l: 'Tipo de exame', fn: i => exN('exexames', i.exameId) }, clinica: { l: 'Clínica', fn: i => exN('exclinicas', i.clinicaId, 'fantasia') }, colab: { l: 'Colaborador', fn: i => exColab(i.colabId).nome || '' },
  comp: { l: 'Competência (solicitação)', fn: i => exComp(i.dtSolic) }, compReal: { l: 'Competência (realização)', fn: i => exComp(i.dtReal) }, cc: { l: 'Centro de custo', fn: i => exCcOf(i.postoId, i.contratoId) }
};
function exContaNF(nf) {
  const its = (nf.itens || []).map(x => ({ x, it: exBy('exitens', x.id) })).filter(o => o.it);
  const porCt = {}; its.forEach(o => { porCt[o.it.contratoId || ''] = (porCt[o.it.contratoId || ''] || 0) + num(o.x.valor); });
  const total = has(nf.valorNF) ? num(nf.valorNF) : exNfSoma(nf); const emps = exUniq(its.map(o => exEmpDe(o.it)).filter(Boolean));
  const cat = catsPagar().find(c => /EXAME|ASO/.test(IMP.normI(c))) || catsPagar().find(c => /SAUDE|MEDIC/.test(IMP.normI(c))) || 'Fornecedores';
  const cts = Object.keys(porCt).filter(Boolean); const cl = exBy('exclinicas', nf.clinicaId) || {};
  const rec = { empresaId: emps.length === 1 ? emps[0] : empDef(), fornecedor: cl.fantasia || cl.razao || '', categoria: cat, comp: nf.compFat ? nf.compFat.slice(3) + '-' + nf.compFat.slice(0, 2) : (nf.data || today()).slice(0, 7), descricao: `Exames ocupacionais — NF ${nf.numero} (${its.length} exame(s))`, valor: total, emissao: nf.data || '', vencimento: nf.venc || '', numDoc: nf.numero, exNF: nf.id, obs: 'Gerada a partir da Gestão de Exames' };
  if (cts.length === 1) rec.contratoId = cts[0]; else if (cts.length > 1) { const tot = sum(cts, c => porCt[c]); rec.rateio = cts.map(c => ({ contratoId: c, valor: round2(porCt[c] * total / tot), pct: round2(porCt[c] / tot * 100) })); const dif = round2(total - sum(rec.rateio, 'valor')); rec.rateio[rec.rateio.length - 1].valor = round2(rec.rateio[rec.rateio.length - 1].valor + dif); }
  if (emps.length > 1) toast('Esta NF tem exames de Gradual e Corin: confira a empresa da conta a pagar (o rateio por contrato já foi preenchido).', 'warn', 8000);
  editRec('pagar', rec);
}
function exNfForm(nf, preItems, preClinic) {
  const novo = !nf; nf = nf ? JSON.parse(JSON.stringify(nf)) : { clinicaId: preClinic || (S.exclinicas.find(exAtivo) || {}).id, compFat: exComp(today()), data: today(), venc: '', status: 'Faturado', itens: [], valorNF: null };
  const F = (l, inner, w = 'w4') => `<div class="f ${w}"><label>${l}</label>${inner}</div>`;
  const m = modal({ title: novo ? 'Nova nota fiscal da clínica' : 'Nota fiscal ' + esc(nf.numero), size: 'lg', ic: 'receipt', body: `<div class="fg">${F('Nº da NF *', `<input id="n_num" value="${esc(nf.numero || '')}">`)}${F('Clínica *', `<select id="n_cli">${S.exclinicas.map(c => `<option value="${c.id}" ${c.id === nf.clinicaId ? 'selected' : ''}>${esc(c.fantasia)}</option>`).join('')}</select>`)}${F('Competência de faturamento *', `<input type="month" id="n_comp" value="${nf.compFat ? nf.compFat.slice(3) + '-' + nf.compFat.slice(0, 2) : ''}">`)}
    ${F('Data de emissão *', `<input type="date" id="n_data" value="${nf.data || ''}">`)}${F('Vencimento', `<input type="date" id="n_venc" value="${nf.venc || ''}">`)}${F('Valor total da NF (R$)', `<input id="n_val" data-money value="${has(nf.valorNF) ? maskMoneyStr(nf.valorNF) : ''}" placeholder="Opcional – confronta com a soma dos itens">`)}
    ${F('Situação', `<select id="n_st">${EX_NF.map(s => `<option ${s === nf.status ? 'selected' : ''}>${s}</option>`).join('')}</select>`)}${F('Data de pagamento', `<input type="date" id="n_pg" value="${nf.dtPgto || ''}">`)}${F('Observações', `<input id="n_obs" value="${esc(nf.obs || '')}">`)}</div>
    <h4 style="margin:14px 0 6px">Exames da NF (confronto com os realizados)</h4><div id="n_items"></div><p class="small" style="margin-top:8px">Total selecionado: <b id="n_tot">R$ 0,00</b></p>`, foot: `<button class="btn" data-x>Cancelar</button><button class="btn p" id="n_ok">${icon('save')} Salvar NF</button>` });
  bindMasks(m.el);
  const sel = new Map((nf.itens || []).map(i => [i.id, num(i.valor)])); (preItems || []).forEach(id => { const it = exBy('exitens', id); if (it) sel.set(id, num(it.valor)); });
  const tot = () => { let t = 0; $$('[data-ni]:checked', m.el).forEach(c => { t += parseMoney($(`[data-nv="${c.dataset.ni}"]`, m.el).value) || 0; }); $('#n_tot', m.el).textContent = fmtBRL(t); };
  const paint = () => {
    const cli = $('#n_cli', m.el).value, mine = new Set((nf.itens || []).map(i => i.id));
    const cand = exSort(S.exitens.filter(i => i.clinicaId === cli && i.status !== 'Cancelado' && (!exNfOf(i) || mine.has(i.id))), i => (i.status === 'Realizado' ? '0' : '1') + (i.dtReal || i.dtSolic));
    $('#n_items', m.el).innerHTML = `<div class="tw" style="max-height:300px"><table class="t"><thead><tr><th></th><th>Nº</th><th>Empresa</th><th>Colaborador</th><th>Exame</th><th>Status</th><th>Realização</th><th class="num">Previsto</th><th>Cobrado (R$)</th></tr></thead><tbody>${cand.map(i => `<tr><td><input type="checkbox" data-ni="${i.id}" ${sel.has(i.id) ? 'checked' : ''}></td><td>${esc(exEncNum(i))}</td><td class="small">${esc(exGrupo(exEmpDe(i)))}</td><td>${esc(exColab(i.colabId).nome || '')}</td><td>${esc(exN('exexames', i.exameId))}</td><td>${exStTag(i.status)}</td><td>${fmtDate(i.dtReal)}</td><td class="num">${fmtBRL(i.valor)}</td><td><input data-money data-nv="${i.id}" style="width:110px" value="${maskMoneyStr(sel.has(i.id) ? sel.get(i.id) : i.valor)}"></td></tr>`).join('') || '<tr><td colspan="9" class="muted">Nenhum exame disponível para esta clínica.</td></tr>'}</tbody></table></div>`;
    bindMasks($('#n_items', m.el)); tot();
  };
  m.el.addEventListener('change', e => { const id = e.target.dataset.ni || e.target.dataset.nv; if (id) { const c = $(`[data-ni="${id}"]`, m.el); if (c.checked) sel.set(id, parseMoney($(`[data-nv="${id}"]`, m.el).value) || 0); else sel.delete(id); tot(); } if (e.target.id === 'n_cli') { sel.clear(); paint(); } if (e.target.id === 'n_st' && e.target.value === 'Pago' && !$('#n_pg', m.el).value) $('#n_pg', m.el).value = today(); });
  m.el.addEventListener('input', e => { if (e.target.dataset.nv) tot(); });
  paint();
  $('#n_ok', m.el).onclick = async () => {
    const g = id => $('#' + id, m.el).value.trim();
    if (!g('n_num')) return toast('Informe o número da NF.', 'err'); if (S.exnf.some(n => n.id !== nf.id && n.numero === g('n_num') && n.clinicaId === g('n_cli'))) return toast('NF já cadastrada para esta clínica.', 'err');
    const ids = $$('[data-ni]:checked', m.el).map(c => c.dataset.ni); if (!ids.length) return toast('Selecione ao menos um exame.', 'err');
    if (!g('n_data')) return toast('Informe a data de emissão.', 'err'); if (g('n_venc') && g('n_venc') < g('n_data')) return toast('Vencimento anterior à emissão.', 'err');
    if (g('n_st') === 'Pago' && !g('n_pg')) return toast('Informe a data de pagamento.', 'err');
    const [yy, mm] = g('n_comp').split('-'); if (!yy) return toast('Informe a competência de faturamento.', 'err');
    const o = Object.assign(nf, { numero: g('n_num'), clinicaId: g('n_cli'), compFat: mm + '/' + yy, data: g('n_data'), venc: g('n_venc'), valorNF: parseMoney(g('n_val')), status: g('n_st'), dtPgto: g('n_pg'), obs: g('n_obs'), itens: ids.map(id => ({ id, valor: parseMoney($(`[data-nv="${id}"]`, m.el).value) || 0 })) });
    const naoReal = ids.filter(id => exBy('exitens', id).status !== 'Realizado').length;
    await save('exnf', o, { desc: `NF ${o.numero} — ${exN('exclinicas', o.clinicaId, 'fantasia')} — ${ids.length} item(ns) — ${fmtBRL(exNfSoma(o))}` });
    m.close(); toast('NF salva' + (naoReal ? ` · atenção: ${naoReal} item(ns) não realizado(s) — veja a Conciliação` : '.'), naoReal ? 'warn' : 'ok', 6000);
    if (novo && !S.pagar.some(p => p.exNF === o.id) && await confirmDlg(`NF ${esc(o.numero)} salva (${fmtBRL(has(o.valorNF) ? o.valorNF : exNfSoma(o))}). Gerar a conta a pagar desta NF agora?`, { ok: 'Gerar conta a pagar' })) exContaNF(o); else render();
  };
}
function exNfStatus(id) {
  const nf = exBy('exnf', id);
  const m = modal({ title: 'Situação da NF ' + esc(nf.numero), size: 'sm', body: `<div class="fg"><div class="f w6"><label>Situação</label><select id="s_st">${EX_NF.map(s => `<option ${s === nf.status ? 'selected' : ''}>${s}</option>`).join('')}</select></div><div class="f w6"><label>Data de pagamento</label><input type="date" id="s_pg" value="${nf.dtPgto || ''}"></div></div>`, foot: `<button class="btn" data-x>Cancelar</button><button class="btn p" id="s_ok">Salvar</button>` });
  $('#s_st', m.el).onchange = e => { if (e.target.value === 'Pago' && !$('#s_pg', m.el).value) $('#s_pg', m.el).value = today(); };
  $('#s_ok', m.el).onclick = async () => { const st = $('#s_st', m.el).value, pg = $('#s_pg', m.el).value; if (st === 'Pago' && !pg) return toast('Informe a data de pagamento.', 'err'); const de = nf.status; nf.status = st; nf.dtPgto = pg; await save('exnf', nf, { desc: `NF ${nf.numero}: ${de} → ${st}` }); m.close(); toast('Situação atualizada.', 'ok'); render(); };
}
V.exfin = host => {
  const its = exItensVis(), ids = new Set(its.map(i => i.id)), nfs = S.exnf.filter(n => !(n.itens || []).length || (n.itens || []).some(x => ids.has(x.id)));
  const realIts = its.filter(i => i.status === 'Realizado'), naoCanc = nfs.filter(n => n.status !== 'Cancelado');
  const solic = sum(its.filter(i => i.status !== 'Cancelado'), i => num(i.valor)), real = sum(realIts, i => num(i.valor)), fat = sum(naoCanc, exNfSoma), pago = sum(naoCanc.filter(n => n.status === 'Pago'), exNfSoma);
  const aFat = realIts.filter(i => !exNfOf(i)), C = exConcilia().filter(d => !d.it || ids.has(d.it.id));
  const tabs = [['resumo', 'Indicadores e custos'], ['afat', `A faturar (${aFat.length})`], ['nf', `Notas fiscais (${nfs.length})`], ['conc', `Conciliação (${C.length})`]];
  host.innerHTML = `<p class="small muted" style="margin-top:0">Valores previstos × cobrados pelas clínicas, notas fiscais e conciliação com os exames efetivamente realizados.</p><div class="tabs">${tabs.map(t => `<button class="${EXF.tab === t[0] ? 'on' : ''}" data-ft="${t[0]}">${t[1]}</button>`).join('')}</div><div id="f_b"></div>`;
  $$('[data-ft]', host).forEach(b => b.onclick = () => { EXF.tab = b.dataset.ft; render(); });
  const b = $('#f_b', host);
  if (EXF.tab === 'resumo') {
    const rows = [...exGroup(realIts, EX_GROUPS[EXF.grp].fn)].map(([k, a], i) => ({ id: 'g' + i, k: k || '(não informado)', q: a.length, v: sum(a, x => num(x.valor)) })); const tot = sum(rows, 'v');
    b.innerHTML = `<div class="kpis" style="margin-bottom:14px">${kpiHTML([['Valor solicitado', fmtBRL(solic), 'clipboard-list', 'var(--info)', 'exames não cancelados'], ['Valor realizado', fmtBRL(real), 'check-circle', 'var(--ok)', realIts.length + ' exame(s)'], ['Valor faturado', fmtBRL(fat), 'receipt', 'var(--navy)', naoCanc.length + ' NF(s)'], ['Valor pago', fmtBRL(pago), 'badge-check', 'var(--verde)'], ['Pendente de pagamento', fmtBRL(fat - pago), 'clock', 'var(--warn)', 'faturado − pago'], ['Realizado não faturado', fmtBRL(sum(aFat, i => num(i.valor))), 'alert-triangle', 'var(--warn)', aFat.length + ' exame(s)']])}</div>
      <div class="toolbar"><b>Custo realizado por</b><select id="f_grp">${Object.entries(EX_GROUPS).map(([k, g]) => `<option value="${k}" ${EXF.grp === k ? 'selected' : ''}>${g.l}</option>`).join('')}</select><span class="sp"></span>${exportMenu()}</div><div id="f_tb"></div>`;
    const cols = [{ k: 'k', l: EX_GROUPS[EXF.grp].l }, { k: 'q', l: 'Exames realizados', num: true }, mCol('v', 'Custo realizado'), mCol('m', 'Custo médio', r => r.q ? r.v / r.q : 0), { k: 'p', l: '% do total', num: true, f: r => exPct(tot ? r.v / tot * 100 : 0), v: r => r.v, x: r => round2(tot ? r.v / tot * 100 : 0) }];
    renderTable($('#f_tb', b), { id: 'tb_exfgrp', rows, cols, defSort: { k: 'v', d: -1 }, foot: { v: () => fmtBRL(tot) } });
    $('#f_grp', b).onchange = e => { EXF.grp = e.target.value; render(); }; bindExport(b, () => ({ title: 'Custo de exames por ' + EX_GROUPS[EXF.grp].l, cols, rows: TABLES.tb_exfgrp.sorted }));
  } else if (EXF.tab === 'afat') {
    b.innerHTML = `<div class="toolbar"><span class="small muted">Exames realizados que ainda não constam em nenhuma NF. Selecione exames de uma mesma clínica e gere a nota fiscal.</span><span class="sp"></span><button class="btn p" id="f_gnf">${icon('plus')} Gerar NF com selecionados</button></div><div id="f_tb"></div>`;
    renderTable($('#f_tb', b), { id: 'tb_exafat', rows: aFat, select: true, defSort: { k: 'dtReal', d: 1 }, cols: [{ k: 'num', l: 'Nº', f: r => esc(exEncNum(r)), v: exEncNum }, { k: 'emp', l: 'Empresa', f: r => esc(exGrupo(exEmpDe(r))), v: r => exGrupo(exEmpDe(r)) }, dCol('dtReal', 'Realização'), { k: 'col', l: 'Colaborador', f: r => esc(exColab(r.colabId).nome || ''), v: r => exColab(r.colabId).nome || '' }, ctCol, { k: 'ex', l: 'Exame', f: r => esc(exN('exexames', r.exameId)), v: r => exN('exexames', r.exameId) }, { k: 'cli', l: 'Clínica', f: r => esc(exN('exclinicas', r.clinicaId, 'fantasia')), v: r => exN('exclinicas', r.clinicaId, 'fantasia') }, mCol('valor', 'Valor')], foot: { valor: sumFoot(r => num(r.valor)) } });
    $('#f_gnf', b).onclick = () => { const s = [...(TABLES.tb_exafat.sel || [])]; if (!s.length) return toast('Selecione os exames na tabela.', 'warn'); const cl = exUniq(s.map(id => exBy('exitens', id).clinicaId)); if (cl.length > 1) return toast('Selecione exames de uma única clínica por NF.', 'err'); exNfForm(null, s, cl[0]); };
  } else if (EXF.tab === 'nf') {
    b.innerHTML = `<div class="toolbar"><span class="sp"></span><button class="btn p" id="f_nnf">${icon('plus')} Nova NF / conciliação</button></div><div id="f_tb"></div>`;
    renderTable($('#f_tb', b), { id: 'tb_exnf', rows: nfs, defSort: { k: 'data', d: -1 }, cols: [{ k: 'numero', l: 'Nº NF' }, { k: 'cli', l: 'Clínica', f: r => esc(exN('exclinicas', r.clinicaId, 'fantasia')), v: r => exN('exclinicas', r.clinicaId, 'fantasia') }, { k: 'compFat', l: 'Comp. faturamento', v: r => exCompKey(r.compFat) }, dCol('data', 'Emissão'), dCol('venc', 'Vencimento'), { k: 'n', l: 'Itens', num: true, f: r => (r.itens || []).length, v: r => (r.itens || []).length }, mCol('soma', 'Soma itens', exNfSoma), { k: 'valorNF', l: 'Valor NF', num: true, f: r => has(r.valorNF) ? fmtBRL(r.valorNF) : '—', v: r => num(r.valorNF), money: true }, dCol('dtPgto', 'Pagamento'), { k: 'status', l: 'Status', f: r => exStTag(r.status), v: r => r.status }, { k: 'cp', l: 'Contas a Pagar', f: r => S.pagar.some(p => p.exNF === r.id) ? '<span class="tag ok">Lançada</span>' : '<span class="tag">Não lançada</span>', v: r => S.pagar.some(p => p.exNF === r.id) ? 1 : 0 }],
      actions: r => `<button class="btn sm" data-act="ed" title="Editar / itens">${icon('pencil')}</button><button class="btn sm" data-act="st" title="Situação financeira">${icon('check-circle')}</button>${S.pagar.some(p => p.exNF === r.id) ? `<button class="btn sm" data-act="vcp" title="Ver conta a pagar">${icon('receipt')}</button>` : `<button class="btn sm p" data-act="gcp" title="Gerar conta a pagar">${icon('receipt')} Conta a pagar</button>`}`,
      bind: h => h.addEventListener('click', e => { const bt = e.target.closest('[data-act]'); if (!bt) return; const id = bt.closest('tr').dataset.id, a = bt.dataset.act, nf = exBy('exnf', id); if (a === 'ed') exNfForm(nf); if (a === 'st') exNfStatus(id); if (a === 'gcp') exContaNF(nf); if (a === 'vcp') go('pagar?id=' + S.pagar.find(p => p.exNF === id).id); }) });
    $('#f_nnf', b).onclick = () => exNfForm();
  } else {
    b.innerHTML = `<div class="card" style="margin-bottom:10px;border-left:4px solid ${C.length ? 'var(--warn)' : 'var(--ok)'}">${C.length ? `${C.length} divergência(s) entre as notas fiscais e os exames do sistema.` : 'Nenhuma divergência: todas as NFs conferem com os exames realizados.'}</div><div id="f_tb"></div>`;
    renderTable($('#f_tb', b), { id: 'tb_exconc', rows: C, cols: [{ k: 'tipo', l: 'Tipo', f: r => `<span class="tag err">${esc(r.tipo)}</span>`, v: r => r.tipo }, { k: 'nf', l: 'NF', f: r => esc(r.nf.numero), v: r => r.nf.numero }, { k: 'cli', l: 'Clínica', f: r => esc(exN('exclinicas', r.nf.clinicaId, 'fantasia')), v: r => exN('exclinicas', r.nf.clinicaId, 'fantasia') }, { k: 'col', l: 'Colaborador', f: r => esc(r.it ? exColab(r.it.colabId).nome : ''), v: r => r.it ? exColab(r.it.colabId).nome : '' }, { k: 'ex', l: 'Exame', f: r => esc(r.it ? exN('exexames', r.it.exameId) : ''), v: r => r.it ? exN('exexames', r.it.exameId) : '' }, { k: 'det', l: 'Detalhe' }, mCol('prev', 'Previsto'), mCol('cob', 'Cobrado')],
      actions: () => `<button class="btn sm" data-act="ed" title="Abrir NF">${icon('pencil')}</button>`, bind: h => h.addEventListener('click', e => { const bt = e.target.closest('[data-act]'); if (!bt) return; const r = C.find(x => x.id === bt.closest('tr').dataset.id); if (r) exNfForm(r.nf); }) });
  }
  refreshIcons(host);
};

/* ---------- Filtros comuns (painel e relatórios) ---------- */
const exF0 = () => ({ dt: 'solic', modo: 'todas', mes: String(new Date().getMonth() + 1).padStart(2, '0'), ano: String(new Date().getFullYear()), de: '', ate: '', comp: '', cliente: '', contrato: [], posto: [], funcao: [], colab: '', sup: '', tipo: '', exame: [], clinica: '', stEx: '', stAso: '', stFin: '', cc: '' });
function exFiltersHTML(p, F, mini) {
  const o = (arr, sel) => arr.map(x => { const v = x.v ?? x, l = x.l ?? x; const s = Array.isArray(sel) ? sel.includes(v) : sel === v; return `<option value="${esc(v)}" ${s ? 'selected' : ''}>${esc(l)}</option>`; }).join('');
  const fld = (k, l, inner) => `<div class="f w3" data-fk="${k}"><label>${l}</label>${inner}</div>`;
  const id = k => `${p}_${k}`;
  const sel = (k, l, arr, multi) => fld(k, l + (multi ? ' <small class="muted">(Ctrl+clique)</small>' : ''), `<select id="${id(k)}" ${multi ? 'multiple size="3"' : ''}>${multi ? '' : '<option value="">Todos</option>'}${o(arr, F[k])}</select>`);
  const cts = exSort(S.contratos.filter(c => !c.arquivado && empOk(c.empresaId)), c => c.nome);
  const sup = exUniq(S.exenc.map(e => e.supervisor).concat(S.expostos.map(x => x.supervisor)).filter(Boolean)).sort();
  const ccs = exUniq(S.expostos.map(x => x.centroCusto).concat(cts.map(c => c.centroCusto)).filter(Boolean)).sort();
  let h = fld('dt', 'Tipo de data', `<select id="${id('dt')}">${o([{ v: 'solic', l: 'Competência de solicitação' }, { v: 'real', l: 'Competência de realização' }, { v: 'aso', l: 'Recebimento do ASO' }, { v: 'fat', l: 'Competência de faturamento' }], F.dt)}</select>`) +
    fld('modo', 'Período', `<select id="${id('modo')}">${o([{ v: 'todas', l: 'Todas as competências' }, { v: 'mes', l: 'Mês / ano' }, { v: 'ano', l: 'Ano' }, { v: 'intervalo', l: 'Intervalo de datas' }, { v: 'comp', l: 'Competência específica' }], F.modo)}</select>`) +
    fld('mes', 'Mês', `<select id="${id('mes')}">${EX_MESES.map((m, i) => `<option value="${String(i + 1).padStart(2, '0')}" ${F.mes === String(i + 1).padStart(2, '0') ? 'selected' : ''}>${m}</option>`).join('')}</select>`) + fld('ano', 'Ano', `<input type="number" id="${id('ano')}" min="2000" max="2100" value="${esc(F.ano)}">`) +
    fld('de', 'De', `<input type="date" id="${id('de')}" value="${F.de}">`) + fld('ate', 'Até', `<input type="date" id="${id('ate')}" value="${F.ate}">`) + fld('comp', 'Competência', `<input type="month" id="${id('comp')}" value="${F.comp}">`) +
    sel('cliente', 'Cliente', exUniq(cts.map(c => c.clienteRazao || c.nome)).sort()) + sel('contrato', 'Contrato', cts.map(c => ({ v: c.id, l: c.nome })), 1) + sel('posto', 'Posto', exSort(S.expostos, x => x.nome).map(x => ({ v: x.id, l: x.nome + ' – ' + ctNome(x.contratoId) })), 1) + sel('funcao', 'Função', exSort(S.exfuncoes, x => x.nome).map(x => ({ v: x.id, l: x.nome })), 1) +
    sel('tipo', 'Tipo de ASO', S.extipos.map(x => ({ v: x.id, l: x.nome }))) + sel('clinica', 'Clínica', S.exclinicas.map(x => ({ v: x.id, l: x.fantasia })));
  if (!mini) h += sel('colab', 'Colaborador', exSort(S.excolab.filter(matchEmp), x => x.nome).map(x => ({ v: x.id, l: x.nome }))) + sel('sup', 'Supervisor', sup) + sel('exame', 'Tipo de exame', exSort(S.exexames, x => x.nome).map(x => ({ v: x.id, l: x.nome })), 1) + sel('stEx', 'Status do exame', EX_ST) + sel('stAso', 'Status do ASO', EX_ASO) + sel('stFin', 'Situação financeira', EX_NF) + sel('cc', 'Centro de custo', ccs);
  return h;
}
function exReadF(p, root) { const F = exF0(); Object.keys(F).forEach(k => { const e = $(`#${p}_${k}`, root); if (!e) return; F[k] = e.multiple ? [...e.selectedOptions].map(x => x.value) : e.value; }); return F; }
function exPeriodVis(p, root) { const m = ($(`#${p}_modo`, root) || {}).value; const show = { mes: m === 'mes', ano: m === 'mes' || m === 'ano', de: m === 'intervalo', ate: m === 'intervalo', comp: m === 'comp' }; Object.entries(show).forEach(([k, v]) => { const f = $(`#${p}_${k}`, root); if (f) f.closest('.f').style.display = v ? '' : 'none'; }); }
function exFilter(F, skipDate) {
  const inA = (arr, v) => !arr || !arr.length || arr.includes(v);
  return exItensVis().filter(it => {
    if (F.cliente && exCliente(it.contratoId) !== F.cliente) return false;
    if (!inA(F.contrato, it.contratoId) || !inA(F.posto, it.postoId) || !inA(F.funcao, it.funcaoId) || !inA(F.exame, it.exameId)) return false;
    if (F.colab && it.colabId !== F.colab) return false; if (F.tipo && it.tipoAsoId !== F.tipo) return false; if (F.clinica && it.clinicaId !== F.clinica) return false;
    if (F.stEx && it.status !== F.stEx) return false; if (F.stAso && exAsoSt(it) !== F.stAso) return false; if (F.stFin && exFinSt(it) !== F.stFin) return false; if (F.cc && exCcOf(it.postoId, it.contratoId) !== F.cc) return false;
    if (F.sup) { const e = exBy('exenc', it.encId) || {}; if ((e.supervisor || exSupOf(it.postoId, it.contratoId)) !== F.sup) return false; }
    if (!skipDate && F.modo !== 'todas') { const d = exItDate(it, F.dt); if (!d) return false; if (F.modo === 'mes') { if (d.slice(5, 7) !== F.mes || d.slice(0, 4) !== String(F.ano)) return false; } else if (F.modo === 'ano') { if (d.slice(0, 4) !== String(F.ano)) return false; } else if (F.modo === 'intervalo') { if ((F.de && d < F.de) || (F.ate && d > F.ate)) return false; } else if (F.modo === 'comp') { if (F.comp && d.slice(0, 7) !== F.comp) return false; } }
    return true;
  });
}
function exPeriodoTxt(F) { const dt = { solic: 'solicitação', real: 'realização', aso: 'recebimento do ASO', fat: 'faturamento' }[F.dt]; if (F.modo === 'todas') return 'Todas as competências (data de ' + dt + ')'; if (F.modo === 'mes') return `${EX_MESES[+F.mes - 1]}/${F.ano} (data de ${dt})`; if (F.modo === 'ano') return `Ano ${F.ano} (data de ${dt})`; if (F.modo === 'intervalo') return `${fmtDate(F.de) || '…'} a ${fmtDate(F.ate) || '…'} (data de ${dt})`; return `Competência ${F.comp ? F.comp.slice(5) + '/' + F.comp.slice(0, 4) : '—'} (data de ${dt})`; }
function exFiltrosTxt(F) {
  const L = [], nm = (st, ids, k) => ids.map(i => exN(st, i, k)).join(', ');
  if (UI.empresa) L.push('Empresa: ' + exEmpNome(UI.empresa)); if (F.cliente) L.push('Cliente: ' + F.cliente); if (F.contrato.length) L.push('Contrato: ' + F.contrato.map(ctNome).join(', ')); if (F.posto.length) L.push('Posto: ' + nm('expostos', F.posto)); if (F.funcao.length) L.push('Função: ' + nm('exfuncoes', F.funcao));
  if (F.colab) L.push('Colaborador: ' + exN('excolab', F.colab)); if (F.sup) L.push('Supervisor: ' + F.sup); if (F.tipo) L.push('Tipo ASO: ' + exN('extipos', F.tipo)); if (F.exame.length) L.push('Exame: ' + nm('exexames', F.exame)); if (F.clinica) L.push('Clínica: ' + exN('exclinicas', F.clinica, 'fantasia'));
  if (F.stEx) L.push('Status exame: ' + F.stEx); if (F.stAso) L.push('Status ASO: ' + F.stAso); if (F.stFin) L.push('Situação financeira: ' + F.stFin); if (F.cc) L.push('Centro de custo: ' + F.cc);
  return L.length ? L.join(' · ') : 'Nenhum filtro adicional aplicado';
}
const exCompsSorted = arr => exUniq(arr.filter(Boolean)).sort((a, b) => exCompKey(a).localeCompare(exCompKey(b)));
const exTopN = (m, n, f) => exSort([...m], ([k, a]) => -f(a)).slice(0, n);

/* ---------- Painel ---------- */
const EXD = { F: exF0() };
V.exdash = host => {
  const L = exVencLists(), al = [];
  if (L.encExp.length) al.push(`${L.encExp.length} encaminhamento(s) com validade expirada e exames em aberto.`); if (L.venc.length) al.push(`${L.venc.length} colaborador(es) com ASO vencido.`);
  if (!S.excolab.length) al.push('Nenhum colaborador cadastrado. Comece pelos cadastros (funções com periodicidade PCMSO, clínicas e preços) e cadastre os colaboradores.');
  host.innerHTML = `${al.map(a => `<div class="card" style="margin-bottom:10px;border-left:4px solid var(--warn)">${icon('alert-triangle')} ${a}</div>`).join('')}<div class="card" style="margin-bottom:14px"><div class="fg" id="dfl">${exFiltersHTML('xd', EXD.F, true)}<div class="f w3"><label>&nbsp;</label><button class="btn" id="d_clr">Limpar filtros</button></div></div></div><div class="kpis" id="d_k" style="margin-bottom:14px"></div>
   <div class="grid g2" id="d_ch">${[['x_sr', 'Solicitados × realizados × pendentes × cancelados'], ['x_evo', 'Evolução mensal (solicitações e realizações)'], ['x_status', 'Distribuição por status do exame'], ['x_ct', 'Exames por contrato (top 10)'], ['x_posto', 'Exames por posto (top 10)'], ['x_fun', 'Exames por função'], ['x_tipo', 'Exames por tipo de ASO'], ['x_ex', 'Exames por procedimento'], ['x_rq', 'Ranking de contratos por quantidade realizada'], ['x_rc', 'Ranking de contratos por custo realizado'], ['x_custo', 'Evolução mensal de custos'], ['x_comp', 'Comparativo entre competências (coorte de solicitação)']].map(([id, t]) => `<div class="card"><h3>${t}</h3><div style="height:250px"><canvas id="${id}"></canvas></div></div>`).join('')}</div>`;
  const root = $('#dfl', host); exPeriodVis('xd', root);
  root.addEventListener('change', e => { if (e.target.id === 'xd_modo') exPeriodVis('xd', root); EXD.F = exReadF('xd', root); paint(); });
  $('#d_clr', host).onclick = () => { EXD.F = exF0(); render(); };
  const paint = () => {
    UI.charts.forEach(c => { try { c.destroy(); } catch (e) { } }); UI.charts = [];
    const items = exFilter(EXD.F), M = exMetrics(items), K = (l, v, ic, c, s) => [l, v, ic, c, s];
    $('#d_k', host).innerHTML = kpiHTML([K('Colaboradores cadastrados', fmtNum(S.excolab.filter(matchEmp).length), 'users', 'var(--navy)', S.excolab.filter(c => matchEmp(c) && (c.status || 'Ativo') === 'Ativo').length + ' ativos'), K('Colaboradores encaminhados', fmtNum(M.encaminhados), 'user-check', 'var(--navy)', 'distintos no filtro'), K('Encaminhamentos', fmtNum(M.encs), 'files', 'var(--navy)', 'documentos únicos'), K('Exames solicitados', fmtNum(M.solic), 'clipboard-list', 'var(--info)', 'inclui cancelados'), K('Exames realizados', fmtNum(M.real), 'check-circle', 'var(--ok)'), K('Exames pendentes', fmtNum(M.pend), 'hourglass', 'var(--warn)', 'solic. − real. − canc.'), K('Exames agendados', fmtNum(M.ag), 'calendar', 'var(--info)'), K('Exames cancelados', fmtNum(M.canc), 'ban', 'var(--cinza)'), K('Não compareceu', fmtNum(M.nc), 'user-x', 'var(--warn)'),
      K('ASOs recebidos', fmtNum(M.asoRec), 'file-check', 'var(--ok)'), K('ASOs aguardando recebimento', fmtNum(M.asoAg), 'file-clock', 'var(--warn)'), K('ASOs vencidos', fmtNum(M.asoVenc), 'alert-octagon', 'var(--err)', 'colaboradores no filtro'), K('ASOs próximos do vencimento', fmtNum(M.asoProx), 'clock', 'var(--warn)', 'em até 30 dias'), K('% de realização', exPct(M.pctReal), 'percent', 'var(--ok)', 'realizados ÷ não cancelados'), K('Tempo médio solic. → realiz.', exDec(M.tempo) + ' dias', 'timer', 'var(--cinza)'), K('Valor total solicitado', fmtBRL(M.valSolic), 'coins', 'var(--info)'), K('Valor total realizado', fmtBRL(M.valReal), 'coins', 'var(--verde)'), K('Valor médio por exame', fmtBRL(M.valMed), 'calculator', 'var(--cinza)')]);
    refreshIcons($('#d_k', host));
    const grp = k => exGroup(items, EX_GROUPS[k].fn), cnt = a => a.length, rl = a => a.filter(i => i.status === 'Realizado').length;
    const bar = (id, labels, ds, opt = {}) => chart(id, { type: 'bar', data: { labels, datasets: ds }, options: Object.assign({ scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }, opt) });
    bar('x_sr', ['Solicitados', 'Realizados', 'Pendentes', 'Cancelados'], [{ label: 'Exames', data: [M.solic, M.real, M.pend, M.canc], backgroundColor: ['#1D4C86', '#0F5A61', '#d4a106', '#8A9299'] }], { plugins: { legend: { display: false } } });
    const cs = exCompsSorted([...items.map(i => exComp(i.dtSolic)), ...items.map(i => exComp(i.dtReal))]);
    chart('x_evo', { type: 'line', data: { labels: cs, datasets: [{ label: 'Solicitados', data: cs.map(c => items.filter(i => exComp(i.dtSolic) === c).length), borderColor: '#0A2D5E', backgroundColor: '#0A2D5E', tension: .3 }, { label: 'Realizados', data: cs.map(c => items.filter(i => i.status === 'Realizado' && exComp(i.dtReal) === c).length), borderColor: '#0F5A61', backgroundColor: '#0F5A61', tension: .3 }] }, options: { scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } } });
    const stc = { 'Solicitado': '#1D4C86', 'Agendado': '#2C8790', 'Reagendado': '#d4a106', 'Realizado': '#0F5A61', 'Não compareceu': '#ea580c', 'Cancelado': '#8A9299' }; const sts = EX_ST.map(s => [s, items.filter(i => i.status === s).length]).filter(x => x[1]);
    chart('x_status', { type: 'doughnut', data: { labels: sts.map(x => x[0]), datasets: [{ data: sts.map(x => x[1]), backgroundColor: sts.map(x => stc[x[0]]) }] } });
    const two = (id, k, n) => { const t = exTopN(grp(k), n, cnt); bar(id, t.map(x => x[0] || '(sem informação)'), [{ label: 'Solicitados', data: t.map(x => cnt(x[1])), backgroundColor: '#1D4C86' }, { label: 'Realizados', data: t.map(x => rl(x[1])), backgroundColor: '#0F5A61' }]); };
    two('x_ct', 'contrato', 10); two('x_posto', 'posto', 10); two('x_fun', 'funcao', 12); two('x_ex', 'exame', 12);
    const tp = exTopN(grp('tipoAso'), 8, cnt); chart('x_tipo', { type: 'doughnut', data: { labels: tp.map(x => x[0] || '(sem informação)'), datasets: [{ data: tp.map(x => cnt(x[1])), backgroundColor: PAL }] } });
    const rq = exTopN(grp('contrato'), 10, rl); bar('x_rq', rq.map(x => x[0]), [{ label: 'Realizados', data: rq.map(x => rl(x[1])), backgroundColor: '#0A2D5E' }], { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 } } } });
    const cost = a => sum(a.filter(i => i.status === 'Realizado'), i => num(i.valor)), rc = exTopN(grp('contrato'), 10, cost);
    bar('x_rc', rc.map(x => x[0]), [{ label: 'Custo realizado', data: rc.map(x => round2(cost(x[1]))), backgroundColor: '#2C8790' }], { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => fmtBRL(c.parsed.x) } } }, scales: { x: { beginAtZero: true } } });
    chart('x_custo', { type: 'line', data: { labels: cs, datasets: [{ label: 'Previsto (comp. solicitação)', data: cs.map(c => round2(sum(items.filter(i => exComp(i.dtSolic) === c && i.status !== 'Cancelado'), i => num(i.valor)))), borderColor: '#0A2D5E', backgroundColor: '#0A2D5E', tension: .3 }, { label: 'Realizado (comp. realização)', data: cs.map(c => round2(sum(items.filter(i => i.status === 'Realizado' && exComp(i.dtReal) === c), i => num(i.valor)))), borderColor: '#2C8790', backgroundColor: '#2C8790', tension: .3 }] }, options: { scales: { y: { beginAtZero: true, ticks: { callback: v => fmtBRL(v) } } }, plugins: { tooltip: { callbacks: { label: c => c.dataset.label + ': ' + fmtBRL(c.parsed.y) } } } } });
    const last = exCompsSorted(items.map(i => exComp(i.dtSolic))).slice(-6);
    bar('x_comp', last, [{ label: 'Solicitados', data: last.map(c => items.filter(i => exComp(i.dtSolic) === c).length), backgroundColor: '#1D4C86' }, { label: 'Realizados (dos solicitados)', data: last.map(c => items.filter(i => exComp(i.dtSolic) === c && i.status === 'Realizado').length), backgroundColor: '#0F5A61' }, { label: 'Pendentes', data: last.map(c => items.filter(i => exComp(i.dtSolic) === c && !['Realizado', 'Cancelado'].includes(i.status)).length), backgroundColor: '#d4a106' }]);
  };
  paint(); refreshIcons(host);
};

/* ---------- Relatórios gerenciais ---------- */
const exFmtCell = (t, v) => v == null || v === '' ? '' : t === 'm' ? fmtBRL(v) : t === 'p' ? exPct(v) : t === 'n' ? fmtNum(v) : t === 'd' ? fmtDate(v) : String(v);
const exItemCols = () => [['Nº', 's'], ['Empresa', 's'], ['Comp.', 's'], ['Solicitação', 'd'], ['Colaborador', 's'], ['CPF', 's'], ['Contrato', 's'], ['Posto', 's'], ['Função', 's'], ['Tipo ASO', 's'], ['Exame', 's'], ['Clínica', 's'], ['Agendamento', 'd'], ['Realização', 'd'], ['Status', 's'], ['ASO', 's'], ['Valor', 'm']].map(([h, t]) => ({ h, t }));
const exItemRow = i => { const c = exColab(i.colabId); return [exEncNum(i), exGrupo(exEmpDe(i)), exComp(i.dtSolic), i.dtSolic, c.nome, hideCPF(c.cpf), ctNome(i.contratoId), exN('expostos', i.postoId), exN('exfuncoes', i.funcaoId), exN('extipos', i.tipoAsoId), exN('exexames', i.exameId), exN('exclinicas', i.clinicaId, 'fantasia'), i.dtAgend, i.dtReal, i.status, exAsoSt(i), num(i.valor)]; };
function exListRep(items) { const cols = exItemCols(), n = cols.length, sorted = exSort(items, i => ctNome(i.contratoId) + '|' + (i.dtSolic || '') + '|' + (exColab(i.colabId).nome || '')), rows = []; exGroup(sorted, i => ctNome(i.contratoId)).forEach((a, k) => { a.forEach(i => rows.push(exItemRow(i))); rows.push({ sub: true, cells: ['Subtotal – ' + (k || 'sem contrato'), '', '', '', a.length + ' exame(s)', ...Array(n - 6).fill(''), sum(a, i => num(i.valor))] }); }); return { cols, rows, totals: ['TOTAL GERAL', '', '', '', items.length + ' exame(s)', ...Array(n - 6).fill(''), sum(items, i => num(i.valor))] }; }
function exGrpRep(items, gk) { const cols = [{ h: EX_GROUPS[gk].l, t: 's' }, { h: 'Solicitados', t: 'n' }, { h: 'Realizados', t: 'n' }, { h: 'Pendentes', t: 'n' }, { h: 'Agendados', t: 'n' }, { h: 'Cancelados', t: 'n' }, { h: 'Não compareceu', t: 'n' }, { h: '% realização', t: 'p' }, { h: 'Valor solicitado', t: 'm' }, { h: 'Valor realizado', t: 'm' }, { h: 'Custo médio', t: 'm' }]; const row = (k, a) => { const M = exMetrics(a); return [k || '(não informado)', M.solic, M.real, M.pend, M.ag, M.canc, M.nc, M.pctReal, M.valSolic, M.valReal, M.valMed]; }; let rows = [...exGroup(items, EX_GROUPS[gk].fn)].map(([k, a]) => row(k, a)); rows = gk === 'comp' || gk === 'compReal' ? rows.sort((a, b) => exCompKey(a[0]).localeCompare(exCompKey(b[0]))) : exSort(rows, r => String(r[0]).toLowerCase()); return { cols, rows, totals: row('TOTAL GERAL', items) }; }
function exCostRep(items, gk) { const real = items.filter(i => i.status === 'Realizado'), tot = sum(real, i => num(i.valor)); const cols = [{ h: EX_GROUPS[gk].l, t: 's' }, { h: 'Exames realizados', t: 'n' }, { h: 'Custo realizado', t: 'm' }, { h: 'Custo médio', t: 'm' }, { h: '% do custo total', t: 'p' }, { h: 'Faturado', t: 'm' }, { h: 'Pago', t: 'm' }]; const rows = [...exGroup(real, EX_GROUPS[gk].fn)].map(([k, a]) => [k || '(não informado)', a.length, sum(a, i => num(i.valor)), a.length ? sum(a, i => num(i.valor)) / a.length : 0, tot ? sum(a, i => num(i.valor)) / tot * 100 : 0, sum(a, i => exCobrado(i) || 0), sum(a.filter(i => (exNfOf(i) || {}).status === 'Pago'), i => exCobrado(i) || 0)]).sort((a, b) => b[2] - a[2]); return { cols, rows, totals: ['TOTAL GERAL', real.length, tot, real.length ? tot / real.length : 0, 100, sum(rows, r => r[5]), sum(rows, r => r[6])] }; }
function exColabVencRep(F, pred) { const its = new Set(exFilter(F, true).map(i => i.colabId)); const useF = F.contrato.length || F.posto.length || F.funcao.length || F.colab || F.cliente || F.sup || F.cc; const list = S.excolab.filter(c => matchEmp(c) && (c.status || 'Ativo') === 'Ativo' && (!useF || its.has(c.id) || ((!F.contrato.length || F.contrato.includes(c.contratoId)) && (!F.posto.length || F.posto.includes(c.postoId)) && (!F.funcao.length || F.funcao.includes(c.funcaoId)) && (!F.colab || F.colab === c.id)))).map(c => ({ c, v: exVenc(c) })).filter(x => pred(x.v)); const cols = [{ h: 'Colaborador', t: 's' }, { h: 'CPF', t: 's' }, { h: 'Contrato', t: 's' }, { h: 'Posto', t: 's' }, { h: 'Função', t: 's' }, { h: 'Último ASO', t: 'd' }, { h: 'Vencimento', t: 'd' }, { h: 'Dias', t: 'n' }, { h: 'Situação', t: 's' }, { h: 'Exame em aberto', t: 's' }]; return { cols, rows: exSort(list, x => x.v.dias ?? 99999).map(x => [x.c.nome, hideCPF(x.c.cpf), ctNome(x.c.contratoId), exN('expostos', x.c.postoId), exN('exfuncoes', x.c.funcaoId), x.v.ult, x.v.prox, x.v.dias, x.v.sit, exHasOpen(x.c.id) ? 'Sim' : 'Não']), totals: ['TOTAL', '', '', '', '', '', '', '', list.length + ' colaborador(es)', ''] }; }
const exTipoN = i => exN('extipos', i.tipoAsoId);
const EX_REPORTS = [
  ['Exames', 'Geral de exames solicitados', F => exListRep(exFilter(F))], ['Exames', 'Exames realizados', F => exListRep(exFilter(F).filter(i => i.status === 'Realizado'))], ['Exames', 'Exames pendentes', F => exListRep(exFilter(F).filter(i => !['Realizado', 'Cancelado'].includes(i.status)))], ['Exames', 'Exames agendados', F => exListRep(exFilter(F).filter(i => ['Agendado', 'Reagendado'].includes(i.status)))], ['Exames', 'Exames cancelados', F => exListRep(exFilter(F).filter(i => i.status === 'Cancelado'))], ['Exames', 'Não comparecimento', F => exListRep(exFilter(F).filter(i => i.status === 'Não compareceu'))],
  ['Consolidados', 'Por empresa (Gradual / Corin)', F => exGrpRep(exFilter(F), 'empresa')], ['Consolidados', 'Por cliente', F => exGrpRep(exFilter(F), 'cliente')], ['Consolidados', 'Por contrato', F => exGrpRep(exFilter(F), 'contrato')], ['Consolidados', 'Por posto de trabalho', F => exGrpRep(exFilter(F), 'posto')], ['Consolidados', 'Por função', F => exGrpRep(exFilter(F), 'funcao')], ['Consolidados', 'Por colaborador', F => exGrpRep(exFilter(F), 'colab')], ['Consolidados', 'Por tipo de ASO', F => exGrpRep(exFilter(F), 'tipoAso')], ['Consolidados', 'Por tipo de exame', F => exGrpRep(exFilter(F), 'exame')], ['Consolidados', 'Por competência', F => exGrpRep(exFilter(F), 'comp')], ['Consolidados', 'Por clínica', F => exGrpRep(exFilter(F), 'clinica')],
  ['Tipos de ASO', 'ASOs admissionais', F => exListRep(exFilter(F).filter(i => exTipoN(i) === 'Admissional'))], ['Tipos de ASO', 'ASOs demissionais', F => exListRep(exFilter(F).filter(i => exTipoN(i) === 'Demissional'))], ['Tipos de ASO', 'ASOs periódicos', F => exListRep(exFilter(F).filter(i => exTipoN(i) === 'Periódico'))],
  ['Vencimentos', 'ASOs vencidos', F => exColabVencRep(F, v => v.sit === 'Vencido')], ['Vencimentos', 'ASOs próximos do vencimento (60 dias)', F => exColabVencRep(F, v => v.dias != null && v.dias >= 0 && v.dias <= 60)], ['Vencimentos', 'ASOs aguardando recebimento', F => exListRep(exFilter(F).filter(i => i.status === 'Realizado' && !i.dtASO))],
  ['Financeiro', 'Financeiro por competência', F => { const its = exFilter(F).filter(i => exNfOf(i)); const cols = [{ h: 'Competência de faturamento', t: 's' }, { h: 'NFs', t: 'n' }, { h: 'Exames faturados', t: 'n' }, { h: 'Valor faturado', t: 'm' }, { h: 'Valor pago', t: 'm' }, { h: 'A pagar', t: 'm' }]; const rows = [...exGroup(its, exCompFat)].sort((a, b) => exCompKey(a[0]).localeCompare(exCompKey(b[0]))).map(([k, a]) => { const f = sum(a, i => exCobrado(i)), p = sum(a.filter(i => exNfOf(i).status === 'Pago'), i => exCobrado(i)); return [k, exUniq(a.map(i => exNfOf(i).id)).length, a.length, f, p, f - p]; }); return { cols, rows, totals: ['TOTAL GERAL', sum(rows, r => r[1]), sum(rows, r => r[2]), sum(rows, r => r[3]), sum(rows, r => r[4]), sum(rows, r => r[5])] }; }],
  ['Financeiro', 'Custos por contrato', F => exCostRep(exFilter(F), 'contrato')], ['Financeiro', 'Custos por posto', F => exCostRep(exFilter(F), 'posto')], ['Financeiro', 'Custos por função', F => exCostRep(exFilter(F), 'funcao')],
  ['Financeiro', 'Divergências de faturamento', F => { const ids = new Set(exFilter(F).map(i => i.id)), D = exConcilia().filter(d => !d.it || ids.has(d.it.id)); return { cols: [{ h: 'Tipo', t: 's' }, { h: 'NF', t: 's' }, { h: 'Clínica', t: 's' }, { h: 'Colaborador', t: 's' }, { h: 'Exame', t: 's' }, { h: 'Detalhe', t: 's' }, { h: 'Previsto', t: 'm' }, { h: 'Cobrado', t: 'm' }], rows: D.map(d => [d.tipo, d.nf.numero, exN('exclinicas', d.nf.clinicaId, 'fantasia'), d.it ? exColab(d.it.colabId).nome : '', d.it ? exN('exexames', d.it.exameId) : '', d.det, d.prev, d.cob]), totals: ['TOTAL', D.length + ' divergência(s)', '', '', '', '', sum(D, d => d.prev), sum(D, d => d.cob)] }; }],
  ['Comparativos', 'Comparativo entre competências', F => { const its = exFilter(F, true), cs = exCompsSorted([...its.map(i => exComp(i.dtSolic)), ...its.map(i => exComp(i.dtReal))]); const cols = [{ h: 'Competência', t: 's' }, { h: 'Solicitados (comp. solicitação)', t: 'n' }, { h: 'Realizados (comp. realização)', t: 'n' }, { h: 'Valor solicitado', t: 'm' }, { h: 'Valor realizado', t: 'm' }, { h: 'Var. solicitados vs. anterior', t: 'p' }, { h: 'Var. realizados vs. anterior', t: 'p' }]; const rows = cs.map(c => { const so = its.filter(x => exComp(x.dtSolic) === c), re = its.filter(x => x.status === 'Realizado' && exComp(x.dtReal) === c); return [c, so.length, re.length, sum(so.filter(x => x.status !== 'Cancelado'), x => num(x.valor)), sum(re, x => num(x.valor)), 0, 0]; }); rows.forEach((r, i) => { if (i) { r[5] = rows[i - 1][1] ? (r[1] / rows[i - 1][1] - 1) * 100 : 0; r[6] = rows[i - 1][2] ? (r[2] / rows[i - 1][2] - 1) * 100 : 0; } }); return { cols, rows, totals: ['TOTAL', sum(rows, r => r[1]), sum(rows, r => r[2]), sum(rows, r => r[3]), sum(rows, r => r[4]), '', ''], note: 'Solicitados e realizados são contados cada um na sua própria competência. Para pendências use a visão por coorte (relatório "Por competência").' }; }],
  ['Comparativos', 'Consolidado anual', F => { const ano = String(F.ano || new Date().getFullYear()), its = exFilter(F, true); const cols = [{ h: 'Mês', t: 's' }, { h: 'Solicitados', t: 'n' }, { h: 'Realizados', t: 'n' }, { h: 'Cancelados (solic. no mês)', t: 'n' }, { h: 'Valor realizado', t: 'm' }, { h: 'Valor faturado (comp. faturamento)', t: 'm' }]; const rows = EX_MESES.map((m, i) => { const mm = String(i + 1).padStart(2, '0'); const so = its.filter(x => x.dtSolic && x.dtSolic.slice(0, 7) === ano + '-' + mm), re = its.filter(x => x.status === 'Realizado' && x.dtReal && x.dtReal.slice(0, 7) === ano + '-' + mm), fa = its.filter(x => exCompFat(x) === mm + '/' + ano); return [m + '/' + ano, so.length, re.length, so.filter(x => x.status === 'Cancelado').length, sum(re, x => num(x.valor)), sum(fa, x => exCobrado(x) || 0)]; }); return { cols, rows, totals: ['TOTAL ' + ano, sum(rows, r => r[1]), sum(rows, r => r[2]), sum(rows, r => r[3]), sum(rows, r => r[4]), sum(rows, r => r[5])], note: 'Ano de referência: ' + ano + ' (campo "Ano" do filtro).' }; }],
  ['Comparativos', 'Executivo de indicadores', F => { const M = exMetrics(exFilter(F)); return { cols: [{ h: 'Indicador', t: 's' }, { h: 'Valor', t: 's' }], rows: [['Colaboradores cadastrados', fmtNum(S.excolab.filter(matchEmp).length)], ['Colaboradores encaminhados', fmtNum(M.encaminhados)], ['Encaminhamentos', fmtNum(M.encs)], ['Exames solicitados', fmtNum(M.solic)], ['Exames realizados', fmtNum(M.real)], ['Exames pendentes', fmtNum(M.pend)], ['Exames agendados', fmtNum(M.ag)], ['Exames cancelados', fmtNum(M.canc)], ['Não compareceu', fmtNum(M.nc)], ['ASOs recebidos', fmtNum(M.asoRec)], ['ASOs aguardando recebimento', fmtNum(M.asoAg)], ['ASOs vencidos (colaboradores)', fmtNum(M.asoVenc)], ['ASOs próximos do vencimento (30 dias)', fmtNum(M.asoProx)], ['% de realização', exPct(M.pctReal)], ['Tempo médio solicitação → realização', exDec(M.tempo) + ' dias'], ['Valor total solicitado', fmtBRL(M.valSolic)], ['Valor total realizado', fmtBRL(M.valReal)], ['Valor médio por exame realizado', fmtBRL(M.valMed)]], totals: null }; }],
  ['Colaborador', 'Histórico individual do colaborador', F => { if (!F.colab) return { error: 'Selecione um colaborador no filtro "Colaborador" para gerar este relatório.' }; const c = exBy('excolab', F.colab), v = exVenc(c), r = exListRep(exFilter(Object.assign({}, F, { modo: 'todas' }))); r.note = `Colaborador: ${c.nome} · CPF ${hideCPF(c.cpf)} · Função ${exN('exfuncoes', c.funcaoId)} · Contrato ${ctNome(c.contratoId)} · Posto ${exN('expostos', c.postoId)} · Último ASO: ${fmtDate(v.ult) || '—'} · Próximo: ${fmtDate(v.prox) || '—'} (${v.sit})`; return r; }]
].map((r, i) => ({ id: i + 1, grupo: r[0], nome: r[1], fn: r[2] }));
const EXR = { id: 1, F: exF0(), data: null };
function exRepBuild(root) { EXR.F = exReadF('xr', root); const R = EX_REPORTS.find(r => r.id === EXR.id), d = R.fn(EXR.F); if (d.error) { toast(d.error, 'warn', 5000); return null; } return EXR.data = Object.assign({ R, F: EXR.F, emitido: Date.now(), user: SESS.nome || '' }, d); }
function exRepHTML(d) {
  const cell = (t, v) => `<td class="${t === 's' ? '' : 'num'}">${esc(exFmtCell(t, v))}</td>`;
  return `<div class="card" style="margin-top:14px"><div class="row" style="justify-content:space-between;align-items:flex-start"><div><h3 style="margin:0">${esc(d.R.nome)}</h3><div class="small muted">Período: <b>${esc(exPeriodoTxt(d.F))}</b> · Emitido em ${fmtDT(d.emitido)} por ${esc(d.user)}</div></div></div><div class="small" style="background:var(--card-2);padding:6px 10px;border-radius:8px;margin:8px 0"><b>Filtros:</b> ${esc(exFiltrosTxt(d.F))}</div>${d.note ? `<div class="small" style="margin-bottom:8px">${icon('info')} ${esc(d.note)}</div>` : ''}
   <div class="tw" style="max-height:62vh"><table class="t"><thead><tr>${d.cols.map(c => `<th class="${c.t === 's' ? '' : 'num'}">${esc(c.h)}</th>`).join('')}</tr></thead><tbody>${d.rows.length ? d.rows.map(r => r.sub ? `<tr style="background:var(--card-2);font-weight:600">${r.cells.map((v, i) => cell(d.cols[i].t, v)).join('')}</tr>` : `<tr>${r.map((v, i) => cell(d.cols[i].t, v)).join('')}</tr>`).join('') : `<tr><td colspan="${d.cols.length}" class="muted">Nenhum registro para os filtros informados.</td></tr>`}</tbody>${d.totals ? `<tfoot><tr>${d.totals.map((v, i) => `<td class="${d.cols[i].t === 's' ? '' : 'num'}"><b>${esc(exFmtCell(d.cols[i].t, v))}</b></td>`).join('')}</tr></tfoot>` : ''}</table></div><div class="small muted" style="margin-top:8px">${d.rows.filter(r => !r.sub).length} linha(s) · CPF mascarado conforme LGPD</div></div>`;
}
V.exrel = host => {
  const groups = [...exGroup(EX_REPORTS, r => r.grupo)];
  host.innerHTML = `<p class="small muted" style="margin-top:0">${EX_REPORTS.length} relatórios analíticos e sintéticos. O CPF é mascarado nos relatórios. As exportações respeitam os filtros aplicados.</p>
   <div class="card" style="margin-bottom:14px"><h3>${icon('list')} 1. Escolha o relatório</h3>${groups.map(([g, a]) => `<div class="small" style="margin:8px 0 4px;font-weight:600;text-transform:uppercase;color:var(--text-2)">${g}</div><div class="row" style="flex-wrap:wrap;gap:6px">${a.map(r => `<button class="btn sm ${r.id === EXR.id ? 'p' : ''}" data-rep="${r.id}">${r.id}. ${esc(r.nome)}</button>`).join('')}</div>`).join('')}</div>
   <div class="card"><h3>${icon('filter')} 2. Filtros (combináveis)</h3><div class="fg" id="rfl">${exFiltersHTML('xr', EXR.F, false)}</div><div class="row" style="margin-top:12px;flex-wrap:wrap"><button class="btn p" id="r_ger">${icon('bar-chart-3')} Gerar relatório</button><button class="btn" id="r_clr">${icon('rotate-ccw')} Limpar filtros</button><span class="sp"></span><button class="btn" data-rx="pdf">${icon('file-down')} PDF</button><button class="btn" data-rx="xlsx">${icon('file-spreadsheet')} Excel</button><button class="btn" data-rx="csv">${icon('file-text')} CSV</button><button class="btn" data-rx="print">${icon('printer')} Imprimir</button></div></div><div id="r_out"></div>`;
  const root = $('#rfl', host); exPeriodVis('xr', root); root.addEventListener('change', e => { if (e.target.id === 'xr_modo') exPeriodVis('xr', root); });
  if (EXR.data && EXR.data.R.id === EXR.id) $('#r_out', host).innerHTML = exRepHTML(EXR.data);
  $$('[data-rep]', host).forEach(b => b.onclick = () => { EXR.F = exReadF('xr', root); EXR.id = +b.dataset.rep; EXR.data = null; render(); });
  $('#r_ger', host).onclick = () => { const d = exRepBuild(root); if (!d) return; $('#r_out', host).innerHTML = exRepHTML(d); refreshIcons(host); audit('Relatório', 'exitens', 'rel' + d.R.id, 'Relatório de exames gerado: ' + d.R.nome); $('#r_out', host).scrollIntoView({ behavior: 'smooth' }); };
  $('#r_clr', host).onclick = () => { EXR.F = exF0(); EXR.data = null; render(); };
  $$('[data-rx]', host).forEach(b => b.onclick = () => { const d = exRepBuild(root); if (!d) return; $('#r_out', host).innerHTML = exRepHTML(d); refreshIcons(host);
    const rows = d.rows.map(r => r.sub ? r.cells : r).concat(d.totals ? [d.totals] : []);
    const cols = d.cols.map((c, i) => ({ l: c.h, k: 'c' + i, money: c.t === 'm', x: r => { const v = r[i]; return c.t === 'd' ? fmtDate(v) === '—' ? '' : fmtDate(v) : c.t === 'p' ? (v === '' ? '' : exPct(v)) : (v ?? ''); } }));
    exportData({ title: d.R.nome, cols, rows, fmt: b.dataset.rx, filtros: exFiltrosTxt(d.F), periodo: exPeriodoTxt(d.F) }); });
  refreshIcons(host);
};

/* ---------- Histórico ---------- */
const EX_ST_NOMES = { excolab: 'Colaborador', expostos: 'Posto', exfuncoes: 'Função', extipos: 'Tipo de ASO', exexames: 'Exame', exclinicas: 'Clínica', exprecos: 'Tabela de preços', exenc: 'Encaminhamento', exitens: 'Exame do encaminhamento', exnf: 'NF da clínica' };
const EXH = { ent: '' };
V.exhist = host => {
  const rows = S.log.filter(l => EX_ST_NOMES[l.store] && (!EXH.ent || l.store === EXH.ent));
  host.innerHTML = `<p class="small muted" style="margin-top:0">Registro de inclusões, alterações, emissões, impressões, cancelamentos e mudanças de status da Gestão de Exames. O histórico não pode ser editado nem apagado.</p><div class="toolbar"><select id="h_ent"><option value="">Todas as entidades</option>${Object.entries(EX_ST_NOMES).map(([k, l]) => `<option value="${k}" ${EXH.ent === k ? 'selected' : ''}>${l}</option>`).join('')}</select><span class="sp"></span>${exportMenu()}</div><div id="h_tb"></div>`;
  const cols = [{ k: 'ts', l: 'Data/hora', f: r => fmtDT(r.ts), v: r => r.ts, x: r => fmtDT(r.ts) }, { k: 'quem', l: 'Usuário' }, { k: 'ent', l: 'Entidade', f: r => EX_ST_NOMES[r.store], v: r => EX_ST_NOMES[r.store] }, { k: 'acao', l: 'Ação' }, { k: 'desc', l: 'Descrição' }];
  renderTable($('#h_tb', host), { id: 'tb_exhist', rows, cols, defSort: { k: 'ts', d: -1 } });
  $('#h_ent', host).onchange = e => { EXH.ent = e.target.value; UI.page.tb_exhist = 1; render(); };
  bindExport(host, () => ({ title: 'Histórico da Gestão de Exames', cols, rows: TABLES.tb_exhist.sorted })); refreshIcons(host);
};

/* ---------- Colaboradores e cadastros ---------- */
V.excolab = host => { exSeed(); host.innerHTML = '<p class="small muted" style="margin-top:0">O histórico de função, posto e contrato é mantido a cada alteração. CPF duplicado é bloqueado. A empresa (Gradual ou Corin) vem do contrato.</p><div id="cw"></div>'; crudView('excolab', $('#cw', host)); };
const EXC_TABS = [['expostos', 'Postos de trabalho', 'map-pin', 'Um contrato possui vários postos. Supervisor e centro de custo do posto aparecem no encaminhamento.'], ['exfuncoes', 'Funções', 'briefcase', 'Configure a periodicidade e os exames conforme o PCMSO validado: o sistema não define exigências médicas automaticamente.'], ['extipos', 'Tipos de ASO', 'file-badge', ''], ['exexames', 'Exames ocupacionais', 'flask-conical', 'O valor por clínica é definido na tabela de preços de cada clínica.'], ['exclinicas', 'Clínicas', 'hospital', 'Use o botão de tabela de preços em cada clínica.'], ['excfg', 'Configurações', 'settings', '']];
V.excad = host => {
  exSeed(); const tab = EXC_TABS.some(t => t[0] === UI.qs.tab) ? UI.qs.tab : 'exfuncoes';
  host.innerHTML = `<div class="tabs">${EXC_TABS.map(([k, l, ic]) => `<button class="${tab === k ? 'on' : ''}" data-go="excad?tab=${k}">${icon(ic)} ${l}</button>`).join('')}</div>${(EXC_TABS.find(t => t[0] === tab) || [])[3] ? `<p class="small muted">${EXC_TABS.find(t => t[0] === tab)[3]}</p>` : ''}<div id="cdw"></div>`;
  const w = $('#cdw', host);
  if (tab !== 'excfg') return crudView(tab, w);
  const c = exCfg();
  w.innerHTML = `<div class="card" style="max-width:720px"><h3>${icon('settings')} Configurações da Gestão de Exames</h3><div class="fg"><div class="f w6"><label>Validade padrão do encaminhamento</label><select id="xc_val">${[15, 30, 60].map(n => `<option value="${n}" ${+c.validadePadrao === n ? 'selected' : ''}>${n} dias</option>`).join('')}</select></div><div class="f w6"><label>Responsável RH (solicitante) padrão</label><input id="xc_sol" value="${esc(c.solicitante || '')}" placeholder="Em branco = usuário logado"></div><div class="f w6"><label>Gerente administrativo padrão</label><input id="xc_ger" value="${esc(c.gerente || '')}"></div><div class="f w6"><label>E-mail do gerente (envio para assinatura)</label><input id="xc_gmail" value="${esc(c.gerenteEmail || '')}" placeholder="gerente@empresa.com.br"></div></div><p class="small muted">O nome da empresa no encaminhamento vem do contrato (Gradual ou Corin). Usuários, permissões e backup são os do site: Configurações › Usuários e acesso e Backup e Segurança.</p><p class="small muted"><b>LGPD:</b> o sistema não armazena diagnósticos, laudos ou resultados clínicos — apenas o controle administrativo dos exames e do ASO. O CPF é mascarado nos relatórios.</p><button class="btn p" id="xc_ok">${icon('save')} Salvar</button></div>`;
  $('#xc_ok', w).onclick = async () => { const C = cfg(); C.exames = { validadePadrao: +$('#xc_val', w).value, solicitante: $('#xc_sol', w).value.trim(), gerente: $('#xc_ger', w).value.trim(), gerenteEmail: $('#xc_gmail', w).value.trim() }; await save('config', C, { desc: 'Configurações da Gestão de Exames atualizadas' }); toast('Configurações salvas.', 'ok'); };
  refreshIcons(host);
};
/* cadastros base do formulário original (não são dados fictícios) */
async function exSeed() {
  for (const t of S.extipos) if (t.icone && !EX_TIPO_ICONS.some(x => x[0] === t.icone)) { t.icone = EX_TIPO_PADRAO[IMP.normI(t.nome)] || ''; await save('extipos', t, { silent: true }); }
  const C = cfg(); if (C.exSeed || S.extipos.length || S.exexames.length || S.exfuncoes.length) { if (!C.exSeed) { C.exSeed = true; await save('config', C, { silent: true }); } return; }
  const fun = ['Porteiro(a)', 'Auxiliar de Serviços Gerais', 'Auxiliar Administrativo', 'Auxiliar de Manutenção', 'Auxiliar de Artífice', 'Artífice', 'Jardineiro', 'Encarregado(a)', 'Supervisor(a)', 'Gerente', 'Vigilante'];
  const tip = [['Admissional', '🆕'], ['Periódico', '🔄'], ['Demissional', '📤'], ['Retorno ao Trabalho', '↩️'], ['Mudança de Função', '🔀'], ['Monitoração Pontual', '🩺']];
  const exa = [['Clínico Geral', 'Clínico'], ['Audiometria', 'Audiológico'], ['Acuidade Visual', 'Visual'], ['Hemograma Completo', 'Laboratorial'], ['Eletrocardiograma', 'Cardiológico'], ['Glicemia de Jejum', 'Laboratorial'], ['Urina Tipo I', 'Laboratorial'], ['Espirometria', 'Respiratório'], ['Raio-X de Tórax', 'Imagem'], ['Avaliação Psicológica', 'Psicológico'], ['Teste de Glicose', 'Laboratorial'], ['Avaliação Postural', 'Funcional']];
  const cl = { id: uid(), codigo: 'CLN-0001', razao: 'SEGCLIN – Medicina do Trabalho', fantasia: 'SEGCLIN', status: 'Ativo', obs: 'Clínica pré-cadastrada (formulário original). Complete os dados e a tabela de preços.' };
  await saveMany('exclinicas', [cl]);
  await saveMany('exfuncoes', fun.map((n, i) => ({ id: uid(), codigo: 'FUN-' + String(i + 1).padStart(4, '0'), nome: n, cbo: '', periodicidade: null, exames: [], status: 'Ativo' })));
  await saveMany('extipos', tip.map(([n, ic], i) => ({ id: uid(), codigo: 'ASO-' + String(i + 1).padStart(4, '0'), nome: n, icone: EX_TIPO_PADRAO[IMP.normI(n)] || '', status: 'Ativo' })));
  await saveMany('exexames', exa.map(([n, c], i) => ({ id: uid(), codigo: 'EXM-' + String(i + 1).padStart(4, '0'), nome: n, categoria: c, valor: null, clinicaId: cl.id, status: 'Ativo' })), 'Cadastros base da Gestão de Exames criados (funções, tipos de ASO, exames e clínica SEGCLIN)');
  C.exSeed = true; await save('config', C, { silent: true });
}
