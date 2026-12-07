// ================= COOK BURGERS: admin abuse parties (only happen during admin abuse), say-to-everyone, bug reports =================
const PARTIES = [
  {id:'disco', n:'DISCO PARTY', info:'Lights flash every color, confetti everywhere'},
  {id:'burgerrain', n:'BURGER RAIN', info:'Burgers fall from the sky. Grab them for coins'},
  {id:'moon', n:'MOON JUMP', info:'Everyone jumps super high'},
  {id:'giant', n:'GIANT MODE', info:'Everyone turns giant'}];
const PARTY = {id:null, end:0, t:0, drops:[], save:null};
function partyNow(){ if (!abuseOn()) return null; if (PARTY.id && Date.now() < PARTY.end) return PARTY.id; const a = NET.abuse; return a && a.party || null; }
function partyStart(id, secs){ PARTY.id = id; PARTY.end = Date.now() + secs*1000; partyIntro(id); cutParty(id); partyWas = '__new'; }
// the drop: screen flash + big title + boom (the "party start" moment)
function partyIntro(id){ const P = PARTIES.find(x => x.id === id); if (!P) return; const e = document.createElement('div'); e.className = 'partyin'; e.innerHTML = `<div class="o">${P.n}</div><small class="o">${esc(P.info)}</small>`; document.body.appendChild(e);
  sfx('bell3', 1); setTimeout(() => sfx('bell2', 1, 1.5), 250); if (W.player) burst(W.player.position.clone().add(new THREE.Vector3(0, 2, 0)), 0xff6af0, 60); setTimeout(() => e.remove(), 3200); }
let partyWas = null;
function partyTick(dt){ const id = partyNow(); PARTY.t += dt;
  if (id !== partyWas){ if (partyWas) partyEnd(partyWas, !!id); if (id && NET.abuse && NET.abuse.party === id && !PARTY.id) partyIntro(id); partyWas = id; }
  if (!id || !W.player) return; const pp = W.player.position;
  if (id === 'disco'){ if (!PARTY.save) PARTY.save = {sun:W.sun.color.getHex(), hemi:W.hemi.color.getHex()}; W.sun.color.setHSL((PARTY.t*.6)%1, .9, .6); W.hemi.color.setHSL((PARTY.t*.6 + .5)%1, .8, .6);
    if ((PARTY.cf = (PARTY.cf || 0) - dt) <= 0){ PARTY.cf = .25; burst(pp.clone().add(new THREE.Vector3((Math.random() - .5)*8, 4 + Math.random()*2, (Math.random() - .5)*8)), new THREE.Color().setHSL(Math.random(), 1, .6).getHex(), 8); } }
  if (id === 'burgerrain'){ if ((PARTY.rt = (PARTY.rt || 0) - dt) <= 0 && PARTY.drops.length < 14){ PARTY.rt = .45; const mb = buildBurger(B[Math.floor(Math.random()*Math.min(B.length, 12))].id, {mini:1, noExtras:1}); mb.scale.setScalar(.5); mb.position.set(pp.x + (Math.random() - .5)*14, pp.y + 12, pp.z + (Math.random() - .5)*14); W.scene.add(mb); PARTY.drops.push(mb); }
    for (let i = PARTY.drops.length - 1; i >= 0; i--){ const d = PARTY.drops[i]; d.position.y = Math.max(pp.y + .3, d.position.y - dt*5); d.rotation.y += dt*3;
      if (Math.hypot(d.position.x - pp.x, d.position.z - pp.z) < 1.3 && d.position.y < pp.y + 2.2){ const got = Math.max(50, ips()*8); S.coins += got; coinTick && coinTick(); sfx('coin', .7); toast('+' + fmt(got) + ' coins', '#ffe23b', 1); burst(d.position.clone(), 0xffe23b, 14); W.scene.remove(d); PARTY.drops.splice(i, 1); }
      else if ((d.userData.life = (d.userData.life || 0) + dt) > 12){ W.scene.remove(d); PARTY.drops.splice(i, 1); } } }
  if (id === 'giant') W.player.scale.setScalar(Math.min(2.2, W.player.scale.x + dt*2));
}
function partyEnd(id, quiet){ if (PARTY.id && Date.now() >= PARTY.end) PARTY.id = null; if (PARTY.save){ W.sun.color.setHex(PARTY.save.sun); W.hemi.color.setHex(PARTY.save.hemi); PARTY.save = null; } PARTY.drops.forEach(d => W.scene.remove(d)); PARTY.drops = []; if (W.player) W.player.scale.setScalar(1); if (!quiet) toast('The party is over!', '#ff6af0', 2.5); }
function partyGrav(){ return partyNow() === 'moon' ? .3 : 1; }
// ---- message to everyone from the owner / admins ----
function showSay(m){ const e = document.createElement('div'); e.className = 'saypop'; e.innerHTML = `<div class="sh o">${m.by ? esc(m.by) + ' SAYS' : 'MESSAGE FROM THE GAME'}</div><div class="st">${esc(m.text)}</div>`; document.body.appendChild(e); sfx('bell3', .9); setTimeout(() => e.classList.add('out'), 7000); setTimeout(() => e.remove(), 7600); }
// ---- bug reports (anyone) ----
PANELS.bug = (b, t) => { t.textContent = 'REPORT A BUG';
  b.innerHTML = `<div class="sub">Found something broken? Tell us what happened and where. No bad words.</div><textarea id="bugT" maxlength="600" rows="6" placeholder="Example: In the zones, a burger runner walked through the wall by the big tree"></textarea><div id="bugE" class="sub" style="color:#ff5a5a"></div><button class="btn o go wide" id="bugGo">SEND</button>`;
  $('#bugGo').onclick = async () => { const tx = $('#bugT').value.trim(); if (tx.length < 5) return $('#bugE').textContent = 'Tell us a little more'; if (badWord(tx)) return $('#bugE').textContent = 'No bad words please';
    if (!NET.base()) return $('#bugE').textContent = 'You need internet to send it';
    $('#bugGo').textContent = 'SENDING...'; let r; try { r = await NET.api('/api/bug', {text:tx, token:S.token, v:VERSION}); } catch(e){ r = {ok:false, err:"Can't reach the server"}; }
    if (!r.ok){ $('#bugGo').textContent = 'SEND'; return $('#bugE').textContent = r.err || 'Try again'; }
    sfx('bell2', .7); b.innerHTML = '<div class="center"><h3 class="o" style="color:#7aff9a">THANK YOU!</h3><div class="sub">The owner reads every report.</div></div>'; }; };
