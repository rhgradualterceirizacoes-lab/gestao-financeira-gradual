/* ===================== IMPORTADOR DA PLANILHA (SheetJS) ===================== */
const IMP = (() => {
  const MESES_N = ['JANEIRO','FEVEREIRO','MARCO','ABRIL','MAIO','JUNHO','JULHO','AGOSTO','SETEMBRO','OUTUBRO','NOVEMBRO','DEZEMBRO'];
  const normI = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const STOP = new Set(['CONDOMINIO','EDIFICIO','EDFICIO','DO','DA','DE','DOS','DAS','E','RESIDENCE','RESERVA','ATLANTICA','GRADUAL']);
  const QUAL = ['CORIN','VIG','VIGILANCIA','APOIO'];
  const ALIAS = { 'RJC': 'RESIDENCIAL JARDIM CAXANGA', 'MRANTE': 'MIRANTE', 'JOTOBAS': 'JATOBAS', 'PRIVE': 'PRIVE', 'NE 1000': 'NE1000', 'VIGILANCIA': 'VIG' };
  function toks(s) {
    let n = ' ' + normI(s) + ' ';
    for (const [a, b] of Object.entries(ALIAS)) n = n.replace(new RegExp(' ' + a + ' ', 'g'), ' ' + b + ' ');
    return new Set(n.trim().split(' ').filter(t => t && !STOP.has(t)));
  }
  function score(a, b) {
    const A = toks(a), B = toks(b);
    if (!A.size || !B.size) return 0;
    if (B.has('CORIN') && !A.has('CORIN')) return 0;
    let inter = 0; A.forEach(t => { if (B.has(t)) inter++; });
    let s = inter / Math.min(A.size, B.size) * 0.7 + inter / new Set([...A, ...B]).size * 0.3;
    // qualificadores presentes num lado e não no outro reduzem a certeza
    if (A.has('CORIN') && !B.has('CORIN')) s *= 0.85;
    for (const q of ['VIG', 'APOIO']) if (A.has(q) !== B.has(q)) s *= 0.55;
    return Math.round(s * 100) / 100;
  }
  function bestMatch(names, cands) { // names: array de strings alternativas; cands: [{key,nome}]
    let best = null;
    for (const c of cands) for (const n of names) {
      if (!n) continue;
      const sc = normI(n) === normI(c.nome) ? 1 : score(n, c.nome);
      if (!best || sc > best.score) best = { key: c.key, nome: c.nome, score: sc };
    }
    return best;
  }
  function fillMerges(ws, rows) {
    (ws['!merges'] || []).forEach(m => {
      const v = rows[m.s.r] ? rows[m.s.r][m.s.c] : null;
      for (let r = m.s.r; r <= m.e.r; r++) {
        rows[r] = rows[r] || [];
        for (let c = m.s.c; c <= m.e.c; c++) if (r !== m.s.r || c !== m.s.c) { if (rows[r][c] == null) rows[r][c] = v; }
      }
    });
  }
  const cellRef = (r, c) => XLSX.utils.encode_cell({ r, c });
  const emailsOf = s => [...new Set((String(s || '').match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) || []).map(e => e.toLowerCase()))];
  const urlOf = s => (String(s || '').match(/https?:\/\/\S+/) || [null])[0];
  function flagsFromObs(o) {
    const n = normI(o);
    return {
      dispensado: /NAO HA NECESSIDADE|NAO SE FAZ NECESSARIO|DISPENSAD/.test(n),
      quandoNec: /CASO NECESSARIO|QUANDO NECESSARIO/.test(n),
      anterior: /MES ANTERIOR|REFERENTE AO MES ANTERIOR/.test(n),
      atual: /DA COMPETENCIA|COMPETENCIA ATUAL/.test(n) && !/ANTERIOR/.test(n),
      unificado: /UNIFICAD/.test(n),
      impresso: /IMPRESS/.test(n),
      portal: /PORTAL/.test(n)
    };
  }
  function classify(rows) {
    const flat = rows.slice(0, 20).map(r => (r || []).map(normI).join('|'));
    if (flat.some(l => l.includes('ITEM') && l.includes('DOCUMENTO'))) return 'checklist';
    if (flat.some(l => l.includes('NOTA FISCAL') && l.includes('PRESTA'))) return 'controle';
    if (flat.some(l => l.includes('POSTOS') && MESES_N.some(m => l.includes(m)))) return 'fgts';
    return 'desconhecida';
  }
  function parseControle(name, rows, issues) {
    const hi = rows.findIndex(r => (r || []).some(v => normI(v).includes('NOTA FISCAL')));
    const H = (rows[hi] || []).map(normI);
    const col = k => H.findIndex(h => h.includes(k));
    const map = { nf: col('NOTA FISCAL'), pc: col('PRESTA'), obs: col('OBSER'), va: H.findIndex(h => h === 'VA'), cesta: col('CESTA'), vt: H.findIndex(h => h === 'VT'),
      fgts: H.findIndex(h => h === 'FGTS'), inss: col('INSS'), folha: col('FOLHA') };
    let nameCol = 0; for (let c = 0; c < H.length; c++) if (!H[c]) { nameCol = c; break; }
    const out = [];
    for (let r = hi + 1; r < rows.length; r++) {
      const row = rows[r] || []; const nome = row[nameCol];
      if (!nome || typeof nome !== 'string') continue;
      const rec = { nome: nome.trim(), linha: r + 1, ref: name + '!' + cellRef(r, nameCol), valores: {} };
      for (const k of ['nf', 'pc', 'va', 'cesta', 'vt', 'fgts', 'inss', 'folha']) {
        if (map[k] < 0) continue;
        const v = row[map[k]];
        if (typeof v === 'boolean') rec.valores[k] = v;
        else if (v != null && v !== '') { issues.push({ tipo: 'Valor não booleano', aba: name, ref: cellRef(r, map[k]), detalhe: `Coluna ${k.toUpperCase()}: "${v}" — mantido como observação.` }); rec.obsExtra = (rec.obsExtra ? rec.obsExtra + '; ' : '') + `${k.toUpperCase()}: ${v}`; }
      }
      const ob = map.obs >= 0 ? row[map.obs] : null;
      rec.obs = [typeof ob === 'string' ? ob.trim() : (ob === true || ob === false ? '' : ''), rec.obsExtra || ''].filter(Boolean).join('; ');
      if (typeof ob === 'boolean') { issues.push({ tipo: 'Observação booleana', aba: name, ref: cellRef(r, map.obs), detalhe: `Linha de ${rec.nome}: coluna de observações contém ${ob ? 'VERDADEIRO' : 'FALSO'}; não importado como texto.` }); }
      out.push(rec);
    }
    return { aba: name, colunas: Object.keys(map).filter(k => map[k] >= 0), linhas: out };
  }
  function parseFgts(name, rows, issues) {
    const hi = rows.findIndex(r => (r || []).some(v => normI(v) === 'POSTOS'));
    const H = (rows[hi] || []).map(normI);
    const meses = []; H.forEach((h, c) => { const m = MESES_N.indexOf(h); if (m >= 0) meses.push({ c, mes: m + 1 }); });
    const out = [];
    for (let r = hi + 1; r < rows.length; r++) {
      const row = rows[r] || []; const nome = row[0];
      if (!nome || typeof nome !== 'string') continue;
      for (const m of meses) {
        const v = row[m.c];
        if (v == null) continue;
        if (typeof v !== 'boolean') { issues.push({ tipo: 'Valor não booleano', aba: name, ref: cellRef(r, m.c), detalhe: `"${v}" em ${nome}` }); continue; }
        out.push({ nome: nome.trim(), mes: m.mes, ano: null, marcado: v, ref: name + '!' + cellRef(r, m.c) });
      }
    }
    return { aba: name, meses: meses.map(m => m.mes), linhas: out };
  }
  function parseChecklist(name, rows, issues) {
    const lab = {}; let hi = -1;
    for (let r = 0; r < rows.length; r++) {
      const a = normI((rows[r] || [])[0]);
      if (a === 'ITEM') { hi = r; break; }
      const v = (rows[r] || [])[1];
      const val = v == null ? '' : String(v).trim();
      if (a.startsWith('CLIENTE')) lab.cliente = val;
      else if (a.startsWith('E MAILS') || a.startsWith('EMAIL')) lab.emails = val;
      else if (a.startsWith('SINDICO')) lab.sindico = val;
      else if (a.startsWith('CONTATO')) lab.contato = val;
      else if (a.startsWith('ADM')) lab.adm = val;
      else if (a.startsWith('DATA DE ENVIO')) lab.prazo = val;
    }
    if (hi < 0) { issues.push({ tipo: 'Cabeçalho não encontrado', aba: name, ref: '', detalhe: 'Linha ITEM/DOCUMENTO não localizada.' }); return null; }
    const H = rows[hi].map(normI);
    const cOk = H.indexOf('OK'), cPend = H.indexOf('PENDENTE'), cObs = H.findIndex(h => h.startsWith('OBSERV'));
    const cats = {}, itens = []; let curCat = null;
    for (let r = hi + 1; r < rows.length; r++) {
      const row = rows[r] || []; const a = row[0], b = row[1];
      if (a == null && b == null) continue;
      const code = String(a ?? '').trim();
      const obsRaw = cObs >= 0 ? row[cObs] : null; const obs = obsRaw == null || typeof obsRaw === 'boolean' ? '' : String(obsRaw).trim();
      if (/^\d+$/.test(code)) {
        curCat = +code;
        const em = emailsOf(obs), url = urlOf(obs);
        cats[curCat] = { nome: String(b || '').trim(), emails: em.join('; '), portal: url || '', obs: (!em.length && !url) ? obs : '', ref: cellRef(r, 0) };
        continue;
      }
      if (!/^\d+\.\d+$/.test(code)) continue;
      const ok = row[cOk], pend = row[cPend];
      const f = flagsFromObs(obs);
      const it = { code, cat: +code.split('.')[0], desc: String(b || '').trim(), ok: ok === true, pend: pend === true, obsModelo: obs, ref: cellRef(r, 0),
        obrig: f.dispensado ? 'dispensado' : f.quandoNec ? 'quando_necessario' : 'obrigatorio', refComp: f.anterior ? 'anterior' : 'atual', unificado: f.unificado, impresso: f.impresso,
        statusOriginal: (ok === true ? 'OK=VERDADEIRO' : ok === false ? 'OK=FALSO' : 'OK=vazio') + ' / ' + (pend === true ? 'PENDENTE=VERDADEIRO' : pend === false ? 'PENDENTE=FALSO' : 'PENDENTE=vazio') };
      // categoria marcada como dispensada no nível da categoria (ex.: célula mesclada na linha do grupo)
      if (cats[it.cat] && cats[it.cat].obs && flagsFromObs(cats[it.cat].obs).dispensado) it.obrig = 'dispensado';
      if (it.ok && it.pend) issues.push({ tipo: 'OK e PENDENTE marcados', aba: name, ref: it.ref, detalhe: `Item ${code} com ambos marcados; importado como PENDENTE para conferência.` });
      if (ok == null && pend == null) it.semMarcacao = true;
      itens.push(it);
    }
    const prazoDia = (() => { const m = normI(lab.prazo).match(/DIA (\d{1,2})/); return m ? +m[1] : null; })();
    const allObs = itens.map(i => i.obsModelo).join(' ');
    const portal = urlOf(lab.emails) || Object.values(cats).map(c => c.portal).find(Boolean) || '';
    if (!lab.cliente) issues.push({ tipo: 'Cliente não informado', aba: name, ref: '', detalhe: 'Campo "Cliente:" vazio; usado o nome da aba.' });
    if (itens.some(i => i.semMarcacao)) issues.push({ tipo: 'Checklist sem marcações', aba: name, ref: '', detalhe: 'Colunas OK/PENDENTE vazias; itens importados como não marcados.' });
    if (prazoDia == null) issues.push({ tipo: 'Prazo não identificado', aba: name, ref: '', detalhe: `Texto: "${lab.prazo || ''}"` });
    return { aba: name, cliente: lab.cliente || name, emails: emailsOf(lab.emails).join('; '), sindico: lab.sindico || '', contato: lab.contato || '', adm: lab.adm || '',
      prazoTxt: lab.prazo || '', prazoDia, portal, envio: portal ? 'Portal' : (emailsOf(lab.emails).length ? 'E-mail' : ''),
      unificado: /UNIFICAD/.test(normI(allObs)), impresso: /IMPRESS/.test(normI(allObs)), cats, itens };
  }
  function parse(wb, fileName) {
    const issues = [], res = { arquivo: fileName, abas: wb.SheetNames.slice(), controle: null, fgts: null, checklists: [], desconhecidas: [], issues };
    for (const name of wb.SheetNames) {
      const ws = wb.Sheets[name];
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null, raw: true, blankrows: true });
      fillMerges(ws, rows);
      const t = classify(rows);
      if (t === 'controle' && !res.controle) res.controle = parseControle(name, rows, issues);
      else if (t === 'fgts' && !res.fgts) res.fgts = parseFgts(name, rows, issues);
      else if (t === 'checklist') { const c = parseChecklist(name, rows, issues); if (c) res.checklists.push(c); }
      else res.desconhecidas.push(name);
      rows.forEach((r, ri) => (r || []).forEach((v, ci) => { if (typeof v === 'string' && v.startsWith('#')) { if (/^#(VALUE|REF|N\/A|DIV)/.test(v)) issues.push({ tipo: 'Erro de fórmula', aba: name, ref: cellRef(ri, ci), detalhe: v + ' (ignorado)' }); } }));
    }
    return res;
  }
  /* Monta a proposta de contratos: lista única com origem e conferência de semelhança */

  /* ---------- Semelhança com contratos já cadastrados (usada pelas duas importações) ---------- */
  const STOPC = new Set(['CORIN', 'VIG', 'VIGILANCIA', 'APOIO', 'GRADUAL', 'CONDOMINIO', 'CONDOMINIOS', 'EDIFICIO', 'EDFICIO', 'EDFIICIO', 'DO', 'DA', 'DE', 'DOS', 'DAS', 'E', 'CLUBE', 'RESIDENCE', 'RESIDENCIAL', 'RESIDENCIAIS', 'CONJUNTO', 'SUBCONDOMINIO', 'COMPLEXO', 'EMPRESARIAL', 'LTDA', 'S', 'A', 'TERCEIRIZACAO', 'SERVICOS', 'PATRIMONIAL']);
  const coreT = s => [...new Set(normI(s).split(' ').filter(t => t && !STOPC.has(t)))];
  const lev = (a, b) => { const m = a.length, n = b.length; if (Math.abs(m - n) > 3) return 9; let p = Array.from({ length: n + 1 }, (_, k) => k); for (let x = 1; x <= m; x++) { const c = [x]; for (let y = 1; y <= n; y++) c[y] = Math.min(p[y] + 1, c[y - 1] + 1, p[y - 1] + (a[x - 1] === b[y - 1] ? 0 : 1)); p = c; } return p[n]; };
  const tokEq = (a, b) => a === b || (a.length >= 7 && b.length >= 7 && lev(a, b) <= 3) || (a.length >= 5 && b.length >= 5 && lev(a, b) <= 1);
  function simCore(a, b) { const A = coreT(a), B = coreT(b); if (!A.length || !B.length) return 0; let i = 0; A.forEach(x => { if (B.some(y => tokEq(x, y))) i++; }); if (!i) return 0; return i / Math.min(A.length, B.length) * 0.6 + i / (A.length + B.length - i) * 0.4; }
  const marcas = s => { const t = ' ' + normI(s) + ' '; return { corin: /\s(CORIN|VIG|VIGILANCIA|APOIO)\s/.test(t), sub: /\s(VIG|VIGILANCIA)\s/.test(t) ? 'VIG' : /\sAPOIO\s/.test(t) ? 'APOIO' : '' }; };
  /* nomes: textos alternativos; q: {corin:true|false|null, sub, empresaId}; retorna candidatos ordenados */
  function candidatos(nomes, q, lista) {
    const out = [];
    for (const x of lista) {
      const xn = String(x.nome || '').split(' — ')[0]; let s = 0; for (const n of nomes) if (n) s = Math.max(s, simCore(n, xn));
      if (!s) continue;
      const ex = x.empresaId && typeof emp === 'function' ? emp(x.empresaId) : null;
      const exCorin = ex ? (typeof grupoEmp === 'function' ? grupoEmp(ex) === 'Corin' : /CORIN/i.test(ex.razaoSocial || '')) : null;
      const mx = marcas(xn);
      const xCorin = exCorin !== null ? exCorin : (mx.corin ? true : null);
      const xSub = ex ? (/APOIO/i.test(ex.razaoSocial || '') ? 'APOIO' : /VIG/i.test(ex.razaoSocial || '') ? 'VIG' : mx.sub) : mx.sub;
      if (q.corin === true) { if (xCorin === false) s *= 0.3; else if (xCorin === null) s *= 0.75; else if (q.sub && xSub && q.sub !== xSub) s *= 0.3; else if (q.sub && !xSub) s *= 0.9; }
      else if (q.corin === false) { if (xCorin === true) s *= q.forte ? 0.3 : 0.85; }
      if (q.empresaId && x.empresaId && q.empresaId !== x.empresaId && !(xCorin && q.corin)) s *= 0.5;
      out.push({ x, s: Math.round(s * 100) / 100 });
    }
    return out.sort((a, b) => b.s - a.s);
  }
  /* melhor candidato, recusando empate entre empresas diferentes */
  function escolher(cands, limite = 0.7) {
    const top = cands[0]; if (!top || top.s < limite) return null;
    const seg = cands[1]; if (seg && top.s - seg.s < 0.05 && (seg.x.empresaId || '') !== (top.x.empresaId || '')) return null;
    return top;
  }
  // nomes do controle geral (Planilha1) confirmados pelo usuário
  const ALIAS_ABA = { 'TRADE CENTER CORIN': 'TRADE VIG', 'TRADE CENTER': 'TRADE APOIO' };
  const ALIAS_COD = { 'TRADE CENTER CORIN': 'CT-025', 'TRADE VIG': 'CT-025', 'TRADE CENTER': 'CT-026', 'TRADE APOIO': 'CT-026' };
  function propose(res, existentes) {
    const props = []; // {key, nome, origem:[...], acao:'novo'|'existente', existenteId, sugestaoEmpresa, avisos:[]}
    const exCands = (existentes || []).map(c => ({ key: 'EX:' + c.id, nome: c.nome }));
    const add = (nome, origem) => {
      const p = { key: 'P' + props.length, nome, origem: [origem], acao: 'novo', existenteId: null, avisos: [], checklist: null, controle: null, fgts: [] };
      p.cands = candidatos([nome], Object.assign({ forte: false }, marcas(nome), { corin: marcas(nome).corin ? true : false }), existentes || []);
      props.push(p); return p;
    };
    (res.controle?.linhas || []).forEach(l => { const p = add(l.nome, res.controle.aba + ' linha ' + l.linha); p.controle = l; });
    const cands = () => props.map(p => ({ key: p.key, nome: p.nome }));
    res.checklists.forEach(ch => {
      const pa = props.find(x => x.controle && !x.checklist && ALIAS_ABA[normI(x.nome)] === normI(ch.aba));
      if (pa) { pa.nome = nomeDaAba(ch); pa.checklist = ch; pa.origem.push('Aba ' + ch.aba); return; }
      const qa = ['CORIN', 'VIG', 'APOIO'].filter(q => toks(ch.aba).has(q) && !toks(ch.cliente).has(q));
      const m = bestMatch([ch.aba, ch.cliente + (qa.length ? ' ' + qa.join(' ') : '')], cands());
      let p;
      if (m && m.score >= 0.75 && !props.find(x => x.key === m.key).checklist) {
        p = props.find(x => x.key === m.key);
        if (m.score < 1) p.avisos.push(`Aba "${ch.aba}" (cliente "${ch.cliente}") vinculada por semelhança (${Math.round(m.score * 100)}%).`);
      } else {
        p = add(nomeDaAba(ch), 'Aba ' + ch.aba);
        if (m && m.score >= 0.3) p.avisos.push(`Nome semelhante a "${m.nome}" (${Math.round(m.score * 100)}%). Mantido separado para evitar unificação indevida.`);
      }
      p.checklist = ch; if (!p.origem.includes('Aba ' + ch.aba)) p.origem.push('Aba ' + ch.aba);
    });
    (res.fgts?.linhas || []).forEach(l => {
      const m = bestMatch([l.nome], cands());
      let p;
      if (m && m.score >= 0.75) { p = props.find(x => x.key === m.key); if (m.score < 1) p.avisos.push(`FGTS: "${l.nome}" vinculado por semelhança (${Math.round(m.score * 100)}%).`); }
      else { p = add(l.nome, res.fgts.aba + ' ' + l.ref); if (m && m.score >= 0.3) p.avisos.push(`FGTS: nome semelhante a "${m.nome}" (${Math.round(m.score * 100)}%). Conferir.`); }
      p.fgts.push(l);
    });
    props.forEach(p => {
      const n = normI(p.nome + ' ' + (p.checklist?.aba || '') + ' ' + p.fgts.map(f => f.nome).join(' '));
      if (/GRADUAL/.test(normI(p.checklist?.aba || ''))) p.sugestaoEmpresa = { nome: 'Gradual Terceirização', motivo: 'Aba identificada como "' + p.checklist.aba + '"' };
      else if (/CORIN/.test(n) && /\bVIG\b/.test(n)) p.sugestaoEmpresa = { nome: 'Corin Vigilância Patrimonial', motivo: 'Nome/aba contém "CORIN" e "VIG"' };
      else if (/CORIN/.test(n) && /APOIO/.test(n)) p.sugestaoEmpresa = { nome: 'Corin Apoio e Serviços', motivo: 'Nome contém "CORIN" e "APOIO" (empresa pendente de confirmação cadastral)' };
      else if (/CORIN/.test(n)) p.sugestaoEmpresa = { nome: 'Corin (entidade a definir)', motivo: 'Nome contém "CORIN"' };
    });
    // vínculo com contratos já cadastrados: prioriza quem tem checklist; registros só de FGTS se unem ao contrato já escolhido
    if ((existentes || []).length) {
      props.forEach(p => { const m = marcas(p.nome + ' ' + (p.checklist ? p.checklist.aba : '')); p.cands = candidatos([p.nome, p.checklist ? p.checklist.cliente : '', ...(p.fgts || []).map(f => f.nome)], { corin: m.corin ? true : false, sub: m.sub, forte: false }, existentes); p.prio = (p.checklist ? 0.15 : 0) - (!p.checklist && !p.controle ? 0.2 : 0); });
      props.forEach(p => { const cod = ALIAS_COD[normI(p.checklist ? p.checklist.aba : p.nome)] || ALIAS_COD[normI(p.nome)]; const x = cod && existentes.find(c => !c.arquivado && c.codigo && normI(c.codigo) === normI(cod)); if (x) { p.cands = [{ x, s: 1 }]; p.prio = 1; } });
      const usados = new Map();
      props.map(p => ({ p, k: escolher(p.cands) })).filter(o => o.k).sort((a, b) => (b.k.s + b.p.prio) - (a.k.s + a.p.prio)).forEach(({ p, k }) => {
        const dono = usados.get(k.x.id);
        if (!dono) { usados.set(k.x.id, p); p.acao = 'existente'; p.existenteId = k.x.id; p.avisos.push(k.s >= 0.99 ? 'Já cadastrado no sistema: será atualizado apenas nos campos vazios.' : `Vinculado ao contrato já cadastrado "${k.x.nome}" por semelhança (${Math.round(Math.min(1, k.s) * 100)}%); atualiza apenas campos vazios.`); }
        else if (!p.checklist && !p.controle) { p.uniao = dono.key; p.avisos.push(`Mesmo contrato que "${dono.nome}" (cadastrado como "${k.x.nome}"): será unido a ele.`); }
        else p.avisos.push(`Semelhante ao contrato já cadastrado "${k.x.nome}", que já foi vinculado a "${dono.nome}". Conferir.`);
      });
      props.forEach(p => { if (p.acao !== 'existente' && !p.uniao) { const alt = p.cands.find(k => k.s >= 0.5); if (alt) p.avisos.push(`Semelhante a contrato já cadastrado "${alt.x.nome}" (${Math.round(Math.min(1, alt.s) * 100)}%). Mantido separado — confira.`); } });
    }
    // duplicidades internas
    for (let i = 0; i < props.length; i++) for (let j = i + 1; j < props.length; j++) {
      const s = score(props[i].nome, props[j].nome);
      if (s >= 0.6 && normI(props[i].nome) !== normI(props[j].nome)) { props[j].avisos.push(`Possível duplicidade com "${props[i].nome}" (${Math.round(s * 100)}%). Mantidos separados.`); }
      if (normI(props[i].nome) === normI(props[j].nome)) props[j].avisos.push(`Nome idêntico a outro registro da importação: "${props[i].nome}".`);
    }
    return props;
  }
  function titleCase(s) { return String(s || '').toLowerCase().replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(Do|Da|De|Dos|Das|E)\b/g, w => w.toLowerCase()); }
  function nomeDaAba(ch) {
    const a = normI(ch.aba);
    if (a === 'TRADE VIG') return 'TRADE CENTER VIGILÂNCIA';
    if (a === 'TRADE APOIO') return 'TRADE CENTER APOIO';
    return String(ch.cliente || ch.aba).toUpperCase().replace(/\s+/g, ' ').trim();
  }
  return { ALIAS_COD, parse, propose, normI, score, flagsFromObs, emailsOf, candidatos, escolher, marcas, simCore };
})();
if (typeof module !== 'undefined') module.exports = IMP;
