/* ===================== ACESSO: login por empresa e perfil ===================== */
/* Controle de acesso local (navegador). Protege o uso compartilhado do computador;
   não substitui a autenticação em servidor prevista para a versão corporativa. */
function sha256(str) {
  const s = unescape(encodeURIComponent(str)); const K = sha256.K || (sha256.K = (() => { const k = [], isP = n => { for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; }; for (let n = 2, c = 0; c < 64; n++) if (isP(n)) { k.push((Math.pow(n, 1 / 3) % 1) * 4294967296 | 0); c++; } return k; })());
  let H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const l = s.length, words = []; for (let i = 0; i < l; i++) words[i >> 2] |= s.charCodeAt(i) << (24 - (i % 4) * 8);
  words[l >> 2] |= 0x80 << (24 - (l % 4) * 8); const nb = ((l + 8) >> 6) + 1; words[nb * 16 - 1] = l * 8;
  const r = (x, n) => (x >>> n) | (x << (32 - n)), W = new Array(64);
  for (let b = 0; b < nb; b++) {
    let [a, bb, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      if (i < 16) W[i] = words[b * 16 + i] | 0;
      else { const w15 = W[i - 15], w2 = W[i - 2]; W[i] = (W[i - 16] + (r(w15, 7) ^ r(w15, 18) ^ (w15 >>> 3)) + W[i - 7] + (r(w2, 17) ^ r(w2, 19) ^ (w2 >>> 10))) | 0; }
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
      const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
    }
    H = [H[0] + a, H[1] + bb, H[2] + c, H[3] + d, H[4] + e, H[5] + f, H[6] + g, H[7] + h].map(x => x | 0);
  }
  return H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
function hashSenha(senha, salt) { let h = salt + '|' + senha; for (let i = 0; i < 12000; i++) h = sha256(h + salt); return h; }
const PERFIS = { gerencia: 'Gerência', administrativo: 'Administrativo' };
const ESCOPOS = { Gradual: 'Gradual', Corin: 'Corin', Ambas: 'Gradual e Corin' };
const MOD_ADMIN_PADRAO = ['dashboard', 'contratos', 'receber', 'pagar', 'fluxo', 'faturamento', 'notas', 'prestacao', 'beneficios', 'folha', 'fgts', 'dctf', 'certidoes', 'rescisoes', 'documentos', 'calendario', 'relatorios', 'planos', 'notificacoes'];
const SESS = { perfil: null, escopo: null, ts: 0 };
const acesso = () => { const c = cfg(); c.acesso = c.acesso || {}; const a = c.acesso; if (!a.adminEscopos) a.adminEscopos = ['Gradual', 'Corin', 'Ambas']; if (!a.adminModulos) a.adminModulos = MOD_ADMIN_PADRAO.slice(); if (a.adminExcluir === undefined) a.adminExcluir = false; if (!a.inatividade) a.inatividade = 30; return a; };
const isGer = () => SESS.perfil === 'gerencia';
function can(modulo) { if (!SESS.perfil) return false; if (isGer()) return true; if (modulo === 'excluir') return !!acesso().adminExcluir; if (modulo === 'importacao') return (acesso().adminModulos || []).includes('configuracoes'); return (acesso().adminModulos || []).includes(modulo); }
/* Logomarcas: definidas no cadastro de Empresas; LOGO_PADRAO permite embutir as logos no arquivo */
const LOGO_PADRAO = { Gradual: '', Corin: '' };
const logoGrupo = g => (S.empresas.filter(e => grupoEmp(e) === g).find(e => e.logo) || {}).logo || LOGO_PADRAO[g] || '';
const logosEscopo = k => k === 'Ambas' ? ['Gradual', 'Corin'].map(logoGrupo).filter(Boolean) : [logoGrupo(k)].filter(Boolean);
const grupoEmp = e => e.grupo || (/corin/i.test((e.razaoSocial || '') + ' ' + (e.nomeFantasia || '')) ? 'Corin' : 'Gradual');
function aplicarEscopo() {
  if (!SESS.escopo || SESS.escopo === 'Ambas') { UI.allowed = null; }
  else UI.allowed = S.empresas.filter(e => grupoEmp(e) === SESS.escopo).map(e => e.id);
  if (UI.allowed && UI.allowed.length === 1) UI.empresa = UI.allowed[0];
  else if (UI.empresa && UI.allowed && !UI.allowed.includes(UI.empresa)) UI.empresa = '';
}
const sessSave = () => { try { sessionStorage.setItem('gf360.sess', JSON.stringify(SESS)); } catch (e) { } };
const sessLoad = () => { try { const s = JSON.parse(sessionStorage.getItem('gf360.sess') || 'null'); if (s && s.perfil && Date.now() - s.ts < acesso().inatividade * 60000) Object.assign(SESS, s); } catch (e) { } };
function toque() { if (SESS.perfil) { SESS.ts = Date.now(); sessSave(); } }
let _tentativas = 0, _bloqueio = 0;
function telaLogin(onOk) {
  const a = acesso(); const primeiro = !(a.gerencia && a.gerencia.hash);
  let sel = 'Ambas', per = 'gerencia';
  const ov = document.createElement('div'); ov.id = 'login';
  const draw = () => {
    const escOk = k => per === 'gerencia' || (a.adminEscopos || []).includes(k);
    if (!escOk(sel)) sel = Object.keys(ESCOPOS).find(escOk) || sel;
    ov.innerHTML = `<div class="lg-box"><div class="lg-brand"><div class="logo">360°</div><div><b>GESTÃO FINANCEIRA 360°</b><small>GRADUAL &amp; CORIN</small></div></div>
    ${primeiro ? `<div class="lg-first">${icon('key-round')} <div><b>Primeiro acesso</b><br><span class="small">Defina a senha da <b>Gerência</b>. Depois, em Configurações › Acesso e senhas, a Gerência cadastra a senha do Administrativo.</span></div></div>` : ''}
    <div class="lg-lbl">Empresa</div><div class="lg-emp">${Object.entries(ESCOPOS).map(([k, l]) => `<button type="button" data-esc="${k}" class="${sel === k ? 'on' : ''} e-${k}" title="${esc(l)}" aria-label="${esc(l)}" ${escOk(k) ? '' : 'disabled'}>${(k === 'Ambas' ? logosEscopo(k).length === 2 : logosEscopo(k).length) ? `<span class="lg-logos">${logosEscopo(k).map(src => `<img src="${src}" alt="">`).join('')}</span>` : `<span class="dot"></span>${esc(l)}`}<small>${k === 'Gradual' ? 'Terceirização' : k === 'Corin' ? 'Vigilância e Apoio' : 'Visão consolidada'}</small></button>`).join('')}</div>
    ${primeiro ? '' : `<div class="lg-lbl">Perfil</div><div class="lg-per">${Object.entries(PERFIS).map(([k, l]) => `<button type="button" data-per="${k}" class="${per === k ? 'on' : ''}">${icon(k === 'gerencia' ? 'shield-check' : 'user')} ${l}</button>`).join('')}</div>`}
    <form id="lgf" autocomplete="off"><div class="lg-lbl">${primeiro ? 'Nova senha da Gerência' : 'Senha'}</div><input type="password" id="lgp" autocomplete="${primeiro ? 'new-password' : 'current-password'}" placeholder="${primeiro ? 'Mínimo de 6 caracteres' : 'Digite a senha'}" required>
    ${primeiro ? '<div class="lg-lbl">Confirmar senha</div><input type="password" id="lgp2" autocomplete="new-password" required>' : ''}
    <div id="lgmsg" class="lg-msg"></div><button class="btn p lg-go" type="submit">${icon('log-in')} ${primeiro ? 'Definir senha e entrar' : 'Entrar'}</button></form>
    ${primeiro ? '' : `<button type="button" class="lg-forgot" id="lgfg">Esqueci a senha da Gerência</button>`}
    <p class="lg-note">Acesso controlado neste navegador. Os dados ficam salvos somente neste computador.</p></div>`;
    refreshIcons(ov);
    $$('[data-esc]', ov).forEach(b => b.onclick = () => { sel = b.dataset.esc; draw(); });
    $$('[data-per]', ov).forEach(b => b.onclick = () => { per = b.dataset.per; draw(); });
    const fg = $('#lgfg', ov); if (fg) fg.onclick = esqueci;
    $('#lgf', ov).onsubmit = async ev => {
      ev.preventDefault(); const msg = $('#lgmsg', ov); const p = $('#lgp', ov).value;
      if (Date.now() < _bloqueio) { msg.textContent = `Muitas tentativas. Aguarde ${Math.ceil((_bloqueio - Date.now()) / 1000)} s.`; return; }
      if (primeiro) {
        if (p.length < 6) { msg.textContent = 'A senha deve ter pelo menos 6 caracteres.'; return; }
        if (p !== $('#lgp2', ov).value) { msg.textContent = 'As senhas não conferem.'; return; }
        const salt = uid() + uid(); a.gerencia = { salt, hash: hashSenha(p, salt), definidaEm: Date.now() }; await save('config', cfg(), { nolog: true, silent: true });
        entrar('gerencia', sel, 'Senha da Gerência definida (primeiro acesso)'); return;
      }
      const reg = a[per];
      if (!reg || !reg.hash) { msg.textContent = per === 'administrativo' ? 'A senha do Administrativo ainda não foi cadastrada pela Gerência.' : 'Senha não definida.'; return; }
      msg.textContent = 'Verificando…'; await new Promise(r => setTimeout(r, 30));
      if (hashSenha(p, reg.salt) !== reg.hash) { _tentativas++; if (_tentativas >= 5) { _bloqueio = Date.now() + 30000; _tentativas = 0; } msg.textContent = 'Senha incorreta.'; $('#lgp', ov).select(); return; }
      _tentativas = 0; entrar(per, sel, 'Login');
    };
    setTimeout(() => { const i = $('#lgp', ov); i && i.focus(); }, 30);
  };
  const entrar = async (perfil, escopo, desc) => { Object.assign(SESS, { perfil, escopo, ts: Date.now() }); sessSave(); await audit('Acesso', 'login', '', `${desc}: ${PERFIS[perfil]} · ${ESCOPOS[escopo]}`); ov.remove(); onOk(); };
  const esqueci = async () => {
    const m = modal({ title: 'Esqueci a senha da Gerência', size: 'sm', ic: 'key-round', body: `<p>Por segurança, a senha não pode ser recuperada. A única forma de voltar a acessar é <b>apagar os dados deste navegador</b> e começar de novo, ou restaurar depois um backup (que traz as senhas da época do backup).</p><p class="small">Digite <b>APAGAR</b> para apagar todos os dados locais:</p><input id="fgx" style="width:100%">`, foot: `<button class="btn" data-x>Cancelar</button><button class="btn d" id="fgok">Apagar dados</button>` });
    m.el.style.zIndex = 600;
    $('#fgok', m.el).onclick = async () => { if ($('#fgx', m.el).value !== 'APAGAR') return toast('Digite APAGAR para confirmar.', 'warn'); for (const s of STORES.concat(['files'])) await DB.clear(s); await loadAll(); m.close(); ov.remove(); telaLogin(onOk); };
  };
  document.body.appendChild(ov); draw();
}
function sair(motivo) {
  audit('Acesso', 'login', '', 'Saída' + (motivo ? ' (' + motivo + ')' : '') + ': ' + (PERFIS[SESS.perfil] || ''));
  Object.assign(SESS, { perfil: null, escopo: null, ts: 0 }); try { sessionStorage.removeItem('gf360.sess'); } catch (e) { }
  $$('.ov').forEach(o => o.remove());
  telaLogin(iniciarSessao);
  if (motivo) toast('Sessão encerrada: ' + motivo + '.', 'warn', 5000);
}
function iniciarSessao() {
  aplicarEscopo(); renderShell();
  const h = (location.hash.replace(/^#\/?/, '') || PREF.get('route', 'dashboard'));
  route(can(h.split('?')[0]) ? h : 'dashboard');
  const crit = notificacoes().filter(n => !n.lida && n.nivel === 'err').length; if (crit) setTimeout(() => toast(`${crit} alerta(s) crítico(s) na Central de Notificações.`, 'err', 6000), 600);
}
function acessoView(b) {
  if (!isGer()) { b.innerHTML = '<div class="empty card">Somente a Gerência pode alterar acessos e senhas.</div>'; return; }
  const a = acesso(); const NAVM = NAV.filter(n => n.length > 1);
  b.innerHTML = `<div class="grid g2"><div class="card"><h3>${icon('key-round')} Senhas</h3>
  <div class="fg"><div class="sec">Gerência</div><div class="f w12"><label>Senha atual da Gerência</label><input type="password" id="sg0" autocomplete="current-password"></div><div class="f w6"><label>Nova senha</label><input type="password" id="sg1" autocomplete="new-password"></div><div class="f w6"><label>Confirmar</label><input type="password" id="sg2" autocomplete="new-password"></div><div class="f w12"><button class="btn p" id="sgok">${icon('save')} Alterar senha da Gerência</button></div>
  <div class="sec">Administrativo</div><div class="f w12"><span class="hint">${a.administrativo && a.administrativo.hash ? 'Senha cadastrada em ' + fmtDT(a.administrativo.definidaEm) + '.' : 'Senha ainda não cadastrada — o Administrativo não consegue entrar.'}</span></div><div class="f w6"><label>Nova senha do Administrativo</label><input type="password" id="sa1" autocomplete="new-password"></div><div class="f w6"><label>Confirmar</label><input type="password" id="sa2" autocomplete="new-password"></div><div class="f w12"><div class="row"><button class="btn p" id="saok">${icon('save')} Cadastrar senha do Administrativo</button>${a.administrativo && a.administrativo.hash ? `<button class="btn d" id="sadel">${icon('ban')} Bloquear acesso do Administrativo</button>` : ''}</div></div></div></div>
  <div class="card"><h3>${icon('shield')} Permissões do Administrativo</h3><div class="lg-lbl" style="margin-top:0">Empresas que o Administrativo pode acessar</div>${Object.entries(ESCOPOS).map(([k, l]) => `<label class="row"><input type="checkbox" data-pe="${k}" ${a.adminEscopos.includes(k) ? 'checked' : ''}> ${l}</label>`).join('')}
  <div class="lg-lbl">Módulos liberados</div><div class="grid g2" style="gap:2px 12px">${NAVM.map(n => `<label class="row small"><input type="checkbox" data-pm="${n[0]}" ${a.adminModulos.includes(n[0]) ? 'checked' : ''}> ${n[1]}</label>`).join('')}</div>
  <label class="row" style="margin-top:10px"><input type="checkbox" id="pexc" ${a.adminExcluir ? 'checked' : ''}> Pode excluir registros</label>
  <div class="fg" style="margin-top:10px"><div class="f w6"><label>Encerrar sessão após inatividade (min)</label><input type="number" id="pina" min="5" value="${a.inatividade}"></div></div>
  <button class="btn p" id="pok" style="margin-top:10px">${icon('save')} Salvar permissões</button>
  <p class="small muted">A Gerência tem acesso a todos os módulos e empresas. Configurações › Acesso e senhas é sempre exclusivo da Gerência.</p></div></div>`;
  refreshIcons(b);
  $('#sgok', b).onclick = async () => { const p0 = $('#sg0', b).value, p1 = $('#sg1', b).value; if (hashSenha(p0, a.gerencia.salt) !== a.gerencia.hash) return toast('Senha atual incorreta.', 'err'); if (p1.length < 6) return toast('Nova senha com no mínimo 6 caracteres.', 'warn'); if (p1 !== $('#sg2', b).value) return toast('As senhas não conferem.', 'warn'); const salt = uid() + uid(); a.gerencia = { salt, hash: hashSenha(p1, salt), definidaEm: Date.now() }; await save('config', cfg(), { desc: 'Senha da Gerência alterada' }); toast('Senha da Gerência alterada.', 'ok'); render(); };
  $('#saok', b).onclick = async () => { const p1 = $('#sa1', b).value; if (p1.length < 6) return toast('Senha com no mínimo 6 caracteres.', 'warn'); if (p1 !== $('#sa2', b).value) return toast('As senhas não conferem.', 'warn'); const salt = uid() + uid(); a.administrativo = { salt, hash: hashSenha(p1, salt), definidaEm: Date.now() }; await save('config', cfg(), { desc: 'Senha do Administrativo cadastrada' }); toast('Senha do Administrativo cadastrada.', 'ok'); render(); };
  const sd = $('#sadel', b); if (sd) sd.onclick = async () => { if (!await confirmDlg('Bloquear o acesso do Administrativo? Ele só voltará a entrar quando a Gerência cadastrar uma nova senha.', { danger: true, ok: 'Bloquear' })) return; a.administrativo = null; await save('config', cfg(), { desc: 'Acesso do Administrativo bloqueado' }); render(); };
  $('#pok', b).onclick = async () => { a.adminEscopos = $$('[data-pe]:checked', b).map(x => x.dataset.pe); if (!a.adminEscopos.length) return toast('Marque ao menos uma empresa.', 'warn'); a.adminModulos = $$('[data-pm]:checked', b).map(x => x.dataset.pm); a.adminExcluir = $('#pexc', b).checked; a.inatividade = Math.max(5, +$('#pina', b).value || 30); await save('config', cfg(), { desc: 'Permissões do Administrativo atualizadas' }); toast('Permissões salvas.', 'ok'); };
}
