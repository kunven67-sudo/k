// ================= COOK BURGERS: online (filled in by the online piece) =================
const NET = {on:false, owner:false, counts:null, board:null};
PANELS.servers = (b, t) => { t.textContent = 'PLAY ONLINE'; b.innerHTML = `<div class="center"><h3 class="o" style="color:#b08aff">COMING VERY SOON</h3><div class="sub">The online servers (trading plaza, trades, real duels) are being built right now. This test version is single player.</div><button class="btn o go wide" id="sp">BACK TO SINGLE PLAYER</button></div>`; $('#sp').onclick = closePanel; };
