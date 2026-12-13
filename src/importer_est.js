/* ===================== IMPORTAÇÃO — PLANILHA DE ESTOQUE ===================== */
const IMPE = (() => {
  const N = s => IMP.normI(s);
  const iso = v => { if (v === null || v === undefined || v === '') return ''; if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); } if (v instanceof Date && !isNaN(v)) return v.getFullYear() + '-' + pad(v.getMonth() + 1) + '-' + pad(v.getDate()); const m = String(v).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`; const m2 = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/); return m2 ? m2[0] : ''; };
  const nOrNull = v => { if (v === null || v === undefined || v === '') return null; if (typeof v === 'number') return v; const x = parseMoney(String(v)); return x === null || isNaN(x) ? null : x; };
  /* ---- semelhança de nomes de produtos ---- */
  const STOP = new Set(['TAM', 'TAMANHO', 'DE', 'DA', 'DO', 'DOS', 'DAS', 'COM', 'E', 'PAR', 'A', 'O', 'EM', 'PARA']);
  const TAMS = new Set(['PP', 'P', 'M', 'G', 'GG', 'XG', 'XGG', 'EXG', 'EXGG', 'G1', 'G2', 'G3', 'G4']);
  const tokens = s => N(s).split(' ').filter(t => t && !STOP.has(t)).map(t => t.length > 4 && t.endsWith('S') && !t.endsWith('SS') ? t.slice(0, -1) : t);
  const tamDe = ts => ts.find(t => TAMS.has(t) || (/^\d{2}$/.test(t) && +t >= 33 && +t <= 64)) || '';
  const tokEq = (a, b) => a === b || (a.length >= 3 && b.length >= 3 && (a.startsWith(b) || b.startsWith(a)) && !/^\d/.test(a));
  function sim(a, b) {
    const A = tokens(a), B = tokens(b); if (!A.length || !B.length) return 0;
    const ta = tamDe(A), tb = tamDe(B); if (ta && tb && ta !== tb) return 0; if ((ta && !tb) || (!ta && tb)) { /* tamanho só de um lado: tolerado */ }
    const inB = A.filter(x => B.some(y => tokEq(x, y))).length, inA = B.filter(y => A.some(x => tokEq(x, y))).length;
    if (inB === A.length && inA === B.length) return 1;
    const [peq, gra, comuns] = A.length <= B.length ? [A, B, inB] : [B, A, inA];
    if (comuns === peq.length && peq.length >= 2 && gra.length - peq.length <= 2) return 0.9;
    return (inB + inA) / (A.length + B.length) * 0.85;
  }
  /* escolhe o produto para (código, descrição) num conjunto */
  function achar(lista, cod, desc) {
    const C = N(cod);
    const sc = lista.map(p => { let s = desc ? sim(desc, p.nome || '') : 0; const codOk = C && (N(p.codigo) === C || (p.codigosAlt || []).some(c => N(c) === C)); if (codOk && !p.nome && desc) s = Math.max(s, 0.95); if (codOk && desc && p.nome) { const A = tokens(desc), B = tokens(p.nome); if (A.length && A.every(x => B.some(y => tokEq(x, y)))) s = Math.max(s, 0.9); } if (codOk) s += desc ? 0.15 : 1; return { p, s }; }).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
    const t = sc[0]; if (!t || t.s < 0.75) return null; if (sc[1] && t.s - sc[1].s < 0.05 && sc[1].p !== t.p) return { amb: [t.p, sc[1].p] };
    return { p: t.p, s: t.s };
  }
  const splitCod = s => { const m = String(s || '').trim().match(/^([A-Z]{2,5}-\d{1,4})\s*[–—-]\s*(.*)$/i); return m ? { cod: m[1].toUpperCase(), desc: m[2].trim() } : { cod: '', desc: String(s || '').trim() }; };
  const hdrIdx = (rows, req) => rows.findIndex(r => { const t = (r || []).map(c => N(c)); return req.every(q => t.some(x => x.includes(q))); });
  const colOf = (h, ...qs) => { const t = h.map(c => N(c)); for (const q of qs) { const i = t.findIndex(x => x === q); if (i >= 0) return i; } for (const q of qs) { const i = t.findIndex(x => x.includes(q)); if (i >= 0) return i; } return -1; };
  const aoa = (wb, nome) => { const sh = wb.Sheets[nome]; if (!sh || !sh['!ref']) return []; const R = XLSX.utils.sheet_to_json(sh, { header: 1, raw: true, defval: null, blankrows: true }); R.base = XLSX.utils.decode_range(sh['!ref']).s.r + 1; return R; };
  const lin = (R, idx) => (R.base || 1) + idx;
  const achaAba = (wb, ...qs) => wb.SheetNames.find(n => qs.some(q => N(n).includes(q)));
  function detect(wb) { return !!(achaAba(wb, 'CADASTRO PRODUTO') && (achaAba(wb, 'MOVIMENTA') || achaAba(wb, 'ESTOQUE PRINCIPAL'))); }
  function ctMatch(nome) {
    if (!nome || /^[—-]$/.test(String(nome).trim()) || /ESTOQUE|DESCARTE/.test(N(nome))) return { id: '', txt: nome || '' };
    const mk = IMP.marcas(nome); const c = IMP.escolher(IMP.candidatos([nome], Object.assign({ forte: false }, mk, { corin: mk.corin ? true : false }), S.contratos.filter(x => !x.arquivado)), 0.7);
    return c ? { id: c.x.id, txt: '', s: c.s } : { id: '', txt: nome, amb: true };
  }
  function parse(wb, fileName) {
    const issues = [], res = { arquivo: fileName, issues, produtos: [], movs: [], epis: [], uniaoLog: [] };
    const iss = (tipo, aba, ref, detalhe) => issues.push({ tipo, aba, ref, detalhe });
    // base: produtos já cadastrados no sistema (cópias rasas para casamento)
    const pool = S.produtos.map(p => ({ ref: p, id: p.id, codigo: p.codigo || '', nome: p.nome || '', codigosAlt: (p.codigosAlt || []).slice(), existente: true, dados: {}, origens: [] }));
    const novoP = (o, origem) => { const p = Object.assign({ id: 'NP' + pool.length, codigo: '', nome: '', codigosAlt: [], existente: false, dados: {}, origens: [] }, o); p.origens.push(origem); pool.push(p); return p; };
    const setD = (p, k, v, sobrescreve) => { if (v === null || v === undefined || v === '') return; if (sobrescreve || p.dados[k] === undefined || p.dados[k] === null || p.dados[k] === '') p.dados[k] = v; };
    /* 1) Cadastro de produtos */
    const abaC = achaAba(wb, 'CADASTRO PRODUTO');
    if (abaC) {
      const R = aoa(wb, abaC); const hi = hdrIdx(R, ['CODIGO', 'NOME']); const h = R[hi] || [];
      const c = { cod: colOf(h, 'CODIGO'), nome: colOf(h, 'NOME DO PRODUTO', 'NOME'), cl: colOf(h, 'CLASSE'), un: colOf(h, 'UNIDADE'), min: colOf(h, 'ESTOQUE MINIMO', 'MINIMO'), per: colOf(h, 'PERIODICIDADE'), gar: colOf(h, 'GARANTIA'), vu: colOf(h, 'VALOR UNITARIO', 'VALOR'), forn: colOf(h, 'FORNECEDOR'), st: colOf(h, 'STATUS'), obs: colOf(h, 'OBSERVACOES', 'OBS') };
      R.slice(hi + 1).forEach((r, i) => { if (!r || !r.some(v => v !== null && v !== '')) return;
        const linha = lin(R, hi + 1 + i); const cod = String(r[c.cod] ?? '').trim().toUpperCase(), nome = String(r[c.nome] ?? '').replace(/\s+/g, ' ').trim();
        if (!cod && !nome) return; if (/^TOTAL/.test(N(cod || nome))) return;
        let p = null;
        if (nome) { const m = achar(pool, '', nome); if (m && m.p && m.s >= 0.9) { p = m.p; if (cod && N(p.codigo) !== N(cod) && !p.codigosAlt.includes(cod)) { if (!p.codigo) p.codigo = cod; else p.codigosAlt.push(cod); } res.uniaoLog.push({ aba: abaC, linha, txt: `"${nome}"${cod ? ' (' + cod + ')' : ''} unido a "${p.nome}"${p.codigo ? ' (' + p.codigo + ')' : ''}` }); } }
        if (!p && !nome && cod) { p = pool.find(x => !x.existente && N(x.codigo) === N(cod) && !x.nome) || pool.find(x => x.existente && (N(x.codigo) === N(cod) || x.codigosAlt.some(c => N(c) === N(cod))) && x.ref.origem && /Cadastro|Estoque/i.test(x.ref.origem.ref || '')) || pool.find(x => x.existente && N(x.codigo) === N(cod)) || null; }
        if (!p) p = novoP({ codigo: cod, nome }, abaC + ' linha ' + linha); else p.origens.push(abaC + ' linha ' + linha);
        const per = String(r[c.per] ?? '').trim();
        setD(p, 'classe', r[c.cl] ? String(r[c.cl]).trim().toUpperCase() : ''); setD(p, 'unidade', r[c.un] ? String(r[c.un]).trim().toUpperCase() : ''); setD(p, 'minimo', nOrNull(r[c.min])); setD(p, 'periodicidade', per && !/PERIODICIDADE/.test(N(per)) ? per : ''); setD(p, 'garantia', r[c.gar] !== null && r[c.gar] !== undefined ? String(r[c.gar]).trim() : ''); setD(p, 'valorUnit', nOrNull(r[c.vu])); setD(p, 'fornecedor', r[c.forn] ? String(r[c.forn]).trim() : ''); setD(p, 'status', r[c.st] && /INATIV/.test(N(r[c.st])) ? 'Inativo' : ''); setD(p, 'obs', r[c.obs] ? String(r[c.obs]).trim() : '');
        if (!nome) iss('Produto sem nome', abaC, 'linha ' + linha, `${cod}: o nome está vazio no cadastro${''}.`);
      });
      // códigos repetidos com nomes diferentes
      const porCod = {}; pool.filter(p => p.codigo).forEach(p => (porCod[N(p.codigo)] = porCod[N(p.codigo)] || []).push(p));
      Object.values(porCod).filter(a => a.length > 1).forEach(a => iss('Código repetido', abaC, a[0].codigo, `${a[0].codigo} é usado por ${a.length} produtos diferentes: ${a.map(p => '"' + (p.nome || 'sem nome') + '"').join(', ')}. Os produtos foram mantidos separados; corrija o código no cadastro.`));
    }
    /* 2) Estoque principal: completa cadastro e guarda o saldo da planilha (referência para o inventário) */
    const abaE = achaAba(wb, 'ESTOQUE PRINCIPAL');
    if (abaE) {
      const R = aoa(wb, abaE); const hi = hdrIdx(R, ['CODIGO', 'PRODUTO', 'SALDO']); const h = R[hi] || [];
      const c = { cod: colOf(h, 'CODIGO'), nome: colOf(h, 'PRODUTO'), cl: colOf(h, 'CLASSE'), un: colOf(h, 'UN'), ent: colOf(h, 'ENTRADAS'), sai: colOf(h, 'SAIDAS'), saldo: colOf(h, 'SALDO ATUAL', 'SALDO'), min: colOf(h, 'ESTOQUE MINIMO', 'MINIMO'), vu: colOf(h, 'VALOR UNIT') };
      R.slice(hi + 1).forEach((r, i) => { if (!r || !r.some(v => v !== null && v !== '')) return;
        const linha = lin(R, hi + 1 + i); const cod = String(r[c.cod] ?? '').trim().toUpperCase(), nome = String(r[c.nome] ?? '').replace(/\s+/g, ' ').trim(); if (!nome || /^TOTAL|^VALOR TOTAL/.test(N(r[0] || nome))) return;
        let m = achar(pool, cod, nome); let p = m && m.p;
        if (m && m.amb) { iss('Produto ambíguo', abaE, 'linha ' + linha, `"${nome}" (${cod}) parece com mais de um produto: ${m.amb.map(x => '"' + x.nome + '"').join(' e ')}. Criado como produto separado.`); p = null; }
        if (p && !p.nome) { p.nome = nome; const cl = r[c.cl] ? String(r[c.cl]).trim().toUpperCase() : ''; if (cl) p.dados.classe = cl; iss('Nome completado', abaE, 'linha ' + linha, `${cod} estava sem nome no cadastro: recebeu "${nome}" da aba ${abaE}.`); }
        else if (p && cod && N(p.codigo) !== N(cod) && !p.codigosAlt.includes(cod)) { p.codigosAlt.push(cod); res.uniaoLog.push({ aba: abaE, linha, txt: `"${nome}" (${cod}) é o mesmo produto que "${p.nome}" (${p.codigo || 's/ código'})` }); }
        if (!p) { p = novoP({ codigo: cod, nome }, abaE + ' linha ' + linha); const outro = pool.find(x => x !== p && cod && N(x.codigo) === N(cod)); if (outro) iss('Código repetido', abaE, 'linha ' + linha, `${cod} "${nome}" não confere com o cadastro (${cod} = "${outro.nome || 'sem nome'}"). Cadastrado como produto separado com o mesmo código; corrija o código.`); }
        else p.origens.push(abaE + ' linha ' + linha);
        setD(p, 'classe', r[c.cl] ? String(r[c.cl]).trim().toUpperCase() : ''); setD(p, 'unidade', r[c.un] ? String(r[c.un]).trim().toUpperCase() : ''); setD(p, 'minimo', nOrNull(r[c.min])); setD(p, 'valorUnit', nOrNull(r[c.vu]));
        p.saldoPlanilha = nOrNull(r[c.saldo]); p.entPlanilha = nOrNull(r[c.ent]); p.saiPlanilha = nOrNull(r[c.sai]);
      });
    }
    const produtoDe = (cod, desc, aba, linha) => {
      const m = achar(pool, cod, desc);
      if (m && m.p) return m.p;
      if (m && m.amb) iss('Produto ambíguo', aba, 'linha ' + linha, `"${cod ? cod + ' – ' : ''}${desc}" parece com ${m.amb.map(x => '"' + x.nome + '"').join(' e ')}. Vinculado ao primeiro; confira.`);
      if (m && m.amb) return m.amb[0];
      const nome = desc || cod; const p = novoP({ codigo: cod && !pool.some(x => N(x.codigo) === N(cod)) ? cod : '', nome: nome.toUpperCase() === nome ? nome : nome.charAt(0).toUpperCase() + nome.slice(1) }, aba + ' linha ' + linha);
      iss('Produto não cadastrado', aba, 'linha ' + linha, `"${cod ? cod + ' – ' : ''}${desc}" não está no cadastro: criado como produto novo${cod && !p.codigo ? ' (código ' + cod + ' já usado por outro produto)' : ''}.`);
      return p;
    };
    /* 3) Notas fiscais (uma linha por item) */
    const abaN = achaAba(wb, 'NOTAS FISCAIS', 'NOTA FISCAL');
    const nfDocs = new Set();
    if (abaN) {
      const R = aoa(wb, abaN); const hi = hdrIdx(R, ['NF', 'QTD']); const h = R[hi] || [];
      const c = { data: colOf(h, 'DATA NF', 'DATA'), nf: colOf(h, 'N NF', 'NF'), forn: colOf(h, 'FORNECEDOR'), cod: colOf(h, 'CODIGO PRODUTO', 'CODIGO'), desc: colOf(h, 'DESCRICAO'), un: colOf(h, 'UN'), qtd: colOf(h, 'QTD'), vu: colOf(h, 'VALOR UNIT'), tipo: colOf(h, 'TIPO NF', 'TIPO'), dest: colOf(h, 'CONTRATO DEPARTAMENTO', 'CONTRATO', 'DEPARTAMENTO'), obs: colOf(h, 'OBSERVACOES', 'OBS') };
      R.slice(hi + 1).forEach((r, i) => { if (!r || !r.some(v => v !== null && v !== '')) return;
        const linha = lin(R, hi + 1 + i); const qtd = nOrNull(r[c.qtd]); const desc = String(r[c.desc] ?? '').trim(), cod = String(r[c.cod] ?? '').trim().toUpperCase();
        if (/^TOTAL/.test(N(r[0]))) return; if (!qtd || (!desc && !cod)) return;
        const t = N(r[c.tipo]), dest = String(r[c.dest] ?? '').trim();
        const tipo = /DESCARTE/.test(t) || /DESCARTE/.test(N(dest)) ? 'Descarte' : /ENTRADA/.test(t) ? 'Entrada (compra/NF)' : /DEVOLU/.test(t) ? 'Devolução ao estoque' : 'Saída para contrato';
        const p = produtoDe(cod, desc, abaN, linha); const ctm = tipo === 'Saída para contrato' ? ctMatch(dest) : { id: '', txt: /ESTOQUE/.test(N(dest)) ? '' : dest };
        const forn = String(r[c.forn] ?? '').trim(); const doc = String(r[c.nf] ?? '').trim();
        if (doc) nfDocs.add(N(doc) + '|' + p.id);
        res.movs.push({ aba: abaN, linha, data: iso(r[c.data]), tipo, doc, fornecedor: tipo === 'Entrada (compra/NF)' && forn && forn !== '—' ? forn : '', p, txt: (cod ? cod + ' – ' : '') + desc, qtd, valorUnit: nOrNull(r[c.vu]), contratoId: ctm.id, destino: ctm.txt, obs: String(r[c.obs] ?? '').trim(), responsavel: '', colaborador: '' });
        if (!iso(r[c.data])) iss('Data inválida', abaN, 'linha ' + linha, 'NF sem data válida.');
      });
    }
    /* 4) Movimentações */
    const abaM = achaAba(wb, 'MOVIMENTA');
    if (abaM) {
      const R = aoa(wb, abaM); const hi = hdrIdx(R, ['TIPO', 'PRODUTO', 'QTD']); const h = R[hi] || [];
      const c = { data: colOf(h, 'DATA'), doc: colOf(h, 'NF DOC', 'DOC'), tipo: colOf(h, 'TIPO'), prod: colOf(h, 'PRODUTO'), un: colOf(h, 'UN'), qtd: colOf(h, 'QTD'), orig: colOf(h, 'ORIGEM'), dest: colOf(h, 'DESTINO'), resp: colOf(h, 'RESPONSAVEL'), ct: colOf(h, 'CONTRATO'), obs: colOf(h, 'OBSERVACOES', 'OBS') };
      R.slice(hi + 1).forEach((r, i) => { if (!r || !r.some(v => v !== null && v !== '')) return;
        const linha = lin(R, hi + 1 + i); const qtd = nOrNull(r[c.qtd]); const pt = String(r[c.prod] ?? '').trim(); if (!pt || !qtd) return;
        const t = N(r[c.tipo]); const tipo = /ENTRADA/.test(t) ? 'Entrada (compra/NF)' : /DEVOLU/.test(t) ? 'Devolução ao estoque' : /DESCARTE/.test(t) ? 'Descarte' : /TRANSFER/.test(t) ? 'Transferência' : /AJUSTE|PERDA|AVARIA/.test(t) ? 'Ajuste (perda/avaria)' : 'Saída para contrato';
        const { cod, desc } = splitCod(pt); const p = produtoDe(cod, desc, abaM, linha); const doc = String(r[c.doc] ?? '').trim();
        if (tipo === 'Entrada (compra/NF)' && doc && nfDocs.has(N(doc) + '|' + p.id)) { iss('Já lançada pela NF', abaM, 'linha ' + linha, `${doc} (${pt}) já está na aba de Notas Fiscais: não foi lançada de novo.`); return; }
        const ctTxt = String(r[c.ct] ?? '').trim() || String(r[c.dest] ?? '').trim(); const dest = String(r[c.dest] ?? '').trim();
        const ctm = estSinal(tipo) < 0 && tipo !== 'Descarte' ? ctMatch(ctTxt && ctTxt !== '—' ? ctTxt : dest) : { id: '', txt: /ESTOQUE/.test(N(dest)) ? '' : dest };
        const orig = String(r[c.orig] ?? '').trim();
        res.movs.push({ aba: abaM, linha, data: iso(r[c.data]), tipo, doc, fornecedor: tipo === 'Entrada (compra/NF)' ? orig.replace(/^FORNECEDOR\s*/i, '') : '', p, txt: pt, qtd, valorUnit: null, contratoId: ctm.id, destino: ctm.txt, obs: String(r[c.obs] ?? '').trim(), responsavel: String(r[c.resp] ?? '').trim(), colaborador: '' });
        if (!iso(r[c.data])) iss('Data inválida', abaM, 'linha ' + linha, `${pt}: movimentação sem data válida.`);
        if (ctm.amb && ctm.txt) iss('Contrato não identificado', abaM, 'linha ' + linha, `"${ctm.txt}" não corresponde a um único contrato cadastrado: o destino ficou como texto. Vincule ao contrato na movimentação.`);
      });
    }
    // possíveis duplicidades (mesmo produto, tipo e quantidade com até 7 dias e documentos diferentes)
    res.movs.forEach((a, i) => res.movs.slice(i + 1).forEach(b => { if (a.p === b.p && a.tipo === b.tipo && a.qtd === b.qtd && a.aba !== b.aba && a.data && b.data && Math.abs(daysBetween(a.data, b.data)) <= 7 && N(a.doc) !== N(b.doc)) iss('Possível duplicidade', b.aba, 'linha ' + b.linha, `${b.tipo} de ${b.qtd} "${b.txt}" em ${fmtDate(b.data)} parece a mesma de ${a.aba} linha ${a.linha} (${fmtDate(a.data)}). Ambas foram importadas; exclua a repetida se for o caso.`); }));
    /* 5) Controle de EPIs */
    const abaP = achaAba(wb, 'CONTROLE EPI', 'EPIS');
    if (abaP) {
      const R = aoa(wb, abaP); const hi = hdrIdx(R, ['COLABORADOR', 'ENTREGA']); const h = R[hi] || [];
      const c = { col: colOf(h, 'COLABORADOR'), mat: colOf(h, 'MATRICULA'), ct: colOf(h, 'CONTRATO'), epi: colOf(h, 'EPI'), ent: colOf(h, 'DATA ENTREGA', 'ENTREGA'), per: colOf(h, 'PERIODICIDADE'), qtd: colOf(h, 'QTD'), termo: colOf(h, 'ASSINATURA', 'TERMO') };
      R.slice(hi + 1).forEach((r, i) => { if (!r || !r.some(v => v !== null && v !== '')) return;
        const linha = lin(R, hi + 1 + i); const col = String(r[c.col] ?? '').replace(/\s+/g, ' ').trim(); if (!col || ['OK', 'ATENCAO', 'URGENTE', 'VENCIDO'].includes(N(col))) return;
        const et = String(r[c.epi] ?? '').trim(); const { cod, desc } = splitCod(et); const p = et ? produtoDe(cod, desc, abaP, linha) : null;
        const ctm = ctMatch(String(r[c.ct] ?? '').trim());
        if (ctm.amb && ctm.txt) iss('Contrato não identificado', abaP, 'linha ' + linha, `"${ctm.txt}" (${col}) não corresponde a um único contrato: o posto ficou como texto.`);
        const tv = String(r[c.termo] ?? '').trim();
        res.epis.push({ aba: abaP, linha, colaborador: col, matricula: String(r[c.mat] ?? '').trim(), contratoId: ctm.id, posto: ctm.txt, p, txt: et, dataEntrega: iso(r[c.ent]), periodicidadeDias: periodDias(r[c.per]) ?? null, qtd: nOrNull(r[c.qtd]) || 1, termo: /✔|✓|SIM|^S$|^X$|OK|ASSINAD/i.test(tv) });
      });
    }
    res.produtos = pool.filter(p => !p.existente || Object.keys(p.dados).length || p.saldoPlanilha !== undefined || p.codigosAlt.length !== (p.ref.codigosAlt || []).length || (!p.ref.nome && p.nome));
    res.pool = pool;
    return res;
  }
  /* chaves para reimportação sem duplicar */
  const kMov = m => ['EST', m.data, m.tipo, N(m.txt), m.qtd, N(m.doc), N(m.destino || ''), m.contratoId || '', N(m.responsavel || '')].join('|');
  const kEpi = e => ['EPI', N(e.colaborador), N(e.txt), e.dataEntrega].join('|');
  function preview(res) {
    const opts = { movs: true, epis: true, limpar: true }; let tab = 'res';
    const mudaria = p => { const r = p.ref; return Object.entries(p.dados).some(([k, v]) => !has(r[k]) && has(v)) || (!r.nome && p.nome) || (!r.codigo && p.codigo) || p.codigosAlt.some(c => !(r.codigosAlt || []).includes(c) && c !== r.codigo) || (p.saldoPlanilha !== undefined && r.saldoPlanilha !== p.saldoPlanilha); };
    const novos = res.produtos.filter(p => !p.existente), atual = res.produtos.filter(p => p.existente && mudaria(p));
    const keys = new Set(res.movs.map(kMov)); const antigos = S.estmov.filter(m => m.importKey && /^EST\|/.test(m.importKey) && !keys.has(m.importKey));
    const body = () => {
      const T = { res: 'Resumo', prod: `Produtos (${novos.length + atual.length})`, mov: `Movimentações (${res.movs.length})`, epi: `EPIs (${res.epis.length})`, inc: `Inconsistências (${res.issues.length})` };
      let h = `<div class="small muted" style="margin-bottom:8px">Arquivo: <b>${esc(res.arquivo)}</b> · planilha de Gestão de Estoque</div><div class="tabs">${Object.entries(T).map(([k, l]) => `<button data-et="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
      if (tab === 'res') h += `<div class="kpis">${kpiHTML([['Produtos novos', novos.length, 'package-plus', 'var(--verde)'], ['Produtos atualizados', atual.length, 'package-check', 'var(--navy)'], ['Entradas (NF)', res.movs.filter(m => estSinal(m.tipo) > 0).length, 'arrow-down-to-line', 'var(--ok)'], ['Saídas / descartes', res.movs.filter(m => estSinal(m.tipo) < 0).length, 'arrow-up-from-line', 'var(--warn)'], ['Entregas de EPI', res.epis.length, 'hard-hat', 'var(--cinza)'], ['Inconsistências', res.issues.length, 'alert-triangle', res.issues.length ? 'var(--warn)' : 'var(--ok)']])}</div>
        <div class="card" style="margin-top:12px"><b>Para onde vai cada informação</b><ul class="small" style="margin:6px 0 0;padding-left:18px"><li><b>Cadastro Produtos</b> → Estoque › Saldo e produtos (código, classe, unidade, mínimo, periodicidade de troca, garantia, valor, fornecedor). Nomes iguais com códigos diferentes viram um só produto; códigos repetidos com nomes diferentes ficam separados e aparecem nas inconsistências.</li><li><b>Estoque Principal</b> → completa o cadastro (nome, mínimo, valor) e guarda o <b>saldo atual da planilha</b> como referência para o inventário. O saldo do sistema só começa a valer depois do inventário.</li><li><b>Notas Fiscais</b> → Movimentações (entradas por NF e descartes) e Compras e NFs.</li><li><b>Movimentações</b> → Movimentações (saídas para contratos, transferências, descartes). Entradas que já estão na aba de NF não são lançadas de novo.</li><li><b>Controle EPIs</b> → Controle de EPIs (entrega, próxima troca, termo). Não gera nova saída de estoque.</li><li><b>Início e Dashboard</b> são recalculados pelo sistema.</li></ul></div>`;
      if (tab === 'prod') h += `<div class="tw" style="max-height:56vh"><table class="t"><thead><tr><th>Ação</th><th>Código</th><th>Produto</th><th>Classe</th><th>UN</th><th class="num">Mínimo</th><th class="num">Valor</th><th class="num">Saldo planilha</th><th>Origem</th></tr></thead><tbody>${novos.concat(atual).map(p => `<tr><td>${p.existente ? '<span class="tag info">Atualizar</span>' : '<span class="tag ok">Novo</span>'}</td><td>${esc(p.codigo || '—')}${p.codigosAlt.length ? `<div class="small muted">também ${esc(p.codigosAlt.join(', '))}</div>` : ''}</td><td>${esc(p.nome || '(sem nome)')}</td><td class="small">${esc(p.dados.classe || '')}</td><td>${esc(p.dados.unidade || '')}</td><td class="num">${has(p.dados.minimo) ? fmtNum(p.dados.minimo) : '—'}</td><td class="num">${has(p.dados.valorUnit) ? fmtBRL(p.dados.valorUnit) : '—'}</td><td class="num">${has(p.saldoPlanilha) ? fmtNum(p.saldoPlanilha) : '—'}</td><td class="small muted">${esc(p.origens.slice(0, 2).join('; '))}${p.origens.length > 2 ? '…' : ''}</td></tr>`).join('')}</tbody></table></div>${res.uniaoLog.length ? `<details style="margin-top:8px"><summary class="small">Produtos unidos por nome igual ou semelhante (${res.uniaoLog.length})</summary><ul class="small">${res.uniaoLog.map(u => `<li>${esc(u.aba)} linha ${u.linha}: ${esc(u.txt)}</li>`).join('')}</ul></details>` : ''}`;
      if (tab === 'mov') h += `<div class="tw" style="max-height:56vh"><table class="t"><thead><tr><th>Origem</th><th>Data</th><th>Tipo</th><th>Na planilha</th><th>Produto no sistema</th><th class="num">Qtd</th><th>Destino</th><th>Responsável</th></tr></thead><tbody>${res.movs.map(m => `<tr><td class="small">${esc(m.aba)} ${m.linha}</td><td>${fmtDate(m.data)}</td><td class="small">${esc(m.tipo)}</td><td class="small">${esc(m.txt)}</td><td class="small">${esc((m.p.codigo ? m.p.codigo + ' – ' : '') + m.p.nome)}${!m.p.existente && m.p.origens[0] && m.p.origens[0].startsWith(m.aba + ' linha ' + m.linha) ? ' <span class="tag warn">novo</span>' : ''}</td><td class="num">${fmtNum(m.qtd)}</td><td class="small">${m.contratoId ? esc(ctNome(m.contratoId)) : m.destino ? `<span style="color:var(--warn)">${esc(m.destino)}</span>` : '—'}</td><td class="small">${esc(m.responsavel || m.fornecedor || '')}</td></tr>`).join('')}</tbody></table></div>`;
      if (tab === 'epi') h += `<div class="tw" style="max-height:56vh"><table class="t"><thead><tr><th>Colaborador</th><th>Matrícula</th><th>Posto</th><th>Na planilha</th><th>Produto no sistema</th><th>Entrega</th><th class="num">Troca (dias)</th><th>Termo</th></tr></thead><tbody>${res.epis.map(e => `<tr><td>${esc(e.colaborador)}</td><td>${esc(e.matricula)}</td><td class="small">${e.contratoId ? esc(ctNome(e.contratoId)) : `<span style="color:var(--warn)">${esc(e.posto || '—')}</span>`}</td><td class="small">${esc(e.txt)}</td><td class="small">${e.p ? esc((e.p.codigo ? e.p.codigo + ' – ' : '') + e.p.nome) : '—'}</td><td>${fmtDate(e.dataEntrega)}</td><td class="num">${e.periodicidadeDias ?? '—'}</td><td>${e.termo ? 'Assinado' : 'Pendente'}</td></tr>`).join('') || '<tr><td colspan="8" class="muted">Nenhuma entrega.</td></tr>'}</tbody></table></div>`;
      if (tab === 'inc') h += `<div class="tw" style="max-height:56vh"><table class="t"><thead><tr><th>Tipo</th><th>Aba</th><th>Referência</th><th>Detalhe</th></tr></thead><tbody>${res.issues.map(i => `<tr><td>${esc(i.tipo)}</td><td class="small">${esc(i.aba)}</td><td class="small">${esc(i.ref)}</td><td class="small">${esc(i.detalhe)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Nenhuma.</td></tr>'}</tbody></table></div><div class="row" style="margin-top:8px"><button class="btn sm" id="eincx">${icon('file-spreadsheet')} Exportar inconsistências</button></div>`;
      h += `<div class="card" style="margin-top:12px;background:var(--card-2)"><b>Opções</b><label class="row"><input type="checkbox" id="eo1" ${opts.movs ? 'checked' : ''}> Importar movimentações (NFs e movimentações)</label><label class="row"><input type="checkbox" id="eo2" ${opts.epis ? 'checked' : ''}> Importar controle de EPIs</label>${antigos.length ? `<label class="row"><input type="checkbox" id="eo3" ${opts.limpar ? 'checked' : ''}> <span><b>Substituir ${antigos.length} movimentação(ões) de importações anteriores que não estão mais na planilha</b> (linhas corrigidas ou apagadas). Movimentações lançadas no site não são afetadas.</span></label>` : ''}<p class="small muted" style="margin:6px 0 0">Reimportar a planilha não duplica produtos nem movimentações. Produtos já cadastrados recebem apenas os campos vazios.</p></div>`;
      return h;
    };
    const m = modal({ title: 'Prévia da importação — Estoque e Compras', size: 'lg', ic: 'file-search', body: body(), foot: `<button class="btn" data-x>Cancelar</button><button class="btn p" id="eimok">${icon('check')} Confirmar importação</button>` });
    const readOpts = () => { const a = $('#eo1', m.el); if (!a) return; opts.movs = a.checked; opts.epis = $('#eo2', m.el).checked; const c = $('#eo3', m.el); if (c) opts.limpar = c.checked; };
    const bind = () => { $$('[data-et]', m.el).forEach(b => b.onclick = () => { readOpts(); tab = b.dataset.et; m.body.innerHTML = body(); refreshIcons(m.el); bind(); }); const x = $('#eincx', m.el); if (x) x.onclick = () => exportData({ title: 'Inconsistências da importação de estoque', fmt: 'xlsx', cols: [{ l: 'Tipo', k: 'tipo' }, { l: 'Aba', k: 'aba' }, { l: 'Referência', k: 'ref' }, { l: 'Detalhe', k: 'detalhe' }], rows: res.issues, periodo: res.arquivo }); };
    bind(); refreshIcons(m.el);
    $('#eimok', m.el).onclick = async () => {
      readOpts();
      if (!await confirmDlg(`Importar ${novos.length} produto(s) novo(s), atualizar ${atual.length}${opts.movs ? `, ${res.movs.length} movimentação(ões)` : ''}${opts.epis ? ` e ${res.epis.length} entrega(s) de EPI` : ''}?`)) return;
      try { $('#eimok', m.el).disabled = true; const r = await aplicar(res, opts); m.close(); toast(r, 'ok', 9000); go('estoque?tab=saldo'); } catch (e) { console.error(e); toast('Erro na importação: ' + esc(e.message), 'err', 8000); $('#eimok', m.el).disabled = false; }
    };
  }
  async function aplicar(res, opts) {
    const importId = uid(), now = Date.now(); const P = [], idDe = new Map();
    for (const p of res.pool) {
      if (p.existente) {
        const r = p.ref; let mud = false;
        Object.entries(p.dados).forEach(([k, v]) => { if (!has(r[k]) && has(v)) { r[k] = v; mud = true; } });
        if (!r.nome && p.nome) { r.nome = p.nome; mud = true; }
        if (!r.codigo && p.codigo) { r.codigo = p.codigo; mud = true; }
        if (p.codigosAlt.length) { const alt = [...new Set((r.codigosAlt || []).concat(p.codigosAlt))].filter(c => c !== r.codigo); if (alt.length !== (r.codigosAlt || []).length) { r.codigosAlt = alt; mud = true; } }
        if (p.saldoPlanilha !== undefined && r.saldoPlanilha !== p.saldoPlanilha) { r.saldoPlanilha = p.saldoPlanilha; mud = true; }
        if (mud) P.push(r); idDe.set(p, r.id);
      } else {
        const o = Object.assign({ id: uid(), codigo: p.codigo, nome: p.nome || p.codigo, codigosAlt: p.codigosAlt, status: 'Ativo', origem: { arquivo: res.arquivo, ref: p.origens.join('; '), importId }, importKey: 'PROD|' + N(p.codigo) + '|' + N(p.nome) }, p.dados);
        if (!o.status) o.status = 'Ativo'; if (p.saldoPlanilha !== undefined) o.saldoPlanilha = p.saldoPlanilha;
        P.push(o); idDe.set(p, o.id);
      }
    }
    if (P.length) await saveMany('produtos', P, `Produtos de estoque importados/atualizados: ${P.length}`);
    for (const f of new Set(P.map(p => p.fornecedor).filter(Boolean))) await addForn(f);
    let nm = 0, um = 0, ne = 0, rem = 0;
    if (opts.movs) {
      const idx = new Map(S.estmov.filter(m => m.importKey).map(m => [m.importKey, m])); const M = [];
      for (const x of res.movs) {
        const k = kMov(x); const pid = idDe.get(x.p); if (!pid) continue;
        const d = { data: x.data, tipo: x.tipo, doc: x.doc, fornecedor: x.fornecedor, produtoId: pid, qtd: x.qtd, valorUnit: has(x.valorUnit) ? x.valorUnit : ((prod(pid) || {}).valorUnit ?? null), contratoId: x.contratoId, destino: x.destino, responsavel: x.responsavel, colaborador: x.colaborador, obs: x.obs, importKey: k, origem: { arquivo: res.arquivo, ref: x.aba + ' linha ' + x.linha, importId } };
        let m = idx.get(k); if (m) { ['contratoId', 'destino'].forEach(f => { if (m[f] && !d[f]) delete d[f]; }); if (m.contratoId) { d.contratoId = m.contratoId; d.destino = m.destino; } Object.assign(m, d); um++; } else { m = Object.assign({ id: uid() }, d); nm++; idx.set(k, m); }
        M.push(m);
        if (x.fornecedor) await addForn(x.fornecedor); if (x.responsavel) await addResp(x.responsavel);
      }
      if (M.length) await saveMany('estmov', M);
      if (opts.limpar) { const keys = new Set(res.movs.map(kMov)); const velhos = S.estmov.filter(m => m.importKey && /^EST\|/.test(m.importKey) && !keys.has(m.importKey)); for (const v of velhos) await DB.del('estmov', v.id); S.estmov = S.estmov.filter(m => !velhos.includes(m)); rem = velhos.length; }
    }
    if (opts.epis) {
      const idx = new Map(S.epis.filter(e => e.importKey).map(e => [e.importKey, e])); const E = [];
      for (const x of res.epis) {
        const k = kEpi(x); const d = { colaborador: x.colaborador, matricula: x.matricula, posto: x.posto, produtoId: x.p ? idDe.get(x.p) : '', produtoTxt: x.p ? '' : x.txt, dataEntrega: x.dataEntrega, periodicidadeDias: x.periodicidadeDias, qtd: x.qtd, termo: x.termo, importKey: k, origem: { arquivo: res.arquivo, ref: x.aba + ' linha ' + x.linha, importId } };
        let e = idx.get(k); if (e) { if (e.contratoId) delete d.posto; else d.contratoId = x.contratoId; Object.assign(e, d); } else { e = Object.assign({ id: uid(), contratoId: x.contratoId }, d); ne++; }
        E.push(e);
      }
      if (E.length) await saveMany('epis', E);
    }
    const nP = P.filter(p => !res.pool.some(x => x.existente && x.ref === p)).length;
    const resumo = `${nP} produto(s) novo(s), ${P.length - nP} atualizado(s); ${nm} movimentação(ões) nova(s)${um ? `, ${um} atualizada(s)` : ''}${rem ? `, ${rem} antiga(s) substituída(s)` : ''}; ${ne} entrega(s) de EPI`;
    await save('importacoes', { id: importId, ts: now, arquivo: res.arquivo, tipo: 'Estoque', resumo, issues: res.issues }, { desc: 'Importação de estoque: ' + resumo });
    estCalc();
    return 'Importação concluída: ' + resumo + '.' + (res.issues.length ? ` ${res.issues.length} observação(ões) no relatório de inconsistências.` : '') + (S.estmov.some(m => m.tipo === EST_INV) ? '' : ' Próximo passo: faça o inventário inicial.');
  }
  return { detect, parse, preview, sim, achar };
})();
