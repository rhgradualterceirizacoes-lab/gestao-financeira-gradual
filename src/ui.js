/* ===================== COMPONENTES DE INTERFACE ===================== */
function toast(msg, type = '', ms = 3200) {
  const t = document.createElement('div'); t.className = 'toast ' + type;
  t.innerHTML = icon(type === 'ok' ? 'check-circle' : type === 'err' ? 'alert-octagon' : type === 'warn' ? 'alert-triangle' : 'info') + '<div>' + msg + '</div>';
  $('#toasts').appendChild(t); refreshIcons(t); setTimeout(() => t.remove(), ms);
}
function modal({ title, body, foot, size = '', onClose, icon: ic }) {
  const ov = document.createElement('div'); ov.className = 'ov';
  ov.innerHTML = `<div class="md ${size}" role="dialog" aria-modal="true"><div class="mh">${ic ? icon(ic) : ''}<b>${title}</b><button class="btn ic x" data-x title="Fechar">${icon('x')}</button></div><div class="mb">${body || ''}</div>${foot !== null ? `<div class="mf">${foot || '<button class="btn" data-x>Fechar</button>'}</div>` : ''}</div>`;
  const close = () => { ov.remove(); onClose && onClose(); document.removeEventListener('keydown', kd); };
  const kd = e => { if (e.key === 'Escape' && document.querySelectorAll('.ov').length && document.querySelectorAll('.ov')[document.querySelectorAll('.ov').length - 1] === ov) close(); };
  document.addEventListener('keydown', kd);
  ov.addEventListener('click', e => { if (e.target.closest('[data-x]')) close(); });
  document.body.appendChild(ov); refreshIcons(ov);
  return { el: ov, close, body: $('.mb', ov) };
}
function confirmDlg(msg, { ok = 'Confirmar', danger = false, title = 'Confirmação' } = {}) {
  return new Promise(res => {
    const m = modal({ title, size: 'sm', body: `<p style="margin:0">${msg}</p>`, foot: `<button class="btn" data-x>Cancelar</button><button class="btn ${danger ? 'd' : 'p'}" id="cfok">${ok}</button>`, onClose: () => res(false) });
    $('#cfok', m.el).onclick = () => { m.el.remove(); res(true); };
  });
}
function promptDlg(msg, { title = 'Informe', req = true, def = '', multiline = true } = {}) {
  return new Promise(res => {
    const m = modal({ title, size: 'sm', body: `<p style="margin-top:0">${msg}</p>${multiline ? `<textarea id="pdv" style="width:100%">${esc(def)}</textarea>` : `<input id="pdv" style="width:100%" value="${esc(def)}">`}`, foot: `<button class="btn" data-x>Cancelar</button><button class="btn p" id="pdok">OK</button>`, onClose: () => res(null) });
    $('#pdv', m.el).focus();
    $('#pdok', m.el).onclick = () => { const v = $('#pdv', m.el).value.trim(); if (req && !v) { toast('Preenchimento obrigatório.', 'warn'); return; } m.el.remove(); res(v); };
  });
}
/* ---------- Formulários ---------- */
const optList = (opts, cur) => (typeof opts === 'function' ? opts() : opts).map(o => { const v = typeof o === 'object' ? o.v : o, l = typeof o === 'object' ? o.l : o; return `<option value="${esc(v)}" ${String(cur ?? '') === String(v) ? 'selected' : ''}>${esc(l)}</option>`; }).join('');
const empOpts = (blank = '— Não atribuída —') => (UI.allowed ? [] : [{ v: '', l: blank }]).concat(visEmpresas().map(e => ({ v: e.id, l: e.nomeFantasia || e.razaoSocial })));
const ctOpts = (blank = '— Selecione —', all = false) => [{ v: '', l: blank }].concat(S.contratos.filter(c => all || !c.arquivado).filter(c => (all && !UI.allowed) || empOk(c.empresaId)).sort((a, b) => a.nome.localeCompare(b.nome)).map(c => ({ v: c.id, l: c.nome + (c.codigo ? ' (' + c.codigo + ')' : '') })));
function fieldHTML(f, v) {
  if (f.t === 'sec') return `<div class="sec">${esc(f.l)}</div>`;
  const id = 'f_' + f.k, rq = f.req ? ' <span class="rq">*</span>' : '';
  let inp;
  const val = v ?? (typeof f.def === 'function' ? f.def() : f.def) ?? '';
  const ro = f.ro ? 'readonly' : '';
  switch (f.t) {
    case 'textarea': inp = `<textarea id="${id}" name="${f.k}" ${ro}>${esc(val)}</textarea>`; break;
    case 'select': inp = `<select id="${id}" name="${f.k}" ${f.ro ? 'disabled' : ''}>${f.blank !== false && !f.req ? '<option value="">—</option>' : (f.req ? '<option value="">Selecione…</option>' : '')}${optList(f.opts, val)}</select>`; break;
    case 'empresa': inp = `<select id="${id}" name="${f.k}">${optList(empOpts(f.blank), val)}</select>`; break;
    case 'contrato': inp = `<select id="${id}" name="${f.k}">${optList(ctOpts(f.blank, true), val)}</select>`; break;
    case 'money': inp = `<input id="${id}" name="${f.k}" data-money inputmode="decimal" placeholder="0,00" value="${esc(maskMoneyStr(val))}" ${ro}>`; break;
    case 'number': case 'pct': inp = `<input id="${id}" name="${f.k}" type="number" step="${f.step || 'any'}" ${f.min !== undefined ? 'min="' + f.min + '"' : ''} value="${esc(val)}" ${ro}>`; break;
    case 'date': inp = `<input id="${id}" name="${f.k}" type="date" value="${esc(val)}" ${ro}>`; break;
    case 'month': inp = `<input id="${id}" name="${f.k}" type="month" value="${esc(val === 'SEM' ? '' : val)}" ${ro}>`; break;
    case 'checkbox': inp = `<label class="row" style="min-height:34px"><input id="${id}" name="${f.k}" type="checkbox" ${val ? 'checked' : ''}> ${esc(f.cl || '')}</label>`; break;
    case 'cpf': inp = `<input id="${id}" name="${f.k}" data-cpf placeholder="000.000.000-00" value="${esc(val)}" ${ro}>`; break;
    case 'multi': { const cur = Array.isArray(val) ? val : []; const ops = (typeof f.opts === 'function' ? f.opts() : f.opts || []).map(o => typeof o === 'object' ? o : { v: o, l: o }); inp = `<div id="${id}" name="${f.k}" data-multi class="multi-box">${ops.map(o => `<label class="row small"><input type="checkbox" value="${esc(o.v)}" ${cur.includes(o.v) ? 'checked' : ''}> ${esc(o.l)}</label>`).join('') || '<span class="small muted">Nenhuma opção cadastrada.</span>'}</div>`; break; }
    case 'cnpj': inp = `<input id="${id}" name="${f.k}" data-cnpj placeholder="00.000.000/0000-00" value="${esc(val)}" ${ro}>`; break;
    case 'tel': inp = `<input id="${id}" name="${f.k}" data-tel value="${esc(val)}" ${ro}>`; break;
    case 'resp': inp = `<input id="${id}" name="${f.k}" list="dl_resp" value="${esc(val)}" ${ro}>`; break;
    case 'forn': inp = `<input id="${id}" name="${f.k}" list="dl_forn" value="${esc(val)}" ${ro}>`; break;
    default: inp = `<input id="${id}" name="${f.k}" type="${f.t === 'email' ? 'text' : (f.t || 'text')}" value="${esc(val)}" ${ro} ${f.ph ? 'placeholder="' + esc(f.ph) + '"' : ''}>`;
  }
  return `<div class="f ${f.w || ''}" data-fk="${f.k}"><label for="${id}">${esc(f.l)}${rq}</label>${inp}${f.hint ? `<span class="hint">${esc(f.hint)}</span>` : ''}</div>`;
}
function bindMasks(root) {
  $$('[data-money]', root).forEach(i => { i.addEventListener('blur', () => { const v = parseMoney(i.value); i.value = v === null ? '' : maskMoneyStr(v); }); i.addEventListener('input', () => { i.value = i.value.replace(/[^\d.,-]/g, ''); }); });
  $$('[data-cnpj]', root).forEach(i => i.addEventListener('input', () => { i.value = maskCNPJ(i.value); }));
  $$('[data-cpf]', root).forEach(i => i.addEventListener('input', () => { i.value = maskCPF(i.value); }));
  $$('[data-tel]', root).forEach(i => i.addEventListener('input', () => { if (/^[\d()\s-]*$/.test(i.value)) i.value = maskPhone(i.value); }));
}
function readForm(root, fields) {
  const o = {}, errs = [];
  fields.filter(f => f.t !== 'sec').forEach(f => {
    const el = $('[name="' + f.k + '"]', root); if (!el) return;
    let v;
    if (f.t === 'checkbox') v = el.checked;
    else if (f.t === 'multi') v = $$('input:checked', el).map(x => x.value);
    else if (f.t === 'money') v = parseMoney(el.value);
    else if (f.t === 'number' || f.t === 'pct') v = el.value === '' ? null : Number(el.value);
    else v = el.value.trim();
    o[f.k] = v;
    const box = el.closest('.f'); box && box.classList.remove('inv');
    let err = '';
    if (f.req && (v === null || v === '' || v === undefined || (Array.isArray(v) && !v.length))) err = `"${f.l}" é obrigatório.`;
    else if (f.t === 'email' && v && !String(v).split(/[;,]/).map(s => s.trim()).filter(Boolean).every(e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))) err = `"${f.l}": e-mail inválido.`;
    else if (f.t === 'cpf' && v && !validCPF(v)) err = `"${f.l}": CPF inválido (dígitos verificadores).`;
    else if (f.t === 'cnpj' && v && !validCNPJ(v)) err = `"${f.l}": CNPJ inválido (dígitos verificadores).`;
    else if ((f.t === 'money' || f.t === 'number') && v !== null && f.min !== undefined && v < f.min) err = `"${f.l}" deve ser ≥ ${f.min}.`;
    else if (f.t === 'url' && v && !/^https?:\/\//i.test(v)) err = `"${f.l}": informe uma URL iniciando com http:// ou https://`;
    else if (f.valid) err = f.valid(v, o) || '';
    if (err) { errs.push(err); box && box.classList.add('inv'); }
  });
  return { o, errs };
}
function openForm({ title, fields, rec = {}, onSave, size = '', extraBody = '', extraFoot = '', after, ic = 'file-pen' }) {
  const body = `<form class="fg" autocomplete="off" onsubmit="return false">${fields.map(f => fieldHTML(f, rec[f.k])).join('')}</form>${extraBody}<datalist id="dl_resp">${(cfg().responsaveis || []).map(r => `<option value="${esc(r)}">`).join('')}</datalist><datalist id="dl_forn">${[...new Set((cfg().fornecedores || []).map(f => f.nome).concat(S.pagar.map(p => p.fornecedor)).filter(Boolean))].sort().slice(0, 800).map(r => `<option value="${esc(r)}">`).join('')}</datalist>`;
  const m = modal({ title, body, size, ic, foot: `${extraFoot}<button class="btn" data-x>Cancelar</button><button class="btn p" data-save>${icon('save')} Salvar</button>` });
  bindMasks(m.el);
  after && after(m);
  $('[data-save]', m.el).onclick = async () => {
    const { o, errs } = readForm(m.el, fields);
    if (errs.length) { toast(errs.slice(0, 4).join('<br>'), 'err', 5000); return; }
    try { const r = await onSave(o, m); if (r !== false) m.close(); } catch (e) { console.error(e); toast('Erro ao salvar: ' + esc(e.message), 'err', 6000); }
  };
  return m;
}
/* ---------- Tabela genérica ---------- */
const TABLES = {};
function renderTable(host, cfgT) {
  TABLES[cfgT.id] = Object.assign(TABLES[cfgT.id] || {}, cfgT, { host });
  const T = TABLES[cfgT.id];
  const sort = UI.sort[T.id] || T.defSort || null;
  let rows = T.rows.slice();
  if (sort) { const col = T.cols.find(c => c.k === sort.k); if (col) { const g = col.v || (r => r[col.k]); rows.sort((a, b) => { const x = g(a), y = g(b); const r = (x === y ? 0 : (x === null || x === undefined || x === '') ? 1 : (y === null || y === undefined || y === '') ? -1 : (typeof x === 'number' && typeof y === 'number') ? x - y : String(x).localeCompare(String(y), 'pt-BR', { numeric: true })); return sort.d === 'desc' ? -r : r; }); } }
  T.sorted = rows;
  const ps = T.pageSize || 25, pages = Math.max(1, Math.ceil(rows.length / ps));
  let pg = Math.min(UI.page[T.id] || 1, pages); UI.page[T.id] = pg;
  const vis = T.paginate === false ? rows : rows.slice((pg - 1) * ps, pg * ps);
  T.sel = T.sel || new Set();
  const head = `<tr>${T.select ? `<th style="width:28px"><input type="checkbox" data-selall></th>` : ''}${T.cols.map(c => `<th class="${c.sort === false ? '' : 's'} ${c.num ? 'num' : ''}" data-sk="${c.k}">${esc(c.l)}${sort && sort.k === c.k ? (sort.d === 'desc' ? ' ▾' : ' ▴') : ''}</th>`).join('')}${T.actions ? '<th class="num">Ações</th>' : ''}</tr>`;
  const body = vis.map(r => `<tr data-id="${esc(r.id)}" ${T.rowAttr ? T.rowAttr(r) : ''}>${T.select ? `<td><input type="checkbox" data-sel="${esc(r.id)}" ${T.sel.has(r.id) ? 'checked' : ''}></td>` : ''}${T.cols.map(c => `<td class="${c.num ? 'num' : ''} ${c.cls || ''}">${c.f ? c.f(r) : esc(r[c.k] ?? '')}</td>`).join('')}${T.actions ? `<td class="act">${T.actions(r)}</td>` : ''}</tr>`).join('');
  const foot = T.foot ? `<tfoot><tr>${T.select ? '<td></td>' : ''}${T.cols.map(c => `<td class="${c.num ? 'num' : ''}">${T.foot[c.k] ? T.foot[c.k](rows) : ''}</td>`).join('')}${T.actions ? '<td></td>' : ''}</tr></tfoot>` : '';
  host.innerHTML = rows.length ? `<div class="tw"><table class="t"><thead>${head}</thead><tbody>${body}</tbody>${foot}</table></div>${T.paginate === false ? '' : `<div class="pg">${rows.length} registro(s) · página ${pg} de ${pages} <button class="btn sm" data-pg="${pg - 1}" ${pg <= 1 ? 'disabled' : ''}>${icon('chevron-left')}</button><button class="btn sm" data-pg="${pg + 1}" ${pg >= pages ? 'disabled' : ''}>${icon('chevron-right')}</button><select data-ps class="small">${[10, 25, 50, 100, 500].map(n => `<option ${n === ps ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`}`
    : `<div class="tw"><div class="empty">${icon(T.emptyIcon || 'inbox')}${T.empty || 'Nenhum registro encontrado.'}</div></div>`;
  host.onclick = e => {
    const th = e.target.closest('th.s'); if (th) { const k = th.dataset.sk; const s = UI.sort[T.id] || {}; UI.sort[T.id] = { k, d: s.k === k && s.d === 'asc' ? 'desc' : 'asc' }; renderTable(host, T); return; }
    const pb = e.target.closest('[data-pg]'); if (pb && !pb.disabled) { UI.page[T.id] = +pb.dataset.pg; renderTable(host, T); return; }
  };
  host.onchange = e => {
    if (e.target.matches('[data-ps]')) { T.pageSize = +e.target.value; UI.page[T.id] = 1; renderTable(host, T); }
    if (e.target.matches('[data-sel]')) { e.target.checked ? T.sel.add(e.target.dataset.sel) : T.sel.delete(e.target.dataset.sel); T.onSel && T.onSel(T.sel); }
    if (e.target.matches('[data-selall]')) { vis.forEach(r => e.target.checked ? T.sel.add(r.id) : T.sel.delete(r.id)); $$('[data-sel]', host).forEach(c => c.checked = e.target.checked); T.onSel && T.onSel(T.sel); }
  };
  T.bind && T.bind(host);
  refreshIcons(host);
}
/* ---------- Exportação (CSV, Excel, PDF, impressão) ---------- */
function headerInfo(extra = {}) {
  const e = UI.empresa ? emp(UI.empresa) : null;
  return {
    empresa: e ? (e.razaoSocial || e.nomeFantasia) : (typeof SESS !== 'undefined' && SESS.escopo === 'Corin' ? 'Corin — visão consolidada' : typeof SESS !== 'undefined' && SESS.escopo === 'Gradual' ? 'Gradual — visão consolidada' : 'Grupo Gradual & Corin — Visão consolidada'),
    cnpj: e && e.cnpj ? e.cnpj : '', logo: e && e.logo ? e.logo : '',
    periodo: extra.periodo || (UI.comp && UI.comp !== '*' ? fmtCompL(UI.comp) : 'Todas as competências'),
    emissao: new Date().toLocaleString('pt-BR'), filtros: extra.filtros || ''
  };
}
async function exportData({ title, cols, rows, fmt, filtros = '', periodo, nome }) {
  const H = headerInfo({ filtros, periodo });
  const file = (nome || title).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '_').replace(/^_|_$/g, '') + '_' + today();
  const val = (c, r) => { const v = c.x ? c.x(r) : (c.v ? c.v(r) : r[c.k]); return v === undefined || v === null ? '' : v; };
  if (fmt === 'csv') {
    const q = s => { s = String(s); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const lines = [[APP.nome + ' — ' + title], ['Empresa: ' + H.empresa], ['Período: ' + H.periodo], ['Emissão: ' + H.emissao], ['Filtros: ' + (H.filtros || 'nenhum')], [], cols.map(c => c.l)].concat(rows.map(r => cols.map(c => { const v = val(c, r); return typeof v === 'number' ? String(v).replace('.', ',') : v; })));
    download(new Blob(['﻿' + lines.map(l => l.map(q).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }), file + '.csv');
  } else if (fmt === 'xlsx') {
    if (!libOk('XLSX')) return toast('Biblioteca SheetJS não carregada (requer internet).', 'err');
    const aoa = [[APP.nome + ' — ' + title], ['Empresa', H.empresa], ['Período', H.periodo], ['Emissão', H.emissao], ['Filtros', H.filtros || 'nenhum'], [], cols.map(c => c.l)].concat(rows.map(r => cols.map(c => val(c, r))));
    const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = cols.map(c => ({ wch: Math.min(48, Math.max(10, c.l.length + 4)) }));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, title.slice(0, 30).replace(/[\\/?*[\]:]/g, ''));
    XLSX.writeFile(wb, file + '.xlsx');
  } else if (fmt === 'pdf') {
    const doc = await pdfDoc(title, H, cols.length > 7 ? 'l' : 'p');
    if (!doc) return;
    doc.autoTable({ startY: doc.__y, head: [cols.map(c => c.l)], body: rows.map(r => cols.map(c => { const v = c.p ? c.p(r) : val(c, r); return typeof v === 'number' && c.money ? fmtBRL(v) : (typeof v === 'number' ? fmtNum(v, 2) : String(v)); })), styles: { fontSize: 7.5, cellPadding: 1.6 }, headStyles: { fillColor: [10, 45, 94] }, alternateRowStyles: { fillColor: [245, 247, 250] }, margin: { left: 10, right: 10 }, didDrawPage: d => pdfFooter(doc) });
    doc.save(file + '.pdf');
  } else if (fmt === 'print') {
    const w = window.open('', '_blank'); if (!w) return toast('Permita pop-ups para imprimir.', 'warn');
    w.document.write(`<html><head><title>${esc(title)}</title><style>body{font-family:Poppins,Arial,sans-serif;font-size:11px;color:#111}h2{margin:0 0 4px;color:#0A2D5E}table{width:100%;border-collapse:collapse;margin-top:10px}th{background:#0A2D5E;color:#fff;text-align:left;padding:5px}td{border-bottom:1px solid #ddd;padding:4px 5px}.h{display:flex;gap:12px;align-items:center;border-bottom:3px solid #0F5A61;padding-bottom:8px}.h img{height:46px}</style></head><body><div class="h">${H.logo ? `<img src="${H.logo}">` : ''}<div><h2>${esc(APP.nome)} — ${esc(title)}</h2><div>${esc(H.empresa)} ${H.cnpj ? '· CNPJ ' + esc(H.cnpj) : ''}</div><div>Período: ${esc(H.periodo)} · Emissão: ${esc(H.emissao)}</div><div>Filtros: ${esc(H.filtros || 'nenhum')}</div></div></div><table><thead><tr>${cols.map(c => `<th>${esc(c.l)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${cols.map(c => { const v = c.p ? c.p(r) : val(c, r); return `<td>${esc(typeof v === 'number' && c.money ? fmtBRL(v) : (typeof v === 'number' ? fmtNum(v, 2) : v))}</td>`; }).join('')}</tr>`).join('')}</tbody></table><script>window.onload=()=>{window.print()}<\/script></body></html>`);
    w.document.close();
  }
}
async function pdfDoc(title, H, orient = 'p') {
  if (!window.jspdf) { toast('Biblioteca jsPDF não carregada (requer internet).', 'err'); return null; }
  const doc = new jspdf.jsPDF({ orientation: orient, unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  doc.setFillColor(19, 40, 75); doc.rect(0, 0, W, 4, 'F'); doc.setFillColor(14, 124, 74); doc.rect(0, 4, W, 1.2, 'F');
  let x = 10;
  if (H.logo && /^data:image\/(png|jpe?g)/.test(H.logo)) { try { doc.addImage(H.logo, H.logo.includes('png') ? 'PNG' : 'JPEG', 10, 9, 18, 18); x = 32; } catch (e) { } }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(19, 40, 75); doc.text(APP.nome + ' — ' + title, x, 14);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(60);
  doc.text(H.empresa + (H.cnpj ? ' · CNPJ ' + H.cnpj : ''), x, 19);
  doc.text('Período de referência: ' + H.periodo + '   ·   Emissão: ' + H.emissao, x, 23.5);
  const fl = doc.splitTextToSize('Filtros aplicados: ' + (H.filtros || 'nenhum'), W - x - 10); doc.text(fl, x, 28);
  doc.__y = 30 + fl.length * 3.6;
  return doc;
}
function pdfFooter(doc) { const W = doc.internal.pageSize.getWidth(), Hh = doc.internal.pageSize.getHeight(); doc.setFontSize(7); doc.setTextColor(120); doc.text(APP.nome + ' · ' + APP.sub + ' · versão local ' + APP.versao, 10, Hh - 5); doc.text('Página ' + doc.internal.getNumberOfPages(), W - 25, Hh - 5); }
function exportMenu(fn) {
  return `<div class="row"><button class="btn sm" data-exp="xlsx" title="Exportar Excel">${icon('file-spreadsheet')} Excel</button><button class="btn sm" data-exp="csv">${icon('file-text')} CSV</button><button class="btn sm" data-exp="pdf">${icon('file-down')} PDF</button><button class="btn sm" data-exp="print">${icon('printer')}</button></div>`;
}
function bindExport(root, getter) { $$('[data-exp]', root).forEach(b => b.onclick = () => { const d = getter(); exportData(Object.assign(d, { fmt: b.dataset.exp })); }); }
/* ---------- Gráficos ---------- */
function chart(canvasId, config) {
  const el = document.getElementById(canvasId); if (!el) return;
  if (!libOk('Chart')) { el.parentElement.innerHTML = '<div class="empty small">Gráfico indisponível: Chart.js não carregado (requer internet).</div>'; return; }
  const dark = document.documentElement.dataset.theme === 'dark';
  Chart.defaults.font.family = 'Poppins, system-ui, sans-serif'; Chart.defaults.font.size = 11;
  Chart.defaults.color = dark ? '#9aa7bb' : '#5b6676'; Chart.defaults.borderColor = dark ? '#26324a' : '#e8edf3';
  config.options = Object.assign({ responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, usePointStyle: true } } } }, config.options || {});
  const c = new Chart(el, config); UI.charts.push(c); return c;
}
const PAL = ['#0A2D5E', '#0F5A61', '#8A9299', '#2C8790', '#1D4C86', '#5FA3A9', '#B8C0C6', '#d4a106', '#dc2626', '#7c3aed', '#ea580c', '#0891b2'];
const moneyTicks = { callback: v => 'R$ ' + (Math.abs(v) >= 1000 ? fmtNum(v / 1000, 0) + 'k' : fmtNum(v, 0)) };
const noData = msg => `<div class="empty small">${icon('bar-chart-3')}${msg || 'Sem dados cadastrados para o período/filtro.'}</div>`;
