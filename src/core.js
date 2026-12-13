/* ===================== NÚCLEO: utilitários, banco local, estado ===================== */
'use strict';
const APP = { nome: 'GESTÃO FINANCEIRA 360°', sub: 'GRADUAL & CORIN', versao: '1.3.0', schema: 4 };
const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const MES3 = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const num = v => { const n = typeof v === 'number' ? v : parseFloat(v); return isFinite(n) ? n : 0; };
const has = v => v !== null && v !== undefined && v !== '';
const round2 = v => Math.round((num(v) + Number.EPSILON) * 100) / 100;
const sum = (arr, f) => arr.reduce((a, x) => a + num(typeof f === 'function' ? f(x) : x[f]), 0);
const fmtBRL = v => (v === null || v === undefined || v === '' || isNaN(v)) ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtNum = (v, d = 0) => (v === null || v === undefined || isNaN(v)) ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtPct = v => (v === null || v === undefined || isNaN(v)) ? 'N/A' : fmtNum(v, 1) + '%';
const pad = n => String(n).padStart(2, '0');
const isoLocal = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => isoLocal(new Date());
const fmtDate = d => { if (!d) return '—'; const s = String(d).slice(0, 10).split('-'); return s.length === 3 ? `${s[2]}/${s[1]}/${s[0]}` : d; };
const fmtDT = ts => { if (!ts) return '—'; const d = new Date(ts); return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
const parseDate = s => { if (!s) return null; const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const daysBetween = (a, b) => Math.round((parseDate(b) - parseDate(a)) / 86400000);
const addDays = (iso, n) => { const d = parseDate(iso); d.setDate(d.getDate() + n); return isoLocal(d); };
const curComp = () => today().slice(0, 7);
const compAdd = (c, n) => { if (!/^\d{4}-\d{2}$/.test(c || '')) return c; let [y, m] = c.split('-').map(Number); m += n; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; } return y + '-' + pad(m); };
const fmtComp = c => { if (!c) return '—'; if (c === 'SEM') return 'Não informada'; if (!/^\d{4}-\d{2}$/.test(c)) return c; return MES3[+c.slice(5) - 1] + '/' + c.slice(0, 4); };
const fmtCompL = c => { if (c === 'SEM') return 'Competência não informada'; if (!/^\d{4}-\d{2}$/.test(c || '')) return c || '—'; return MESES[+c.slice(5) - 1] + ' de ' + c.slice(0, 4); };
const compOf = d => d ? String(d).slice(0, 7) : '';
const parseMoney = s => { if (typeof s === 'number') return s; if (!has(s)) return null; s = String(s).replace(/[R$\s]/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); const n = parseFloat(s); return isFinite(n) ? n : null; };
const maskMoneyStr = v => has(v) ? Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '';
const maskCNPJ = s => { const d = String(s || '').replace(/\D/g, '').slice(0, 14); return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2'); };
const maskCPF = v => { v = String(v || '').replace(/\D/g, '').slice(0, 11); if (v.length > 9) return v.slice(0, 3) + '.' + v.slice(3, 6) + '.' + v.slice(6, 9) + '-' + v.slice(9); if (v.length > 6) return v.slice(0, 3) + '.' + v.slice(3, 6) + '.' + v.slice(6); if (v.length > 3) return v.slice(0, 3) + '.' + v.slice(3); return v; };
const validCPF = c => { c = String(c || '').replace(/\D/g, ''); if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false; for (let t = 9; t < 11; t++) { let s = 0; for (let i = 0; i < t; i++) s += +c[i] * (t + 1 - i); if (+c[t] !== ((s * 10) % 11) % 10) return false; } return true; };
const hideCPF = v => { v = String(v || '').replace(/\D/g, ''); return v.length === 11 ? '***.' + v.slice(3, 6) + '.' + v.slice(6, 9) + '-**' : (v ? '***' : ''); };
const validCNPJ = c => { c = String(c || '').replace(/\D/g, ''); if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false; const calc = n => { let s = 0, p = n - 7; for (let i = 0; i < n; i++) { s += c[i] * p--; if (p < 2) p = 9; } const r = s % 11; return r < 2 ? 0 : 11 - r; }; return calc(12) == c[12] && calc(13) == c[13]; };
const maskPhone = s => { const d = String(s || '').replace(/\D/g, '').slice(0, 11); if (d.length <= 10) return d.replace(/^(\d{2})(\d)/, '($1) $2').replace(/(\d{4})(\d)/, '$1-$2'); return d.replace(/^(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2'); };
const icon = n => `<i data-lucide="${n}"></i>`;
const debounce = (f, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
const download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); };
const libOk = n => typeof window[n] !== 'undefined';

/* ---------- Status padronizados ---------- */
const STATUS8 = ['Não iniciado', 'Pendente', 'Em andamento', 'Em conferência', 'Concluído', 'Enviado', 'Atrasado', 'Não aplicável'];
const stClass = s => ({ 'Concluído': 'ok', 'Enviado': 'g', 'Pago': 'ok', 'Recebido': 'ok', 'Regularizado': 'ok', 'Válida': 'ok', 'Emitida': 'info', 'Ativo': 'ok', 'Paga': 'ok',
  'Pendente': 'warn', 'Em andamento': 'info', 'Em conferência': 'nv', 'Atrasado': 'err', 'Vencido': 'err', 'Vencida': 'err', 'Em atraso': 'err', 'Cancelada': 'err', 'Cancelado': 'err',
  'Parcial': 'warn', 'A vencer': 'info', 'Aberto': 'info', 'Em aberto': 'info', 'Renegociado': 'nv', 'Substituída': 'nv', 'Próxima do vencimento': 'warn', 'Arquivado': '', 'Encerrado': '',
  'Suspenso': 'warn', 'Em implantação': 'info', 'Aberta': 'ok', 'Encerrada': '', 'Alta': 'err', 'Média': 'warn', 'Baixa': 'info', 'Crítica': 'err', 'OK': 'ok', 'Faturar diferença': 'warn', 'Não faturado': 'err', 'Faturado a maior': 'nv', 'Aprovada': 'ok', 'Enviada ao cliente': 'info', 'Em elaboração': '', 'Contestada': 'err', 'Não aplicável': '', 'Não iniciado': '', 'Gerência': 'g', 'Administrativo': 'nv' }[s] || '');
const tag = s => s ? `<span class="tag ${stClass(s)}">${esc(s)}</span>` : '<span class="muted">—</span>';

/* ---------- Checklist padrão (8 categorias) ---------- */
const CATS = { 1: 'Folha e Salários', 2: 'Benefícios', 3: 'FGTS', 4: 'Folhas de Ponto', 5: 'Certidões', 6: 'DCTFWeb / INSS', 7: 'Notas Fiscais e Boletos', 8: 'Rescisões Trabalhistas' };
const CK_PADRAO = [
  ['1.1', 'Folha de pagamento'], ['1.2', 'Contracheques ou holerites'], ['1.3', 'Comprovantes de pagamento'],
  ['2.1', 'Pedido de cesta básica'], ['2.2', 'Boleto da cesta básica'], ['2.3', 'Comprovante de pagamento da cesta básica'], ['2.4', 'Pedido Ticket'], ['2.5', 'Boleto Ticket'], ['2.6', 'Comprovante de pagamento Ticket'], ['2.7', 'Pedido VEM'], ['2.8', 'Boleto VEM'], ['2.9', 'Comprovante de pagamento VEM'],
  ['3.1', 'Relatório FGTS'], ['3.2', 'Guia de FGTS'], ['3.3', 'Comprovante de pagamento do FGTS'],
  ['4.1', 'Folhas de ponto'],
  ['5.1', 'Certidão de FGTS atualizada'], ['5.2', 'Certidão Federal atualizada'], ['5.3', 'Certidão Trabalhista — CNDT'], ['5.4', 'Certidão Municipal'],
  ['6.1', 'Declaração completa'], ['6.2', 'Recibo'], ['6.3', 'Resumo de créditos'], ['6.4', 'Resumo de débitos'],
  ['7.1', 'Nota fiscal de prestação de serviços'], ['7.2', 'Boleto, quando necessário'],
  ['8.1', 'Guia TRCT'], ['8.2', 'Comprovante de pagamento'], ['8.3', 'Aviso prévio assinado'], ['8.4', 'Carta de pedido de demissão'], ['8.5', 'Guia de FGTS rescisório'], ['8.6', 'Relatório FGTS rescisório'], ['8.7', 'Comprovante de pagamento do FGTS rescisório']
];
const novoTemplate = () => CK_PADRAO.map(([code, desc]) => ({ code, cat: +code.split('.')[0], desc, obrig: code === '7.2' ? 'quando_necessario' : 'obrigatorio', refComp: 'atual', unificado: false, impresso: false, obsModelo: '' }));
const OBRIG = { obrigatorio: 'Obrigatório', quando_necessario: 'Somente quando necessário', dispensado: 'Dispensado' };

/* ---------- Banco local (IndexedDB) ---------- */
const STORES = ['empresas', 'contratos', 'competencias', 'prestacoes', 'controle', 'receber', 'pagar', 'notas', 'beneficios', 'folha', 'fgts', 'dctf', 'certidoes', 'rescisoes', 'contas', 'transferencias', 'medicoes', 'planos', 'documentos', 'log', 'config', 'importacoes', 'produtos', 'estmov', 'epis', 'excolab', 'expostos', 'exfuncoes', 'extipos', 'exexames', 'exclinicas', 'exprecos', 'exenc', 'exitens', 'exnf'];
const DB = {
  db: null, nome: 'gestao_financeira_360',
  open() {
    return new Promise((res, rej) => {
      if (!('indexedDB' in window)) return rej(new Error('IndexedDB indisponível neste navegador.'));
      const rq = indexedDB.open(this.nome, APP.schema);
      rq.onupgradeneeded = e => { const db = e.target.result; STORES.concat(['files']).forEach(s => { if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' }); }); };
      rq.onsuccess = e => { this.db = e.target.result; res(this.db); };
      rq.onerror = e => rej(e.target.error);
    });
  },
  mem: null,
  useMemory() { this.mem = {}; STORES.concat(['files']).forEach(s => this.mem[s] = new Map()); },
  tx(store, mode, fn) {
    return new Promise((res, rej) => {
      const t = this.db.transaction(store, mode); const st = t.objectStore(store); let out;
      const r = fn(st); if (r) r.onsuccess = () => { out = r.result; };
      t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('Transação abortada'));
    });
  },
  all(s) { if (this.mem) return Promise.resolve([...this.mem[s].values()]); return this.tx(s, 'readonly', st => st.getAll()); },
  get(s, id) { if (this.mem) return Promise.resolve(this.mem[s].get(id)); return this.tx(s, 'readonly', st => st.get(id)); },
  put(s, o) { if (this.mem) { this.mem[s].set(o.id, o); return Promise.resolve(); } return this.tx(s, 'readwrite', st => st.put(o)); },
  del(s, id) { if (this.mem) { this.mem[s].delete(id); return Promise.resolve(); } return this.tx(s, 'readwrite', st => st.delete(id)); },
  clear(s) { if (this.mem) { this.mem[s].clear(); return Promise.resolve(); } return this.tx(s, 'readwrite', st => st.clear()); },
  bulk(s, arr) { if (this.mem) { arr.forEach(o => this.mem[s].set(o.id, o)); return Promise.resolve(); } return new Promise((res, rej) => { const t = this.db.transaction(s, 'readwrite'); const st = t.objectStore(s); arr.forEach(o => st.put(o)); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
};
/* Estado em memória espelhando o IndexedDB */
const S = {};
const CFG_DEF = () => ({
  id: 'main', alertasCert: [30, 15, 7, 3], alertaPrest: 3, alertaConta: 5, alertaContrato: 60, alertaBenef: 3,
  metas: { faturamento: 100, recebimento: 95, inadimplencia: 5, margem: 15, pontualidade: 95, prestConcl: 100, prestPrazo: 95, conformidade: 95, beneficios: 100, fiscais: 100 },
  beneficios: { VA: { valor: null, dias: null }, 'Cesta básica': { valor: null, dias: null }, VT: { valor: null, dias: null }, Ticket: { valor: null, dias: null }, VEM: { valor: null, dias: null } },
  responsaveis: [], lidas: {}, demo: false, mesEntregaPadrao: 1, prazoDiaPadrao: 10, criadoEm: Date.now()
});
const cfg = () => S.config.find(c => c.id === 'main');
async function loadAll() {
  for (const s of STORES) S[s] = await DB.all(s);
  if (!cfg()) { const c = CFG_DEF(); S.config.push(c); await DB.put('config', c); }
  const c = cfg(), d = CFG_DEF();
  for (const k in d) if (c[k] === undefined) c[k] = d[k];
  if (!S.empresas.length) {
    const seeds = [
      { nomeFantasia: 'Gradual', razaoSocial: 'Gradual Terceirização', grupo: 'Gradual', cor: '#0F5A61', status: 'Ativo', segmento: 'Terceirização' },
      { nomeFantasia: 'Corin Vigilância', razaoSocial: 'Corin Vigilância Patrimonial', grupo: 'Corin', cor: '#0A2D5E', status: 'Ativo', segmento: 'Vigilância patrimonial' },
      { nomeFantasia: 'Corin Apoio', razaoSocial: 'Corin Apoio e Serviços', grupo: 'Corin', cor: '#1D4C86', status: 'Pendente de confirmação cadastral', segmento: 'Apoio e serviços', obs: 'Cadastro sujeito a confirmação.' }
    ];
    for (const e of seeds) await save('empresas', Object.assign({ id: uid(), cnpj: '', endereco: '', responsavel: '', telefone: '', email: '', logo: '' }, e), { silent: true });
  }
  const COR_NOVA = { '#0e7c4a': '#0F5A61', '#13284b': '#0A2D5E', '#1d3a6b': '#1D4C86' };
  for (const e of S.empresas) if (COR_NOVA[String(e.cor || '').toLowerCase()]) { e.cor = COR_NOVA[e.cor.toLowerCase()]; await DB.put('empresas', e); }
  for (const e of S.empresas) if (!e.grupo) { e.grupo = /corin/i.test((e.razaoSocial || '') + ' ' + (e.nomeFantasia || '')) ? 'Corin' : 'Gradual'; await DB.put('empresas', e); }
}
/* gravação com autosave, auditoria e atualização do estado */
async function save(store, obj, opt = {}) {
  const isNew = !obj.id || !S[store].some(x => x.id === obj.id);
  if (!obj.id) obj.id = uid();
  const now = Date.now();
  if (isNew) obj.criadoEm = obj.criadoEm || now;
  obj.atualizadoEm = now;
  await DB.put(store, obj);
  const i = S[store].findIndex(x => x.id === obj.id);
  if (i >= 0) S[store][i] = obj; else S[store].push(obj);
  if (store !== 'log' && !opt.silent && !opt.nolog) await audit(isNew ? 'Inclusão' : 'Alteração', store, obj.id, opt.desc || descRec(store, obj));
  if (!opt.silent) markSaved();
  return obj;
}
async function saveMany(store, arr, desc) {
  const now = Date.now();
  arr.forEach(o => { if (!o.id) o.id = uid(); o.criadoEm = o.criadoEm || now; o.atualizadoEm = now; });
  await DB.bulk(store, arr);
  const map = new Map(S[store].map(x => [x.id, x]));
  arr.forEach(o => map.set(o.id, o)); S[store] = [...map.values()];
  if (desc) await audit('Lote', store, '', desc);
  markSaved();
}
async function removeRec(store, id, desc) {
  const o = S[store].find(x => x.id === id);
  await DB.del(store, id);
  S[store] = S[store].filter(x => x.id !== id);
  await audit('Exclusão', store, id, desc || (o ? descRec(store, o) : id));
  markSaved();
}
async function audit(acao, store, recId, desc) {
  const l = { id: uid(), ts: Date.now(), acao, store, recId, desc: String(desc || '').slice(0, 300), quem: typeof quemTxt === 'function' ? quemTxt() : '' };
  S.log.push(l); await DB.put('log', l);
  if (S.log.length > 6000) { const old = S.log.sort((a, b) => a.ts - b.ts).splice(0, S.log.length - 5000); for (const o of old) await DB.del('log', o.id); }
}
function descRec(store, o) {
  const c = o.contratoId ? ctNome(o.contratoId) : '';
  return [o.nome || o.razaoSocial || o.descricao || o.problema || o.tipo || o.categoria || '', c, o.comp ? fmtComp(o.comp) : ''].filter(Boolean).join(' · ');
}
let savedT;
function markSaved() { const el = $('#saveState'); if (!el) return; el.innerHTML = icon('save') + ' Salvo ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); refreshIcons(el); clearTimeout(savedT); }
/* arquivos (Blob) */
async function putFile(blob, nome) { const id = uid(); await DB.put('files', { id, blob, nome, tipo: blob.type, tam: blob.size, ts: Date.now() }); return id; }
async function getFile(id) { return DB.get('files', id); }

/* ---------- Acesso a cadastros ---------- */
const emp = id => S.empresas.find(e => e.id === id);
const empNome = id => { const e = emp(id); return e ? (e.nomeFantasia || e.razaoSocial) : ''; };
const ct = id => S.contratos.find(c => c.id === id);
const ctNome = id => { const c = ct(id); return c ? c.nome : ''; };
const recEmp = r => r.empresaId || (r.contratoId ? (ct(r.contratoId) || {}).empresaId : '') || '';
const contratosAtivos = () => S.contratos.filter(c => !c.arquivado && (c.status || 'Ativo') !== 'Encerrado');
const empColor = id => (emp(id) || {}).cor || '#8A9299';

/* ---------- Preferências de interface (LocalStorage) ---------- */
const PREF = {
  get(k, d) { try { const v = localStorage.getItem('gf360.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('gf360.' + k, JSON.stringify(v)); } catch (e) { } }
};
const UI = { empresa: PREF.get('empresa', ''), comp: PREF.get('comp', curComp()), route: 'dashboard', allowed: null, page: {}, sort: {}, q: {}, f: {}, charts: [] };
/* filtros globais */
const empOk = eid => UI.empresa ? eid === UI.empresa : (!UI.allowed || UI.allowed.includes(eid));
const matchEmp = r => empOk(recEmp(r));
const empDef = () => UI.empresa || (UI.allowed && UI.allowed.length === 1 ? UI.allowed[0] : '');
const visEmpresas = () => S.empresas.filter(e => !UI.allowed || UI.allowed.includes(e.id));
const matchComp = r => !UI.comp || UI.comp === '*' || r.comp === UI.comp;
function refreshIcons(root) { if (window.lucide) try { lucide.createIcons({ attrs: { class: 'lucide' }, nameAttr: 'data-lucide' }); } catch (e) { } }
