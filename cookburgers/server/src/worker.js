// ================= COOK BURGERS game server =================
// Hub  = the whole game: names, who is online (friends), requests by username, trades, admin powers, Index counts, leaderboard
// Room = one trading plaza server (max 10 players): positions, emotes, bases, presents
// Duel = one private 2 player duel (+ up to 20 watchers)
import {DurableObject} from 'cloudflare:workers';
import {badWord} from './words.js';

const MAX_ROOM = 10, MAX_WATCH = 20;
const json = (o, s = 200) => new Response(JSON.stringify(o), {status: s, headers: {'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store'}});
const cors = () => new Response(null, {headers: {'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST', 'access-control-allow-headers': 'content-type'}});
const clean = n => String(n || '').trim().replace(/[^A-Za-z0-9_ \[\]\-.]/g, '').slice(0, 16);
const low = n => clean(n).toLowerCase();
const hubOf = env => env.HUB.get(env.HUB.idFromName('hub'));
const toHub = (env, path, body) => hubOf(env).fetch('https://hub' + path, {method: 'POST', body: JSON.stringify(body)}).then(r => r.json()).catch(() => ({ok: false, err: 'Server error'}));
const item = it => it && it.id ? {id: String(it.id).slice(0, 20), lv: Math.max(1, Math.min(5, it.lv | 0 || 1)), mut: it.mut ? String(it.mut).slice(0, 12) : null, k: it.k, layers: it.layers | 0 || undefined, stage: it.stage | 0 || undefined} : null;
const OWNER_BURGER = 'ownerb'; // only the owner has it. Never traded, bet or given

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname;
    if (req.method === 'OPTIONS') return cors();
    if (p === '/ws/hub') return hubOf(env).fetch(req);
    if (p === '/ws/plaza') { const id = (url.searchParams.get('room') || '1').replace(/\D/g, '').slice(0, 6) || '1'; return env.ROOM.get(env.ROOM.idFromName('plaza-' + id)).fetch(req); }
    if (p === '/ws/duel') { const id = (url.searchParams.get('id') || '').replace(/[^a-z0-9]/g, '').slice(0, 24); if (!id) return json({err: 'no id'}, 400); return env.DUEL.get(env.DUEL.idFromName('duel-' + id)).fetch(req); }
    if (p.startsWith('/api/')) return hubOf(env).fetch(req);
    if (env.FILES) return serveFile(req, env, p);
    return env.ASSETS.fetch(req);
  },
};

// ---------------------------------------------------------------- FILES (link page, game, app) kept in Cloudflare KV storage
const TYPES = {html: 'text/html; charset=utf-8', jpg: 'image/jpeg', png: 'image/png', woff2: 'font/woff2', apk: 'application/vnd.android.package-archive', json: 'application/json', txt: 'text/plain; charset=utf-8'};
async function serveFile(req, env, p) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('no', {status: 405});
  if (p === '/play') return Response.redirect(new URL('/play/', req.url).toString(), 301);
  let key = decodeURIComponent(p).replace(/^\/+/, '');
  if (key === '' || key.endsWith('/')) key += 'index.html';
  if (key.includes('..')) return new Response('Not found', {status: 404});
  const v = await env.FILES.get(key, {type: 'stream', cacheTtl: 300});
  if (!v) return new Response('Not found', {status: 404, headers: {'content-type': 'text/plain'}});
  const ext = key.split('.').pop().toLowerCase();
  const h = {'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': ext === 'html' ? 'no-cache' : 'public, max-age=3600'};
  if (ext === 'apk') h['content-disposition'] = 'attachment; filename="cook-burgers.apk"';
  return new Response(req.method === 'HEAD' ? null : v, {headers: h});
}

// ---------------------------------------------------------------- HUB
export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.env = env; this.rooms = {};
    // phones send "ping" every 20s: answered without waking the server up (saves the free plan)
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      this.roles = (await ctx.storage.get('roles')) || {};      // username -> 'admin' | 'mod'
      this.bans = (await ctx.storage.get('bans')) || {};        // username -> until (0 = forever)
      this.state = (await ctx.storage.get('state')) || {abuse: null, notice: null};
      this.trades = (await ctx.storage.get('trades')) || {};
      this.live = (await ctx.storage.get('live')) || {};        // duelId -> {a, b, w, watch, t}
      this.bugs = (await ctx.storage.get('bugs')) || [];
      this.acc = null;
    });
  }
  ownerUser() { return low(this.env.OWNER_NAME || ''); }
  // ---- accounts: username (never changes) + password + display name (can change). Kept under 'acct:<username>' ----
  async accts() { if (!this.acc) { this.acc = {}; this.tok = {}; const m = await this.ctx.storage.list({prefix: 'acct:'}); for (const [k, v] of m) { this.acc[k.slice(5)] = v; this.tok[v.tok] = k.slice(5); } } return this.acc; }
  saveAcct(u, v) { this.acc[u] = v; this.tok[v.tok] = u; this.ctx.storage.put('acct:' + u, v); }
  async byToken(t) { await this.accts(); const u = this.tok[String(t || '')]; return u ? this.acc[u] : null; }
  async hashPw(pw, salt) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 5000}, k, 256); return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join(''); }
  rid(n = 32) { return [...crypto.getRandomValues(new Uint8Array(n/2))].map(b => b.toString(16).padStart(2, '0')).join(''); }
  checkDisplay(d, owner) { d = clean(d); if (d.length < 3) return 'Display name needs 3 to 16 letters'; if (badWord(d)) return 'No bad words in names (rule 3)'; if (/^\[(dev|admin|mod|owner)\]/i.test(d) && !owner) return 'Only the owner can use [DEV] or admin names (rule 2)'; return null; }
  banLeft(u) { const b = this.bans[u]; if (b === undefined) return 0; if (b === 0) return -1; if (b > Date.now()) return b - Date.now(); delete this.bans[u]; return 0; }
  pub(a) { const owner = a.u === this.ownerUser(); return {ok: true, token: a.tok, user: a.u, display: a.display, owner, rank: owner ? 'owner' : this.roles[a.u] || null, ownerName: this.ownerUser() && this.acc[this.ownerUser()] ? this.acc[this.ownerUser()].display : null, warns: a.warns || 0}; }
  rank(a) { return a.u === this.ownerUser() ? 'owner' : this.roles[a.u] || null; }
  // ---- who is online ----
  socks() { return this.ctx.getWebSockets().map(ws => ({ws, a: ws.deserializeAttachment() || {}})).filter(s => s.a.user); }
  find(name) { const n = low(name); return this.socks().filter(s => s.a.user === n); }
  tell(s, o) { try { s.ws.send(JSON.stringify(o)); } catch (e) {} }
  tellUser(u, o) { const l = this.find(u); l.forEach(s => this.tell(s, o)); return l.length > 0; }
  shoutAll(o) { const m = JSON.stringify(o); for (const s of this.socks()) try { s.ws.send(m); } catch (e) {} }
  setA(ws, patch) { const a = Object.assign(ws.deserializeAttachment() || {}, patch); ws.serializeAttachment(a); return a; }
  async fetch(req) {
    const url = new URL(req.url), p = url.pathname;
    if (p === '/ws/hub') {
      if (req.headers.get('Upgrade') !== 'websocket') return json({err: 'websocket only'}, 400);
      const pair = new WebSocketPair(); this.ctx.acceptWebSocket(pair[1]); return new Response(null, {status: 101, webSocket: pair[0]});
    }
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    await this.accts();
    if (p === '/api/register') {
      const u = low(body.username), pw = String(body.password || '');
      if (!/^[a-z0-9_]{3,16}$/.test(u)) return json({ok: false, err: 'Username: 3 to 16 letters, numbers or _'});
      if (badWord(u)) return json({ok: false, err: 'No bad words in usernames (rule 3)'});
      if (pw.length < 6) return json({ok: false, err: 'Password needs at least 6 letters'});
      if (this.acc[u]) return json({ok: false, err: 'That username is taken'});
      const owner = u === this.ownerUser();
      if (owner && (!this.env.OWNER_CODE || body.devCode !== this.env.OWNER_CODE)) return json({ok: false, err: 'That username belongs to the game owner'});
      if (/^(dev|admin|mod|owner)/.test(u) && !owner) return json({ok: false, err: 'Only the owner can use dev or admin names (rule 2)'});
      const display = clean(body.display || body.username); const de = this.checkDisplay(display, owner); if (de) return json({ok: false, err: de});
      const salt = this.rid(16), a = {u, display, salt, hash: await this.hashPw(pw, salt), tok: this.rid(40), created: Date.now(), time: 0, rich: 0, dw: 0, et: 0, shelf: [], warns: 0, gifts: []};
      this.saveAcct(u, a); return json(this.pub(a));
    }
    if (p === '/api/login') {
      const a = this.acc[low(body.username)]; if (!a || await this.hashPw(String(body.password || ''), a.salt) !== a.hash) return json({ok: false, err: 'Wrong username or password'});
      const bl = this.banLeft(a.u); if (bl) return json({ok: false, err: bl < 0 ? 'This account is banned.' : 'Banned for ' + Math.ceil(bl/60000) + ' more minutes.'});
      return json(Object.assign(this.pub(a), {hasSave: !!(await this.ctx.storage.get('save:' + a.u))}));
    }
    if (p === '/api/whoami') { const a = await this.byToken(body.token); if (!a) return json({ok: false, err: 'Please sign in again'}); const bl = this.banLeft(a.u); if (bl) return json({ok: false, err: bl < 0 ? 'This account is banned.' : 'Banned for ' + Math.ceil(bl/60000) + ' more minutes.', banned: true}); return json(this.pub(a)); }
    if (p === '/api/display') { const a = await this.byToken(body.token); if (!a) return json({ok: false, err: 'Please sign in again'}); const d = clean(body.display), de = this.checkDisplay(d, a.u === this.ownerUser()); if (de) return json({ok: false, err: de}); a.display = d; this.saveAcct(a.u, a); this.find(a.u).forEach(s => this.setA(s.ws, {name: d})); return json(this.pub(a)); }
    if (p === '/api/save') { const a = await this.byToken(body.token); if (!a) return json({ok: false}); const s = String(body.save || ''); if (s.length > 400000) return json({ok: false, err: 'Save too big'}); await this.ctx.storage.put('save:' + a.u, {s, t: Date.now()}); return json({ok: true}); }
    if (p === '/api/load') { const a = await this.byToken(body.token); if (!a) return json({ok: false}); const s = await this.ctx.storage.get('save:' + a.u); return json({ok: true, save: s ? s.s : null, t: s ? s.t : 0}); }
    if (p === '/api/report') {
      const a = await this.byToken(body.token); if (!a) return json({ok: false});
      a.time = Math.max(0, +body.time || 0); a.rich = Math.max(0, +body.rich || 0); a.dw = Math.max(0, +body.dw || 0); a.et = Math.max(0, +body.et || 0); a.seen = Date.now(); a.title = String(body.title || '').slice(0, 30);
      if (Array.isArray(body.shelf)) a.shelf = body.shelf.slice(0, 40).map(x => [String(x[0]).slice(0, 20), x[1] ? String(x[1]).slice(0, 12) : null]);
      this.saveAcct(a.u, a); this.counts = null; return json({ok: true});
    }
    if (p === '/api/bug') { const t = String(body.text || '').trim().slice(0, 600); if (t.length < 5) return json({ok: false, err: 'Tell us a little more'}); if (badWord(t)) return json({ok: false, err: 'No bad words please'});
      const a = await this.byToken(body.token); this.bugs.unshift({t, by: a ? a.display + ' (' + a.u + ')' : 'guest', v: String(body.v || '').slice(0, 12), at: Date.now()}); this.bugs.length = Math.min(this.bugs.length, 300); this.ctx.storage.put('bugs', this.bugs); return json({ok: true}); }
    if (p === '/api/bugs') { const a = await this.byToken(body.token); if (!a || !this.rank(a)) return json({ok: false}); if (body.clear !== undefined){ this.bugs.splice(+body.clear, 1); this.ctx.storage.put('bugs', this.bugs); } return json({ok: true, bugs: this.bugs}); }
    if (p === '/api/index') { if (!this.counts) { const c = {_muts: {}}; for (const v of Object.values(this.acc)) for (const [id, mut] of (v.shelf || [])) { const e = c[id] || (c[id] = {all: 0, muts: {}}); e.all++; const m = mut || '_none'; e.muts[m] = (e.muts[m] || 0) + 1; if (mut) c._muts[mut] = (c._muts[mut] || 0) + 1; } this.counts = c; } return json(this.counts); }
    if (p === '/api/board') { const list = Object.values(this.acc).filter(x => x.u !== this.ownerUser()); const top = k => list.filter(x => x[k] > 0).sort((a, b) => b[k] - a[k]).slice(0, 50).map(x => ({n: x.display, v: x[k], title: x.title}));
      return json({time: top('time'), rich: top('rich'), duels: top('dw'), eternal: top('et')}); }
    if (p === '/api/roomcount') { this.rooms[body.id] = {n: body.n | 0, t: Date.now()}; return json({ok: true}); }
    if (p === '/api/servers') {
      const now = Date.now(), list = [];
      for (const id in this.rooms) { const r = this.rooms[id]; if (now - r.t > 120000) r.n = 0; list.push({id, n: r.n}); }
      for (let i = 1; i <= 3; i++) if (!list.find(r => r.id === String(i))) list.push({id: String(i), n: 0});
      list.sort((a, b) => +a.id - +b.id);
      if (list.every(r => r.n >= MAX_ROOM)) list.push({id: String(Math.max(...list.map(r => +r.id)) + 1), n: 0});
      return json({max: MAX_ROOM, servers: list.filter((r, i) => i < 3 || r.n > 0 || i === list.length - 1), live: this.liveList(), abuse: this.state.abuse, notice: this.state.notice});
    }
    if (p === '/api/duelinfo') { if (body.end) delete this.live[body.id]; else this.live[body.id] = Object.assign(this.live[body.id] || {t: Date.now()}, {a: body.a, b: body.b, w: body.w | 0, watch: !!body.watch}); this.ctx.storage.put('live', this.live); return json({ok: true}); }
    return json({err: 'not found'}, 404);
  }
  liveList() { return Object.entries(this.live).filter(([, d]) => Date.now() - d.t < 3600e3).map(([id, d]) => ({id, a: d.a, b: d.b, w: d.w, watch: d.watch})); }
  async webSocketClose(ws) { const a = ws.deserializeAttachment() || {}; this.dropTrades(a.user); }
  async webSocketError(ws) { this.webSocketClose(ws); }
  dropTrades(u) { if (!u) return; let ch = false; for (const k in this.trades) { const t = this.trades[k]; if (t.a === u || t.b === u) { this.tellUser(t.a === u ? t.b : t.a, {t: 'tradeCancel', why: 'They left'}); delete this.trades[k]; ch = true; } } if (ch) this.ctx.storage.put('trades', this.trades); }
  async webSocketMessage(ws, raw) {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    const me = ws.deserializeAttachment() || {};
    const tell = o => { try { ws.send(JSON.stringify(o)); } catch (e) {} };
    await this.accts();
    if (m.t === 'hello') {
      const a = this.acc[this.tok[String(m.token || '')]]; if (!a) { tell({t: 'nope', err: 'Please sign in again', signin: true}); return; }
      const bl = this.banLeft(a.u); if (bl) { tell({t: 'nope', err: bl < 0 ? 'This account is banned.' : 'Banned for ' + Math.ceil(bl/60000) + ' more minutes.', banned: true}); return; }
      this.setA(ws, {user: a.u, name: a.display, owner: a.u === this.ownerUser(), rank: this.rank(a), room: null, duel: null, reqD: m.reqD !== false, reqT: m.reqT !== false, blocked: (m.blocked || []).slice(0, 200).map(low), title: String(m.title || '').slice(0, 30), friends: (m.friends || []).slice(0, 200).map(low)});
      const gifts = a.gifts || []; if (gifts.length) { a.gifts = []; this.saveAcct(a.u, a); }
      tell(Object.assign(this.pub(a), {t: 'welcome', abuse: this.state.abuse, notice: this.state.notice, gifts}));
      for (const s of this.socks()) if (s.ws !== ws && (s.a.friends || []).includes(a.u)) this.tell(s, {t: 'friendOn', name: a.display, user: a.u});
      return;
    }
    if (!me.user) return;
    const blocked = (target, from) => (target.blocked || []).includes(from);
    switch (m.t) {
      case 'where': this.setA(ws, {room: m.room || null, duel: m.duel || null}); return;
      case 'set': this.setA(ws, {reqD: m.reqD !== false, reqT: m.reqT !== false, blocked: (m.blocked || []).slice(0, 200).map(low), title: String(m.title || '').slice(0, 30), friends: (m.friends || []).slice(0, 200).map(low)}); return;
      case 'status': { const out = {}; for (const n of (m.names || []).slice(0, 200)) { const s = this.find(n)[0], a = this.acc[low(n)]; out[low(n)] = s ? {on: true, name: s.a.name, room: s.a.room, duel: s.a.duel} : {on: false, name: a ? a.display : n}; } tell({t: 'status', map: out}); return; }
      case 'live': tell({t: 'live', duels: this.liveList()}); return;
      // ---------- requests by username (works from any server) ----------
      case 'req': {
        const k = m.k; if (!['duel', 'trade', 'friend'].includes(k)) return; const to = low(m.to);
        if (to === me.user) { tell({t: 'reqFail', err: "That's you!"}); return; }
        if (!this.acc[to]) { tell({t: 'reqFail', err: 'No player with the username ' + clean(m.to)}); return; }
        const s = this.find(to)[0]; if (!s) { tell({t: 'reqFail', err: this.acc[to].display + ' is not online'}); return; }
        if (blocked(s.a, me.user)) { tell({t: 'reqFail', err: s.a.name + ' is not taking requests'}); return; }
        if ((k === 'duel' && !s.a.reqD) || (k === 'trade' && !s.a.reqT)) { tell({t: 'reqFail', err: s.a.name + ' turned ' + k + ' requests OFF'}); return; }
        if (k === 'duel' && s.a.duel) { tell({t: 'reqFail', err: s.a.name + ' is in a duel right now'}); return; }
        const a = this.acc[me.user];
        this.tell(s, {t: 'req', k, from: me.name, user: me.user, dw: a ? a.dw | 0 : 0, title: me.title, rank: me.rank}); tell({t: 'reqSent', k, to: s.a.name}); return;
      }
      case 'ans': {
        const s = this.find(m.to)[0]; if (!s) { tell({t: 'reqFail', err: 'They left'}); return; }
        if (!m.ok) { this.tell(s, {t: 'reqNo', k: m.k, from: me.name}); return; }
        if (m.k === 'friend') { this.tell(s, {t: 'friendYes', name: me.name, user: me.user}); tell({t: 'friendYes', name: s.a.name, user: s.a.user}); return; }
        if (m.k === 'duel') { const id = crypto.randomUUID().replace(/-/g, '').slice(0, 20); this.tell(s, {t: 'duelGo', id, opp: me.name}); tell({t: 'duelGo', id, opp: s.a.name}); return; }
        if (m.k === 'trade') { for (const k in this.trades) { const t = this.trades[k]; if ([t.a, t.b].some(x => x === me.user || x === s.a.user)) delete this.trades[k]; }
          const key = s.a.user + '>' + me.user; this.trades[key] = {a: s.a.user, b: me.user, names: {[s.a.user]: s.a.name, [me.user]: me.name}, offer: {[s.a.user]: [], [me.user]: []}, acc: {}, lock: {}, coins: {}}; this.ctx.storage.put('trades', this.trades); this.tradeState(this.trades[key]); return; }
        return;
      }
      // ---------- trades ----------
      case 'trade': {
        const key = Object.keys(this.trades).find(k => { const t = this.trades[k]; return t.a === me.user || t.b === me.user; }); if (!key) return;
        const t = this.trades[key], mine = me.user, ol = t.a === mine ? t.b : t.a, now = Date.now();
        if (m.k === 'cancel') { delete this.trades[key]; this.tellUser(ol, {t: 'tradeCancel', why: me.name + ' cancelled'}); tell({t: 'tradeCancel', why: 'Cancelled'}); }
        else if (m.k === 'offer') { t.offer[mine] = (m.items || []).slice(0, 4).map(item).filter(x => x && x.id !== OWNER_BURGER); t.coins[mine] = Math.max(0, Math.floor(+m.coins || 0));
          t.acc = {}; t.lock[mine] = t.lock[ol] = now + 2000; this.tradeState(t); }
        else if (m.k === 'accept') { if (now < (t.lock[mine] || 0)) return; t.acc[mine] = true; t.lock[ol] = Math.max(t.lock[ol] || 0, now + 2000); // the other one waits 2 seconds
          const c = t.coins;
          if (t.acc[ol] && (t.offer[mine].length || t.offer[ol].length || c[mine] || c[ol])) { delete this.trades[key];
            tell({t: 'tradeDone', give: t.offer[mine], get: t.offer[ol], giveCoins: c[mine] || 0, getCoins: c[ol] || 0, with: t.names[ol]});
            this.tellUser(ol, {t: 'tradeDone', give: t.offer[ol], get: t.offer[mine], giveCoins: c[ol] || 0, getCoins: c[mine] || 0, with: me.name}); }
          else this.tradeState(t); }
        this.ctx.storage.put('trades', this.trades); return;
      }
      case 'shout': { const now = Date.now(); if (now - (me.lastShout || 0) < 8000) return; const text = String(m.text || '').slice(0, 120); if (badWord(text)) return; this.setA(ws, {lastShout: now}); this.shoutAll({t: 'shout', text, from: me.name}); return; }
      case 'admin': await this.admin(ws, me, m); return;
    }
  }
  tradeState(t) { const now = Date.now(), c = t.coins || {}; for (const [a, b] of [[t.a, t.b], [t.b, t.a]]) this.tellUser(a, {t: 'tradeState', with: t.names[b], mine: t.offer[a], theirs: t.offer[b], myCoins: c[a] || 0, theirCoins: c[b] || 0, acc: {me: !!t.acc[a], them: !!t.acc[b]}, wait: Math.max(0, (t.lock[a] || 0) - now)}); }
  async admin(ws, me, m) {
    const tell = o => { try { ws.send(JSON.stringify(o)); } catch (e) {} };
    const rank = me.rank; if (!rank) { tell({t: 'adminRes', ok: false, msg: 'You are not an admin'}); return; }
    const lvl = {owner: 3, admin: 2, mod: 1}[rank], need = {give: 2, giveall: 3, coins: 2, warn: 1, kick: 1, ban: 2, tempban: 1, unban: 2, abuse: 3, notice: 2, say: 2, party: 3, shutdown: 2, role: 3, list: 1}[m.cmd] || 9;
    if (lvl < need) { tell({t: 'adminRes', ok: false, msg: 'Your rank can\'t do /' + m.cmd}); return; }
    const by = m.hidden ? null : me.name, to = low(m.to), A = this.acc[to];
    const giveTo = (u, g) => { const s = this.find(u); if (s.length) s.forEach(x => this.tell(x, Object.assign({t: 'gift', by}, g))); else { const a = this.acc[u]; if (!a) return false; (a.gifts = a.gifts || []).push(Object.assign({by}, g)); this.saveAcct(u, a); } return true; };
    const gift = {items: (m.items || []).slice(0, 50).map(item).filter(x => x && x.id !== OWNER_BURGER), coins: Math.max(0, +m.coins || 0)};
    const nobody = () => tell({t: 'adminRes', ok: false, msg: 'No player with the username ' + m.to});
    switch (m.cmd) {
      case 'give': case 'coins': { if (!A) return nobody(); giveTo(to, gift); tell({t: 'adminRes', ok: true, msg: 'Gift sent to ' + A.display}); return; }
      case 'giveall': { const done = new Set(); for (const s of this.socks()) if (!done.has(s.a.user)) { done.add(s.a.user); this.tell(s, Object.assign({t: 'gift', by, all: true}, gift)); } tell({t: 'adminRes', ok: true, msg: 'Gift sent to everyone online (' + done.size + ')'}); return; }
      case 'warn': { if (!A) return nobody(); if (to === this.ownerUser()) { tell({t: 'adminRes', ok: false, msg: 'Can\'t warn the owner'}); return; }
        A.warns = (A.warns || 0) + 1; const msg = String(m.msg || 'Follow the rules!').slice(0, 140); this.tellUser(to, {t: 'warn', count: A.warns, msg, by});
        if (A.warns >= 3) { this.tellUser(to, {t: 'kicked', why: '3 warnings = kicked (rules)'}); A.warns = 0; }
        this.saveAcct(to, A); tell({t: 'adminRes', ok: true, msg: A.display + ' warned'}); return; }
      case 'kick': { const ok = this.tellUser(to, {t: 'kicked', why: String(m.msg || 'You got kicked').slice(0, 140), by}); tell({t: 'adminRes', ok, msg: ok ? (A ? A.display : to) + ' kicked' : m.to + ' is not online'}); return; }
      case 'ban': case 'tempban': { if (!A) return nobody(); if (to === this.ownerUser()) { tell({t: 'adminRes', ok: false, msg: 'Can\'t ban the owner'}); return; }
        const mins = Math.max(1, +m.mins || 60); this.bans[to] = m.cmd === 'ban' ? 0 : Date.now() + mins * 60000; this.ctx.storage.put('bans', this.bans);
        this.tellUser(to, {t: 'kicked', why: m.cmd === 'ban' ? 'You are banned' : 'You are banned for ' + mins + ' minutes', ban: true});
        tell({t: 'adminRes', ok: true, msg: A.display + (m.cmd === 'ban' ? ' banned' : ' banned for ' + mins + ' min')}); return; }
      case 'unban': { delete this.bans[to]; this.ctx.storage.put('bans', this.bans); tell({t: 'adminRes', ok: !!A, msg: A ? A.display + ' unbanned' : 'No player with the username ' + m.to}); return; }
      case 'abuse': { const wait = Math.max(0, Math.min(3600, Number.isFinite(+m.wait) && m.wait !== '' && m.wait !== null && m.wait !== undefined ? +m.wait : 60)), len = Math.max(1, Math.min(120, +m.mins || 10)), start = Date.now() + wait * 1000;
        this.state.abuse = m.stop ? null : {start, end: start + len * 60000, by, secret: !!m.secret, party: String(m.party || '').slice(0, 20) || null}; this.ctx.storage.put('state', this.state); this.shoutAll({t: 'abuse', abuse: this.state.abuse}); tell({t: 'adminRes', ok: true, msg: m.stop ? 'Admin abuse stopped' : (m.secret ? 'SECRET ' : '') + 'ADMIN ABUSE in ' + wait + 's for ' + len + ' min'}); return; }
      case 'party': { const ev = String(m.party || '').slice(0, 20); this.shoutAll({t: 'party', party: ev, by, secs: Math.max(10, Math.min(600, +m.secs || 60))}); tell({t: 'adminRes', ok: true, msg: 'Party started: ' + ev}); return; }
      case 'say': { const text = String(m.msg || '').slice(0, 200); if (!text) return; this.shoutAll({t: 'say', text, by: m.hidden ? null : me.name}); tell({t: 'adminRes', ok: true, msg: 'Sent to everyone'}); return; }
      case 'notice': { const mins = Math.max(1, Math.min(60, +m.mins || 5)); this.state.notice = m.stop ? null : {text: String(m.msg || ('Servers restarting in ' + mins + ' min. Your stuff is saved!')).slice(0, 160), until: Date.now() + mins * 60000}; this.ctx.storage.put('state', this.state); this.shoutAll({t: 'notice', notice: this.state.notice}); tell({t: 'adminRes', ok: true, msg: 'Update warning sent'}); return; }
      case 'shutdown': { const id = String(m.room || '').replace(/\D/g, ''); if (!id) return; await this.env.ROOM.get(this.env.ROOM.idFromName('plaza-' + id)).fetch('https://room/shutdown', {method: 'POST'}).catch(() => {}); this.rooms[id] = {n: 0, t: Date.now()}; tell({t: 'adminRes', ok: true, msg: 'Server ' + id + ' shut down'}); return; }
      case 'role': { if (!A) return nobody(); if (!m.role || m.role === 'none') delete this.roles[to]; else if (['admin', 'mod'].includes(m.role)) this.roles[to] = m.role; this.ctx.storage.put('roles', this.roles); this.find(to).forEach(s => { this.setA(s.ws, {rank: this.roles[to] || null}); this.tell(s, {t: 'rank', rank: this.roles[to] || null}); }); tell({t: 'adminRes', ok: true, msg: A.display + ' is now ' + (this.roles[to] || 'a normal player')}); return; }
      case 'list': tell({t: 'adminRes', ok: true, msg: 'Online: ' + [...new Set(this.socks().map(s => s.a.name + ' (' + s.a.user + ')' + (s.a.room ? ' @server ' + s.a.room : s.a.duel ? ' @duel' : '')))].join(', ') + ' | Admins: ' + (Object.entries(this.roles).map(([k, v]) => k + ' ' + v).join(', ') || 'none')}); return;
    }
    tell({t: 'adminRes', ok: false, msg: 'Unknown command /' + m.cmd});
  }
}

// ---------------------------------------------------------------- ROOM (trading plaza)
export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.env = env; this.ps = new Map(); this.presents = []; this.pid = 0; this.tick = null; }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/shutdown') { for (const p of this.ps.values()) { this.send(p, {t: 'shutdown'}); try { p.ws.close(4003, 'shutdown'); } catch (e) {} } this.ps.clear(); return json({ok: true}); }
    if (req.headers.get('Upgrade') !== 'websocket') return json({err: 'websocket only'}, 400);
    this.roomId = (url.searchParams.get('room') || '1').replace(/\D/g, '') || '1';
    const pair = new WebSocketPair(), ws = pair[1]; ws.accept();
    if ([...this.ps.values()].filter(p => p.joined).length >= MAX_ROOM) { ws.send(JSON.stringify({t: 'full'})); ws.close(4001, 'full'); return new Response(null, {status: 101, webSocket: pair[0]}); }
    const id = ++this.pid; const me = {id, ws, joined: false, slot: -1, x: 0, z: 0, lastP: 0};
    this.ps.set(id, me);
    ws.addEventListener('message', e => { if (e.data === 'ping') { try { ws.send('pong'); } catch (er) {} return; } try { this.onMsg(me, JSON.parse(e.data)); } catch (err) {} });
    const bye = () => this.leave(me); ws.addEventListener('close', bye); ws.addEventListener('error', bye);
    if (!this.tick) this.tick = setInterval(() => this.onTick(), 5000);
    return new Response(null, {status: 101, webSocket: pair[0]});
  }
  send(p, o) { try { p.ws.send(JSON.stringify(o)); } catch (e) {} }
  all(o, except) { const s = JSON.stringify(o); for (const p of this.ps.values()) if (p !== except && p.joined) try { p.ws.send(s); } catch (e) {} }
  pub(p) { return {id: p.id, name: p.name, look: p.look, base: p.base, shelf: p.shelf, dw: p.dw, owner: p.owner, rank: p.rank, title: p.title, slot: p.slot, x: p.x, z: p.z, f: p.f || 0, a: p.a || 0}; }
  report() { toHub(this.env, '/api/roomcount', {id: this.roomId, n: [...this.ps.values()].filter(p => p.joined).length}); }
  leave(p) { if (!this.ps.has(p.id)) return; this.ps.delete(p.id); if (p.joined) { this.all({t: 'del', id: p.id}); this.report(); } if (!this.ps.size && this.tick) { clearInterval(this.tick); this.tick = null; } }
  onTick() {
    // AFK: 20 minutes without moving = kicked (warning 1 minute before) so nobody holds a spot
    const now = Date.now(); for (const p of this.ps.values()) { if (!p.joined) continue; const idle = now - (p.active || now); if (idle > 20*60000) { this.send(p, {t: 'afkKick'}); try { p.ws.close(4004, 'afk'); } catch (e) {} } else if (idle > 19*60000 && !p.afkWarned) { p.afkWarned = 1; this.send(p, {t: 'afkWarn'}); } }
    const d = new Date(), xmas = d.getMonth() === 11 && d.getDate() <= 26; // Christmas presents (Dec 1 - Dec 26)
    if (xmas && this.presents.length < 3 && Math.random() < .25) { const a = Math.random() * 6.28, r = 4 + Math.random() * 9, g = {id: ++this.pid, x: Math.cos(a) * r, z: Math.sin(a) * r}; this.presents.push(g); this.all({t: 'present', g}); }
  }
  async onMsg(p, m) {
    if (m.t === 'join') {
      if (p.joined) return;
      const r = await toHub(this.env, '/api/whoami', {token: m.token});
      if (!r.ok) { this.send(p, {t: 'err', err: r.err}); try { p.ws.close(4002, 'name'); } catch (e) {} return; }
      const used = new Set([...this.ps.values()].map(q => q.slot)); let slot = 0; while (used.has(slot)) slot++;
      Object.assign(p, {joined: true, active: Date.now(), name: r.display, user: r.user, look: m.look || {}, base: m.base || {}, shelf: (m.shelf || []).slice(0, 6).map(item), dw: m.dw | 0, owner: r.owner, rank: r.rank, title: String(m.title || '').slice(0, 30), slot});
      this.send(p, {t: 'welcome', you: p.id, slot, players: [...this.ps.values()].filter(q => q.joined && q !== p).map(q => this.pub(q)), presents: this.presents, max: MAX_ROOM, room: this.roomId});
      this.all({t: 'add', p: this.pub(p)}, p); this.report(); return;
    }
    if (!p.joined) return;
    switch (m.t) {
      case 'p': { const now = Date.now(); if (now - p.lastP < 90) return; p.lastP = now; if (Math.abs((+m.x || 0) - p.x) + Math.abs((+m.z || 0) - p.z) > .05){ p.active = now; p.afkWarned = 0; } p.x = +m.x || 0; p.z = +m.z || 0; p.f = +m.f || 0; p.a = m.a | 0;
        const s = JSON.stringify({t: 'p', id: p.id, x: p.x, z: p.z, y: +m.y || 0, f: p.f, a: p.a}); for (const q of this.ps.values()) if (q !== p && q.joined) try { q.ws.send(s); } catch (e) {} return; }
      case 'act': p.active = Date.now(); p.afkWarned = 0; if (['emote', 'emoji', 'jump', 'snow'].includes(m.k)) this.all({t: 'act', id: p.id, k: m.k, v: String(m.v || '').slice(0, 40)}, p); return;
      case 'look': Object.assign(p, {look: m.look || p.look, base: m.base || p.base, shelf: (m.shelf || p.shelf).slice(0, 6).map(item), title: String(m.title || p.title || '').slice(0, 30), dw: m.dw | 0 || p.dw, name: p.name}); this.all({t: 'look', p: this.pub(p)}, p); return;
      case 'gift': { const i = this.presents.findIndex(g => g.id === m.id); if (i < 0) return; const g = this.presents[i]; if (Math.hypot(p.x - g.x, p.z - g.z) > 4) return; this.presents.splice(i, 1);
        const r = Math.random(), reward = r < .05 ? {k: 'burger'} : r < .4 ? {k: 'ing', n: 2} : {k: 'coins', mins: 3 + Math.floor(Math.random() * 6)};
        this.send(p, {t: 'giftGot', id: g.id, reward}); this.all({t: 'giftGone', id: g.id, by: p.name}, p); return; }
    }
  }
}

// ---------------------------------------------------------------- DUEL (private 2 player server + watchers)
const ROUND = 180, WIN = 3, BACK = 30;
const BASE_X = 14; // side 0 base at x -14, side 1 at x +14
export class Duel extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.env = env; this.pl = [null, null]; this.watchers = new Set(); this.phase = 'wait'; this.mode = 'b'; this.bet = [null, null]; this.acc = [false, false]; this.lock = [0, 0]; this.score = [0, 0]; this.carry = [-1, -1]; this.timer = null; this.away = [null, null]; this.rem = [false, false]; this.allowWatch = [true, true]; this.id = ''; }
  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return json({err: 'websocket only'}, 400);
    const url = new URL(req.url), tok = String(url.searchParams.get('tok') || '').slice(0, 40), name = clean(url.searchParams.get('name'));
    this.id = (url.searchParams.get('id') || '').replace(/[^a-z0-9]/g, '');
    const pair = new WebSocketPair(), ws = pair[1]; ws.accept();
    const ping = e => { if (e.data === 'ping') { try { ws.send('pong'); } catch (er) {} return true; } return false; };
    // watcher (can't touch anything)
    if (url.searchParams.get('watch')) {
      if (this.phase !== 'play' || this.watchers.size >= MAX_WATCH || !(this.allowWatch[0] && this.allowWatch[1])) { ws.send(JSON.stringify({t: 'end', why: this.phase !== 'play' ? 'This duel is not live' : this.watchers.size >= MAX_WATCH ? 'Too many people watching (max 20)' : 'They turned watching OFF'})); ws.close(); return new Response(null, {status: 101, webSocket: pair[0]}); }
      const w = {ws}; this.watchers.add(w); ws.addEventListener('message', ping);
      const bye = () => { if (this.watchers.delete(w)) this.watchCount(); }; ws.addEventListener('close', bye); ws.addEventListener('error', bye);
      ws.send(JSON.stringify({t: 'watchStart', mode: this.mode, bets: this.bet, names: this.pl.map(q => q && q.name), looks: this.pl.map(q => q && q.look), titles: this.pl.map(q => q && q.title), score: this.score, carry: this.carry, pos: this.pl.map(q => q ? {x: q.x, z: q.z, f: q.f} : null), left: this.live ? Math.max(0, (this.roundEnd - Date.now()) / 1000) : ROUND}));
      this.watchCount(); return new Response(null, {status: 101, webSocket: pair[0]});
    }
    let side = this.pl.findIndex(p => p && p.tok === tok); if (side < 0) side = [0, 1].find(i => !this.pl[i] && !(this.away[i] && this.away[i].tok !== tok));
    if (side === undefined || side < 0 || this.phase === 'over' && !this.rem.some(Boolean)) { ws.send(JSON.stringify({t: 'end', why: 'This duel is closed'})); ws.close(); return new Response(null, {status: 101, webSocket: pair[0]}); }
    const old = this.pl[side]; if (old) try { old.ws.close(); } catch (e) {}
    const back = this.away[side] && this.away[side].tok === tok; if (back) { clearTimeout(this.away[side].timer); this.away[side] = null; }
    const me = {side, ws, tok, name, x: side ? BASE_X - 3 : -BASE_X + 3, z: 0, f: 0, stun: 0, mustard: 0, lastSquirt: 0, lastSwing: 0};
    this.pl[side] = me; this.allowWatch[side] = url.searchParams.get('allow') !== '0';
    ws.addEventListener('message', e => { if (ping(e)) return; try { this.onMsg(me, JSON.parse(e.data)); } catch (err) {} });
    const bye = () => this.gone(me); ws.addEventListener('close', bye); ws.addEventListener('error', bye);
    this.send(me, {t: 'hello', side, phase: this.phase});
    if (back) { this.send(me, {t: 'resume', mode: this.mode, bets: this.bet, names: this.pl.map(q => q && q.name), looks: this.pl.map(q => q && q.look), score: this.score, carry: this.carry, live: this.live}); this.send(this.pl[1 - side], {t: 'oppBack'}); if (this.pausedLeft) { this.resumeRound(); } }
    else if (this.pl[0] && this.pl[1] && this.phase === 'wait') { this.phase = 'setup'; this.state(); }
    else if (this.phase === 'wait') setTimeout(() => { if (this.phase === 'wait') { this.all({t: 'end', why: 'The other player did not come'}); this.phase = 'over'; } }, 25000);
    return new Response(null, {status: 101, webSocket: pair[0]});
  }
  send(p, o) { if (p) try { p.ws.send(JSON.stringify(o)); } catch (e) {} }
  all(o, noWatch) { const s = JSON.stringify(o); this.pl.forEach(p => { if (p) try { p.ws.send(s); } catch (e) {} }); if (!noWatch) for (const w of this.watchers) try { w.ws.send(s); } catch (e) {} }
  watchCount() { this.all({t: 'watchers', n: this.watchers.size}); this.info(); }
  info(end) { if (!this.id) return; toHub(this.env, '/api/duelinfo', end ? {id: this.id, end: 1} : {id: this.id, a: this.pl[0] && this.pl[0].name, b: this.pl[1] && this.pl[1].name, w: this.watchers.size, watch: this.allowWatch[0] && this.allowWatch[1]}); }
  state() { const now = Date.now(); this.pl.forEach((p, i) => { if (!p) return; const o = this.pl[1 - i];
    this.send(p, {t: 'setup', mode: this.mode, myBet: this.bet[i], theirBet: this.bet[1 - i], acc: {me: this.acc[i], them: this.acc[1 - i]}, wait: Math.max(0, this.lock[i] - now), opp: o ? o.name : ''}); }); }
  gone(p) {
    if (this.pl[p.side] !== p) return; this.pl[p.side] = null; const o = this.pl[1 - p.side];
    if (this.phase === 'play') {
      // internet off? 30 seconds to come back, then you lose
      this.pauseRound(); this.send(o, {t: 'oppAway', secs: BACK});
      this.away[p.side] = {tok: p.tok, timer: setTimeout(() => { this.away[p.side] = null; this.finish(1 - p.side, 'left'); }, BACK * 1000)};
    } else if (this.phase === 'setup' || this.phase === 'wait') { this.phase = 'over'; this.send(o, {t: 'end', why: (p.name || 'They') + ' left'}); }
    else if (this.phase === 'over') { this.rem[p.side] = false; this.send(o, {t: 'remNo', why: (p.name || 'They') + ' left'}); }
  }
  onMsg(p, m) {
    const i = p.side, o = this.pl[1 - i], now = Date.now();
    if (m.t === 'look'){ p.look = m.look || {}; p.title = String(m.title || '').slice(0, 30); const s = {t: 'look', side: i, look: p.look, name: p.name, title: p.title}; this.send(o, s); for (const w of this.watchers) try { w.ws.send(JSON.stringify(s)); } catch (e) {} return; }
    if (this.phase === 'setup') {
      if (m.t === 'decline') { this.phase = 'over'; this.send(o, {t: 'end', why: p.name + ' said DECLINE'}); this.send(p, {t: 'end', why: 'You declined'}); return; }
      if (m.t === 'mode' && (m.m === 'b' || m.m === 'bm')) { this.mode = m.m; this.acc = [false, false]; this.lock = [now + 2000, now + 2000]; this.state(); return; }
      if (m.t === 'bet') { const it = item(m.item); if (!it || it.id === OWNER_BURGER) return; this.bet[i] = it; this.acc = [false, false]; this.lock = [now + 2000, now + 2000]; this.state(); return; }
      if (m.t === 'accept') { if (now < this.lock[i] || !this.bet[i]) return; this.acc[i] = true; this.lock[1 - i] = Math.max(this.lock[1 - i], now + 2000); // the other one waits 2 seconds
        if (this.acc[0] && this.acc[1] && this.bet[0] && this.bet[1]) { this.phase = 'play'; this.score = [0, 0]; this.faceoff = true; this.all({t: 'start', mode: this.mode, bets: this.bet, names: this.pl.map(q => q && q.name)}); this.info(); this.newRound(); }
        else this.state(); return; }
      return;
    }
    if (this.phase === 'over') { if (m.t === 'rematch') { this.rem[i] = true; this.send(o, {t: 'remAsk', name: p.name}); if (this.rem[0] && this.rem[1]) { this.rem = [false, false]; this.phase = 'setup'; this.bet = [null, null]; this.acc = [false, false]; this.carry = [-1, -1]; this.state(); } } return; }
    if (this.phase !== 'play') return;
    if (m.t === 'leave') { this.finish(1 - i, 'gave up'); return; }
    if (m.t === 'p') { p.x = +m.x || 0; p.z = +m.z || 0; p.f = +m.f || 0; const s = JSON.stringify({t: 'p', side: i, x: p.x, z: p.z, y: +m.y || 0, f: p.f, a: m.a | 0}); if (o) try { o.ws.send(s); } catch (e) {} for (const w of this.watchers) try { w.ws.send(s); } catch (e) {}
      if (this.carry[1 - i] === i && this.live && Math.hypot(p.x - (i ? BASE_X : -BASE_X), p.z) < 2.4) this.point(i);
      return; }
    if (!this.live || !o) return;
    if (m.t === 'grab') { const bx = (1 - i) ? BASE_X : -BASE_X; if (this.carry[1 - i] < 0 && now > p.stun && now > p.mustard && Math.hypot(p.x - bx, p.z) < 2.6) { this.carry[1 - i] = i; this.all({t: 'carry', who: i, carry: this.carry}); } return; }
    if (m.t === 'swing') { if (now - p.lastSwing < 420 || now < p.stun || now < p.mustard) return; p.lastSwing = now; this.all({t: 'swing', side: i});
      const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz), dot = d > 0 ? (dx * Math.sin(p.f) + dz * Math.cos(p.f)) / d : 1;
      if (d < 2.8 && dot > 0) { o.stun = now + 500; const hit = {t: 'hit', to: 1 - i, kx: d ? dx / d : 0, kz: d ? dz / d : 0};
        const c = this.carry.indexOf(1 - i); if (c >= 0) { this.carry[c] = -1; hit.drop = c; } hit.carry = this.carry; this.all(hit); }
      return; }
    if (m.t === 'squirt' && this.mode === 'bm') { if (now - p.lastSquirt < 3500 || now < p.stun || now < p.mustard) return; p.lastSquirt = now;
      const dir = +m.d || 0, sx = p.x, sz = p.z; this.all({t: 'squirt', by: i, x: sx, z: sz, d: dir});
      const vx = Math.sin(dir), vz = Math.cos(dir), along = (o.x - sx) * vx + (o.z - sz) * vz;
      if (along > 0 && along < 15.4) setTimeout(() => { const t2 = this.pl[1 - i]; if (!this.live || !t2) return; const a2 = (t2.x - sx) * vx + (t2.z - sz) * vz, side2 = Math.abs((t2.x - sx) * vz - (t2.z - sz) * vx);
        if (a2 > -.5 && a2 < 16 && side2 < 1.1) { t2.mustard = Date.now() + 2500; const c = this.carry.indexOf(t2.side); const msg = {t: 'mustard', to: t2.side, dur: 2.5}; if (c >= 0) { this.carry[c] = -1; msg.drop = c; } msg.carry = this.carry; this.all(msg); } }, along / 14 * 1000);
      return; }
  }
  newRound() {
    this.live = false; this.carry = [-1, -1]; this.pausedLeft = 0; this.pl.forEach(p => { if (p) { p.stun = 0; p.mustard = 0; } });
    const face = !!this.faceoff; this.faceoff = false;  // first round of a match: 3.5s more for the face-off cutscene
    this.all({t: 'round', score: this.score, n: this.score[0] + this.score[1] + 1, time: ROUND, face: face ? 1 : 0});
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { if (this.phase !== 'play') return; this.startClock(ROUND); }, face ? 7000 : 3500);
  }
  startClock(secs) { this.live = true; this.roundEnd = Date.now() + secs * 1000; this.all({t: 'go', time: secs}); clearTimeout(this.timer); this.timer = setTimeout(() => { if (this.phase === 'play' && this.live) { this.all({t: 'timeup', score: this.score}); this.newRound(); } }, secs * 1000); }
  pauseRound() { if (!this.live) return; this.pausedLeft = Math.max(1, (this.roundEnd - Date.now()) / 1000); this.live = false; clearTimeout(this.timer); this.all({t: 'pause'}); }
  resumeRound() { const s = this.pausedLeft; this.pausedLeft = 0; this.all({t: 'round', score: this.score, n: this.score[0] + this.score[1] + 1, time: Math.ceil(s), resume: 1}); this.timer = setTimeout(() => { if (this.phase === 'play') this.startClock(s); }, 3500); }
  point(i) { this.live = false; this.score[i]++; clearTimeout(this.timer); this.all({t: 'point', who: i, score: this.score});
    if (this.score[i] >= WIN) setTimeout(() => this.finish(i, 'score'), 2500); else this.timer = setTimeout(() => this.newRound(), 2500); }
  finish(w, why) { if (this.phase === 'over') return; this.phase = 'over'; this.live = false; clearTimeout(this.timer);
    this.all({t: 'over', winner: w, why, bets: this.bet, score: this.score}); this.info(true);
    for (const x of this.watchers) try { x.ws.close(); } catch (e) {} this.watchers.clear(); }
}
