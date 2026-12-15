/* ===================== BANCO COMPARTILHADO (FIREBASE) =====================
   Com FIREBASE_CONFIG preenchido, todos os usuários leem e gravam os mesmos dados no Firestore.
   - Login: Firebase Authentication (usuário vira <usuario>@gestao360.app; ninguém precisa de e-mail real).
   - Dados: cada tabela (store) fica em poucos documentos "fatia" (d_<store>/s0..sN) com um mapa r.{id: registro}.
     Isso reduz muito as leituras (cota gratuita) e cada registro é gravado isoladamente (FieldPath), sem
     sobrescrever o que outra pessoa gravou em outro registro.
   - Anexos (arquivos) continuam somente no computador de quem enviou (plano gratuito sem Storage).
   As regras de segurança estão em firestore.rules (publicar no console do Firebase). */
const FIREBASE_CONFIG = { // projeto gestao-gradual-corin (a apiKey do Firebase não é secreta; a proteção vem das regras do Firestore)
  apiKey: 'AIzaSyBUvX5EqcNUYHxXeQmcownQlFJJDbqI3r8', authDomain: 'gestao-gradual-corin.firebaseapp.com', projectId: 'gestao-gradual-corin',
  storageBucket: 'gestao-gradual-corin.firebasestorage.app', messagingSenderId: '945317064120', appId: '1:945317064120:web:d98056482f218914dbb34d'
};
const CLOUD = (() => {
  const SDK = 'https://cdn.jsdelivr.net/npm/firebase@10.12.2/';
  const DOMINIO = '@gestao360.app';
  const SHARDS = { pagar: 16, receber: 8, notas: 8, log: 16, estmov: 8, exitens: 8, fgts: 4, prestacoes: 8, controle: 8, documentos: 4, importacoes: 8, medicoes: 4, folha: 4, beneficios: 4, contratos: 4, empresas: 4, excolab: 4, exenc: 4, produtos: 4, epis: 4, config: 1 };
  const nShards = s => SHARDS[s] || 2;
  const hash = str => { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; };
  const shardOf = (s, id) => 's' + (hash(String(id)) % nShards(s));
  const cfgTeste = () => { try { return JSON.parse(localStorage.getItem('gf360.fbcfg.teste') || 'null'); } catch (e) { return null; } };
  const C = { on: false, cfg: null, app: null, auth: null, fs: null, cache: {}, unsub: [], ready: {}, configurado: false, filaT: null, fila: new Map(), erroW: 0, pendente: false };
  C.ativo = () => !!(FIREBASE_CONFIG || cfgTeste());
  C.email = login => String(login || '').toLowerCase() + DOMINIO;
  C.loginDe = email => String(email || '').replace(DOMINIO, '');
  const script = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Falha ao carregar ' + src)); document.head.appendChild(s); });
  /* gravação: Firestore não aceita undefined, chaves vazias nem arrays dentro de arrays */
  const enc = v => { if (v === undefined || typeof v === 'function') return undefined; if (v instanceof Date) return v.toISOString(); if (typeof Blob !== 'undefined' && v instanceof Blob) return null; if (typeof v === 'number' && !isFinite(v)) return null; if (Array.isArray(v)) return v.map(x => Array.isArray(x) ? { _a_: enc(x) } : (enc(x) ?? null)); if (v && typeof v === 'object') { const o = {}; for (const k in v) { if (k === '' || /^__.*__$/.test(k)) continue; const x = enc(v[k]); if (x !== undefined) o[k] = x; } return o; } return v; };
  const dec = v => { if (Array.isArray(v)) return v.map(x => x && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).length === 1 && '_a_' in x ? dec(x._a_) : dec(x)); if (v && typeof v === 'object') { if (typeof v.toDate === 'function') return v.toDate().toISOString(); const o = {}; for (const k in v) o[k] = dec(v[k]); return o; } return v; };
  C.init = async () => {
    C.cfg = FIREBASE_CONFIG || cfgTeste();
    if (!window.firebase) { await script(SDK + 'firebase-app-compat.js'); await script(SDK + 'firebase-auth-compat.js'); await script(SDK + 'firebase-firestore-compat.js'); }
    C.app = firebase.apps.find(a => a.name === '[DEFAULT]') || firebase.initializeApp(C.cfg);
    C.auth = C.app.auth(); C.fs = C.app.firestore();
    try { await C.fs.enablePersistence({ synchronizeTabs: true }); } catch (e) { console.warn('Cache offline do Firestore indisponível:', e.code || e.message); }
    try { await C.auth.setPersistence(firebase.auth.Auth.Persistence.SESSION); } catch (e) { }
    try { const m = await C.fs.doc('meta/publico').get(); C.configurado = m.exists; } catch (e) { console.warn('meta/publico:', e.code || e.message); C.configurado = true; }
    C.on = true;
    window.addEventListener('online', () => C.statusRede()); window.addEventListener('offline', () => C.statusRede());
  };
  C.authPronto = () => new Promise(res => { const u = C.auth.onAuthStateChanged(x => { u(); res(x); }); });
  C.statusRede = () => { const b = $('#memBanner'); if (!b) return; if (navigator.onLine) { b.style.display = 'none'; } else { b.style.display = ''; b.innerHTML = `${icon('wifi-off')} Sem conexão com a internet: as alterações ficam guardadas neste computador e serão enviadas ao banco compartilhado quando a conexão voltar.`; refreshIcons(b); } };
  /* ---------- leitura em tempo real ---------- */
  const rebuild = s => { const out = []; Object.values(C.cache[s] || {}).forEach(m => { for (const k in m) out.push(m[k]); }); return out; };
  let rT = null, rPend = false;
  const podeRender = () => !document.querySelector('.ov') && !document.getElementById('login') && !(document.activeElement && document.activeElement.closest && document.activeElement.closest('#view') && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
  C.remoto = () => { rPend = true; clearTimeout(rT); rT = setTimeout(function tenta() { if (!rPend || !SESS.perfil) return; if (!podeRender()) { rT = setTimeout(tenta, 1500); return; } rPend = false; try { typeof estCalc === 'function' && (EST = null); render(); } catch (e) { console.warn(e); } }, 700); };
  C.carregar = () => new Promise((res, rej) => {
    C.parar(); C.cache = {}; C.ready = {};
    const todos = STORES.concat(['__usuarios']); let falta = todos.length, feito = false;
    const ok = s => { if (C.ready[s]) return; C.ready[s] = true; if (--falta === 0 && !feito) { feito = true; res(); } };
    const erro = (s, e) => { console.error('Firestore', s, e); if (!feito) { feito = true; rej(e); } else toast('Falha na sincronização (' + s + '): ' + esc(e.code || e.message), 'err', 8000); };
    STORES.forEach(s => {
      C.unsub.push(C.fs.collection('d_' + s).onSnapshot(snap => {
        const c = C.cache[s] = C.cache[s] || {};
        snap.docChanges().forEach(ch => { if (ch.type === 'removed') delete c[ch.doc.id]; else { const r = (ch.doc.data() || {}).r || {}; const m = {}; for (const k in r) m[k] = dec(r[k]); c[ch.doc.id] = m; } });
        S[s] = rebuild(s);
        if (!C.ready[s]) ok(s); else if (!snap.metadata.hasPendingWrites && snap.docChanges().length) C.remoto();
      }, e => erro(s, e)));
    });
    C.unsub.push(C.fs.collection('usuarios').onSnapshot(snap => { S.usuarios = snap.docs.map(d => Object.assign({ id: d.id }, dec(d.data()))); if (!C.ready.__usuarios) ok('__usuarios'); else { const eu = S.usuarios.find(u => u.id === SESS.userId); if (SESS.perfil && (!eu || !eu.ativo || (eu.perfil === 'gerencia' ? 'gerencia' : 'administrativo') !== SESS.perfil)) sair('seu acesso foi alterado pela Gerência'); else if (!snap.metadata.hasPendingWrites) C.remoto(); } }, e => erro('usuarios', e)));
    setTimeout(() => { if (!feito) { feito = true; rej(new Error('Tempo esgotado ao carregar os dados do banco compartilhado.')); } }, 45000);
  });
  C.parar = () => { C.unsub.forEach(u => { try { u(); } catch (e) { } }); C.unsub = []; };
  /* ---------- escrita (agrupada por fatia; não espera o servidor) ---------- */
  const DEL = {};
  const enfileira = (s, id, v) => { const sh = shardOf(s, id), k = s + '/' + sh; if (!C.fila.has(k)) C.fila.set(k, { s, sh, p: new Map() }); C.fila.get(k).p.set(String(id), v); const c = C.cache[s] = C.cache[s] || {}; const m = c[sh] = c[sh] || {}; if (v === DEL) delete m[id]; else m[id] = v; if (!C.filaT) C.filaT = setTimeout(C.flush, 60); };
  C.flush = () => {
    C.filaT = null; const itens = [...C.fila.values()]; C.fila.clear(); if (!itens.length) return Promise.resolve();
    const FP = firebase.firestore.FieldPath, FV = firebase.firestore.FieldValue; const lotes = [];
    for (let i = 0; i < itens.length; i += 400) lotes.push(itens.slice(i, i + 400));
    return Promise.all(lotes.map(l => { const b = C.fs.batch(); l.forEach(it => { const r = {}, paths = []; it.p.forEach((v, id) => { r[id] = v === DEL ? FV.delete() : enc(v); paths.push(new FP('r', id)); }); b.set(C.fs.collection('d_' + it.s).doc(it.sh), { r }, { mergeFields: paths }); }); return b.commit().catch(e => { C.erroW++; console.error('Gravação no Firestore', e); toast(e.code === 'permission-denied' ? 'Sem permissão para gravar no banco compartilhado (sessão expirada ou usuário desativado). Saia e entre de novo.' : 'Falha ao gravar no banco compartilhado: ' + esc(e.message || e.code), 'err', 9000); }); }));
  };
  const tamanhoAlerta = s => { const c = C.cache[s] || {}; for (const sh in c) { const t = JSON.stringify(c[sh]).length; if (t > 850000) { toast(`A tabela "${s}" está grande demais em uma das partes do banco (${Math.round(t / 1024)} KB de 1 MB). Avise o suporte para aumentar a divisão.`, 'err', 10000); return; } } };
  C.put = (s, o) => { enfileira(s, o.id, JSON.parse(JSON.stringify(o))); tamanhoAlerta(s); return Promise.resolve(); };
  C.bulk = (s, arr) => { arr.forEach(o => enfileira(s, o.id, JSON.parse(JSON.stringify(o)))); tamanhoAlerta(s); return Promise.resolve(); };
  C.del = (s, id) => { enfileira(s, id, DEL); return Promise.resolve(); };
  C.clear = async s => { await C.flush(); const snap = await C.fs.collection('d_' + s).get(); const b = C.fs.batch(); snap.docs.forEach(d => b.delete(d.ref)); await b.commit(); C.cache[s] = {}; };
  C.patchDB = () => {
    const L = { all: DB.all.bind(DB), get: DB.get.bind(DB), put: DB.put.bind(DB), del: DB.del.bind(DB), clear: DB.clear.bind(DB), bulk: DB.bulk.bind(DB) }; DB.local = L; DB.cloud = true;
    DB.all = s => s === 'files' ? L.all(s) : Promise.resolve(S[s] || []);
    DB.get = (s, id) => s === 'files' ? L.get(s, id) : Promise.resolve((S[s] || []).find(x => x.id === id));
    DB.put = (s, o) => s === 'files' ? L.put(s, o) : C.put(s, o);
    DB.bulk = (s, a) => s === 'files' ? L.bulk(s, a) : C.bulk(s, a);
    DB.del = (s, id) => s === 'files' ? L.del(s, id) : C.del(s, id);
    DB.clear = s => s === 'files' ? L.clear(s) : C.clear(s);
  };
  /* ---------- usuários (Firebase Authentication + coleção usuarios) ---------- */
  C.perfilDe = async uid => { const d = await C.fs.doc('usuarios/' + uid).get(); return d.exists ? Object.assign({ id: uid }, dec(d.data())) : null; };
  C.primeiroAcesso = async (nome, login, senha) => {
    const cred = await C.auth.createUserWithEmailAndPassword(C.email(login), senha); const uid = cred.user.uid;
    const b = C.fs.batch(); b.set(C.fs.doc('meta/publico'), { configurado: true, ownerUid: uid, criadoEm: Date.now() });
    b.set(C.fs.doc('usuarios/' + uid), { nome, login, perfil: 'gerencia', ativo: true, escopos: ['Gradual', 'Corin', 'Ambas'], criadoEm: Date.now() }); await b.commit();
    C.configurado = true; return Object.assign({ id: uid }, (await C.perfilDe(uid)));
  };
  C.entrarSenha = async (login, senha) => { const cred = await C.auth.signInWithEmailAndPassword(C.email(login), senha); return cred.user.uid; };
  C.criarConta = async (login, senha) => { const app2 = firebase.apps.find(a => a.name === 'cadastro') || firebase.initializeApp(C.cfg, 'cadastro'); const a2 = app2.auth(); try { await a2.setPersistence(firebase.auth.Auth.Persistence.NONE); } catch (e) { } const cred = await a2.createUserWithEmailAndPassword(C.email(login), senha); const uid = cred.user.uid; await a2.signOut(); return uid; };
  C.salvarPerfil = (u) => { const o = enc(Object.assign({}, u)); delete o.id; delete o.hash; delete o.salt; return C.fs.doc('usuarios/' + u.id).set(o); };
  C.excluirPerfil = id => C.fs.doc('usuarios/' + id).delete();
  C.trocarMinhaSenha = async (atual, nova) => { const u = C.auth.currentUser; const cr = firebase.auth.EmailAuthProvider.credential(u.email, atual); await u.reauthenticateWithCredential(cr); await u.updatePassword(nova); await C.fs.doc('usuarios/' + u.uid).set({ trocarSenha: false, senhaEm: Date.now() }, { merge: true }); };
  C.sairAuth = () => { C.parar(); try { C.flush(); } catch (e) { } return C.auth.signOut().catch(() => { }); };
  C.msgErro = e => ({ 'auth/invalid-credential': 'Usuário ou senha incorretos.', 'auth/wrong-password': 'Usuário ou senha incorretos.', 'auth/user-not-found': 'Usuário ou senha incorretos.', 'auth/invalid-email': 'Usuário inválido (use letras, números e ponto).', 'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos e tente de novo.', 'auth/email-already-in-use': 'Este usuário já existe no Firebase.', 'auth/weak-password': 'Senha fraca: use no mínimo 6 caracteres.', 'auth/network-request-failed': 'Sem conexão com a internet.', 'permission-denied': 'Sem permissão no banco compartilhado. Confira se as regras de segurança foram publicadas no Firebase.' }[e && e.code] || ('Erro: ' + ((e && (e.message || e.code)) || e)));
  /* ---------- envio dos dados deste navegador para a nuvem ---------- */
  C.lerLocal = async () => { const out = {}; let n = 0; for (const s of STORES) { try { out[s] = await DB.local.all(s); } catch (e) { out[s] = []; } n += out[s].length; } return { stores: out, total: n }; };
  /* Configuração vinda de backup ou de outro navegador: mantém o que não existe nela (ex.: configurações de exames,
     criadas depois) e, no banco compartilhado, mantém as permissões de acesso atuais (usuários ficam no Firebase). */
  C.mesclarConfig = cm => {
    if (!cm) return cm; const at = (S.config || []).find(x => x.id === 'main') || {};
    const r = Object.assign({}, at, cm);
    Object.keys(at).forEach(k => { if (at[k] && typeof at[k] === 'object' && !Array.isArray(at[k]) && cm[k] && typeof cm[k] === 'object' && !Array.isArray(cm[k]) && k !== 'acesso') r[k] = Object.assign({}, at[k], cm[k]); });
    if (C.on) { r.acesso = Object.assign({}, cm.acesso || {}, at.acesso || {}); delete r.acesso.usuarios; }
    return r;
  };
  C.enviarLocal = async (dados, progresso) => {
    const i = (dados.stores.config || []).findIndex(c => c.id === 'main'); if (i >= 0) dados.stores.config[i] = C.mesclarConfig(dados.stores.config[i]);
    // tabela vazia neste navegador não apaga o que já está no banco compartilhado
    for (const s of STORES) { const arr = dados.stores[s] || []; progresso && progresso(s); if (!arr.length) continue; await C.clear(s); C.bulk(s, arr); await C.flush(); }
  };
  C.consoleUsuarios = () => C.cfg && C.cfg.projectId ? `https://console.firebase.google.com/project/${C.cfg.projectId}/authentication/users` : 'https://console.firebase.google.com/';
  return C;
})();
