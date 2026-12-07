// ================= COOK BURGERS: accounts (username + password, display name, sign out, cloud save) =================
// username never changes (it's your login). Display name = what people see, you can change it. Your stuff is saved on our server too,
// so signing in on a new phone brings it all back.
const ACC = {busy:false, saveT:0, lastSent:''};
function acctOn(){ return !!(S.acct && S.acct.token); }
function useAcct(r){ S.acct = {user:r.user, token:r.token}; S.token = r.token; S.name = r.display; S.isOwner = r.owner; S.ownerName = r.ownerName || S.ownerName || ''; }
function nameRule(n){ if (n.length < 3) return 'Display name: at least 3 letters'; if (badWord(n)) return 'No bad words in names'; return ''; }
// ---- the start screen ----
function startScreen(){
  const box = $('#start .box'), err = m => { const e = $('#nameErr'); if (e) e.textContent = m || ''; };
  const online = !!NET.base();
  const welcome = () => { box.innerHTML = `<div class="wb o">WELCOME BACK</div><div class="wn o">${esc(S.name)}</div>${acctOn() ? `<div class="wu">@${esc(S.acct.user)}</div>` : ''}<div id="nameErr" class="o"></div><button id="play" class="btn o go">PLAY</button>${acctOn() ? '<button class="lnk" id="notme">Not you? Sign out</button>' : ''}`;
    const go = e => { if (e) e.preventDefault(); enterGame(); }; $('#play').addEventListener('pointerdown', go); $('#play').addEventListener('click', go);
    if ($('#notme')) $('#notme').onclick = () => { $('#notme').textContent = 'Saving your stuff...'; signOut(); }; };
  const offline = () => { box.innerHTML = `<input id="nameIn" maxlength="16" placeholder="Your name" autocomplete="off" value="${esc(S.name || '')}"><div id="nameErr" class="o"></div><button id="play" class="btn o go">PLAY</button>${online ? '<button class="lnk" id="tryon">Try going online again</button>' : ''}`;
    const go = e => { if (e) e.preventDefault(); const n = cleanName($('#nameIn').value), bad = nameRule(n); if (bad) return err(bad); $('#nameIn').blur(); S.name = n; save(); enterGame(); };
    $('#play').addEventListener('pointerdown', go); $('#play').addEventListener('click', go); $('#nameIn').addEventListener('keydown', e => { if (e.key === 'Enter') go(e); });
    if ($('#tryon')) $('#tryon').onclick = () => form('new'); };
  const form = (tab) => {
    const sug = String(S.name || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 16);
    box.innerHTML = `<div class="atabs"><button class="${tab === 'new' ? 'on' : ''}" data-at="new">NEW ACCOUNT</button><button class="${tab === 'in' ? 'on' : ''}" data-at="in">SIGN IN</button></div>
      <input id="aUser" maxlength="16" placeholder="Username (your login)" autocomplete="username" autocapitalize="none" value="${tab === 'new' ? esc(sug) : ''}">
      <input id="aPass" type="password" maxlength="60" placeholder="Password (6+ letters)" autocomplete="${tab === 'new' ? 'new-password' : 'current-password'}">
      ${tab === 'new' ? `<input id="aDisp" maxlength="16" placeholder="Display name (what people see)" value="${esc(S.name || '')}"><div class="sub">Your username can never change. Your display name can.</div>` : '<div class="sub">Sign in on any phone and all your stuff comes back.</div>'}
      <div id="nameErr" class="o"></div><button id="play" class="btn o go">${tab === 'new' ? 'CREATE + PLAY' : 'SIGN IN'}</button><button class="lnk" id="offl">Play offline</button>`;
    box.querySelectorAll('[data-at]').forEach(x => x.onclick = () => { sfx('click', .5); form(x.dataset.at); });
    $('#offl').onclick = () => offline();
    const go = async e => { if (e) e.preventDefault(); if (ACC.busy) return; audioInit();
      const u = $('#aUser').value.trim().toLowerCase(), p = $('#aPass').value, d = tab === 'new' ? cleanName($('#aDisp').value || u) : '';
      if (!/^[a-z0-9_]{3,16}$/.test(u)) return err('Username: 3 to 16 letters, numbers or _');
      if (tab === 'new' && badWord(u)) return err('No bad words in usernames');
      if (p.length < 6) return err('Password needs at least 6 letters');
      if (tab === 'new'){ const bad = nameRule(d); if (bad) return err(bad); }
      ACC.busy = true; err(''); $('#play').textContent = 'WAIT...';
      let r; try { r = await NET.api(tab === 'new' ? '/api/register' : '/api/login', {username:u, password:p, display:d, devCode:S.devCode}); } catch(x){ r = {ok:false, err:"Can't reach the server. Check your internet or play offline."}; }
      ACC.busy = false; if (!r.ok){ sfx('bonk2', .4); $('#play').textContent = tab === 'new' ? 'CREATE + PLAY' : 'SIGN IN'; return err(r.err || 'Something went wrong'); }
      useAcct(r); if (r.hasSave) await cloudLoad(true); save(); cloudSave(true); sfx('bell2', .7); enterGame(); };
    $('#play').addEventListener('click', go); box.querySelectorAll('input').forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') go(e); }));
  };
  if (!online) return S.name ? welcome() : offline();
  if (acctOn()) return welcome();
  form(S.name ? 'new' : 'new');
}
let gameStarted = false;
function enterGame(){ if (gameStarted) return; gameStarted = true; buildPlayer(); audioInit(); playMusic(homeMusic()); sfx('bell2', .7); $('#start').classList.add('gone');
  if (acctOn()){ acctCheck(); NET.noRetry = false; if (NET.connectHub) NET.connectHub(); }
  setTimeout(() => { $('#start').remove(); if (W.awayMsg) toast(W.awayMsg, '#ffe23b', 5); const go = () => rulesFirst(() => { if (S.tut === 0) tutStart(); else tutShow(); }); if (S.tut === 0 && !S.introSeen) cutIntro(go); else go(); const ev = activeEvent(); if (ev) setTimeout(() => banner(ev.n + '!  Limited burgers, snow + presents'), 1500); }, 500); }
// still signed in? (token can be gone if the account got deleted, or banned)
function acctCheck(){ NET.api('/api/whoami', {token:S.acct.token}).then(r => { if (r.ok){ if (r.display !== S.name){ S.name = r.display; save(); buildPlayer(); } S.isOwner = r.owner; return; }
  if (r.banned){ showBig('BANNED', r.err, '#ff5a5a'); return; } showBig('SIGN IN AGAIN', r.err || 'Please sign in again', '#ff8a8a', () => signOut()); }).catch(() => {}); }
// sign out: send your save to the cloud first, keep a backup on this phone, then clear the phone so the next person starts fresh
async function signOut(){ if (ACC.out) return; ACC.out = true; const user = S.acct && S.acct.user;
  if (acctOn() && NET.base()){ try { await NET.api('/api/save', {token:S.acct.token, save:JSON.stringify(S)}); } catch(e){} }
  try { if (user) localStorage.setItem('cb_backup_' + user, JSON.stringify(S)); } catch(e){}
  const set = S.settings, dev = S.devCode; S = newSave(); S.settings = set; if (dev) S.devCode = dev; save(); location.reload(); }
// ---- cloud save: every 45s while playing + when you leave the app ----
function cloudSave(force){ if (!acctOn() || !NET.base()) return; const s = JSON.stringify(S); if (!force && s === ACC.lastSent) return; ACC.lastSent = s;
  NET.api('/api/save', {token:S.acct.token, save:s}).catch(() => { ACC.lastSent = ''; }); }
async function cloudLoad(ask){ try { const r = await NET.api('/api/load', {token:S.acct.token}); if (!r.ok || !r.save) return;
  const c = JSON.parse(r.save), acct = S.acct, tok = S.token, set = S.settings, dev = S.devCode;
  // keep whichever has more progress (more time played) so a fresh phone never wipes your real save
  if ((c.played || 0) >= (S.played || 0)){ S = Object.assign(newSave(), c); S.acct = acct; S.token = tok; S.settings = Object.assign({}, set, c.settings || {}); if (dev) S.devCode = dev; toast('Your stuff is back!', '#7aff9a', 3); }
} catch(e){} }
setInterval(() => { if (gameStarted) cloudSave(false); }, 45000);
document.addEventListener('visibilitychange', () => { if (document.hidden && gameStarted) cloudSave(true); });
// ---- settings: username (locked), display name, sign out ----
function acctRows(){ if (!acctOn()) return `<div class="srow"><b>NAME</b><input id="sname" maxlength="16" value="${esc(S.name)}"><button class="btn o go" id="sname2">SAVE</button></div>${NET.base() ? '<div class="srow"><b>ACCOUNT</b><button class="btn o go" id="smake">MAKE AN ACCOUNT</button></div>' : ''}`;
  return `<div class="srow"><b>USERNAME</b><span class="locked">@${esc(S.acct.user)}</span></div><div class="srow"><b>DISPLAY NAME</b><input id="sname" maxlength="16" value="${esc(S.name)}"><button class="btn o go" id="sname2">SAVE</button></div><div class="srow"><b>ACCOUNT</b><button class="btn o red" id="sout">SIGN OUT</button></div>`; }
function acctWire(){
  $('#sname2').onclick = async () => { const n = cleanName($('#sname').value), bad = nameRule(n); if (bad) return toast(bad, '#ff8a8a');
    if (!acctOn()){ S.name = n; save(); buildPlayer(); toast('Name saved'); return; }
    let r; try { r = await NET.api('/api/display', {token:S.acct.token, display:n}); } catch(e){ return toast("Can't reach the server", '#ff8a8a'); }
    if (!r.ok) return toast(r.err, '#ff8a8a'); S.name = r.display; save(); buildPlayer(); NET.sendLook && NET.sendLook(); toast('Display name saved'); };
  if ($('#sout')) $('#sout').onclick = () => { if ($('#sout').dataset.sure){ $('#sout').textContent = 'SAVING...'; signOut(); } else { $('#sout').dataset.sure = 1; $('#sout').textContent = 'TAP AGAIN TO SIGN OUT'; } };
  if ($('#smake')) $('#smake').onclick = () => { save(); S.acct = null; location.reload(); };
}
