// ================= COOK BURGERS game server =================
// Hub  = names, server list, Index counts, leaderboard (one for the whole game)
// Room = one trading plaza server (max 10 players)
// Duel = one private 2 player duel server
import {DurableObject} from 'cloudflare:workers';

const MAX_ROOM = 10;
const json = (o, s = 200) => new Response(JSON.stringify(o), {status: s, headers: {'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store'}});
const cors = () => new Response(null, {headers: {'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST', 'access-control-allow-headers': 'content-type'}});
const clean = n => String(n || '').trim().replace(/[^A-Za-z0-9_ \[\]\-.]/g, '').slice(0, 16);
const hub = env => env.HUB.get(env.HUB.idFromName('hub'));

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname;
    if (req.method === 'OPTIONS') return cors();
    if (p === '/ws/plaza') { const id = (url.searchParams.get('room') || '1').replace(/\D/g, '').slice(0, 6) || '1'; return env.ROOM.get(env.ROOM.idFromName('plaza-' + id)).fetch(req); }
    if (p === '/ws/duel') { const id = (url.searchParams.get('id') || '').replace(/[^a-z0-9]/g, '').slice(0, 24); if (!id) return json({err: 'no id'}, 400); return env.DUEL.get(env.DUEL.idFromName('duel-' + id)).fetch(req); }
    if (p.startsWith('/api/')) return hub(env).fetch(req);
    if (p === '/' || p === '') return env.ASSETS.fetch(new Request(new URL('/index.html', url), req));
    return env.ASSETS.fetch(req);
  },
};

// ---------------------------------------------------------------- HUB
export class Hub extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.env = env; this.ready = this.load(); this.rooms = {}; }
  async load() {
    this.names = (await this.ctx.storage.get('names')) || {};        // lower name -> token
    this.players = (await this.ctx.storage.get('players')) || {};    // token -> {n, time, rich, dw, et, shelf:[[id,mut]], seen}
    this.counts = null;
  }
  ownerName() { return clean(this.env.OWNER_NAME || ''); }
  isOwnerName(n) { const o = this.ownerName(); return o && n.toLowerCase() === o.toLowerCase(); }
  save() { this.ctx.storage.put('names', this.names); this.ctx.storage.put('players', this.players); }
  recount() {
    const c = {_muts: {}};
    for (const t in this.players) for (const [id, mut] of (this.players[t].shelf || [])) {
      const e = c[id] || (c[id] = {all: 0, muts: {}}); e.all++; const m = mut || '_none'; e.muts[m] = (e.muts[m] || 0) + 1; if (mut) c._muts[mut] = (c._muts[mut] || 0) + 1;
    }
    this.counts = c; return c;
  }
  async fetch(req) {
    await this.ready;
    const url = new URL(req.url), p = url.pathname;
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    // claim a username (and check the owner code)
    if (p === '/api/hello') {
      const name = clean(body.name), tok = String(body.token || '').slice(0, 40);
      if (name.length < 3 || tok.length < 16) return json({ok: false, err: 'Bad name'});
      const owner = !!(this.isOwnerName(name) && this.env.OWNER_CODE && body.devCode === this.env.OWNER_CODE);
      if (this.isOwnerName(name) && !owner) return json({ok: false, err: 'That name belongs to the game owner. Pick another one!'});
      if (/^\[dev\]/i.test(name) && !owner) return json({ok: false, err: 'Only the owner can use [DEV] names'});
      const low = name.toLowerCase(), has = this.names[low];
      if (has && has !== tok) return json({ok: false, err: 'That name is taken. Pick another one!'});
      for (const k in this.names) if (this.names[k] === tok && k !== low) delete this.names[k]; // free your old name
      this.names[low] = tok;
      const pl = this.players[tok] || (this.players[tok] = {n: name, time: 0, rich: 0, dw: 0, et: 0, shelf: []}); pl.n = name; pl.owner = owner; pl.seen = Date.now();
      this.save();
      return json({ok: true, owner, ownerName: this.ownerName() || null});
    }
    // stats + shelf for the leaderboard and the Index counts
    if (p === '/api/report') {
      const tok = String(body.token || ''), pl = this.players[tok]; if (!pl) return json({ok: false});
      pl.time = Math.max(0, +body.time || 0); pl.rich = Math.max(0, +body.rich || 0); pl.dw = Math.max(0, +body.dw || 0); pl.et = Math.max(0, +body.et || 0); pl.seen = Date.now();
      if (Array.isArray(body.shelf)) pl.shelf = body.shelf.slice(0, 40).map(x => [String(x[0]).slice(0, 20), x[1] ? String(x[1]).slice(0, 12) : null]);
      this.counts = null; this.save(); return json({ok: true});
    }
    if (p === '/api/index') return json(this.counts || this.recount());
    if (p === '/api/board') {
      const list = Object.values(this.players).filter(x => !x.owner);
      const top = k => list.filter(x => x[k] > 0).sort((a, b) => b[k] - a[k]).slice(0, 50).map(x => ({n: x.n, v: x[k]}));
      return json({time: top('time'), rich: top('rich'), duels: top('dw'), eternal: top('et')});
    }
    // server list: rooms tell the hub how many people are inside
    if (p === '/api/roomcount') { this.rooms[body.id] = {n: body.n | 0, t: Date.now()}; return json({ok: true}); }
    if (p === '/api/servers') {
      const now = Date.now(); const list = [];
      for (const id in this.rooms) { const r = this.rooms[id]; if (now - r.t > 120000) r.n = 0; list.push({id, n: r.n}); }
      for (let i = 1; i <= 3; i++) if (!list.find(r => r.id === String(i))) list.push({id: String(i), n: 0});
      list.sort((a, b) => +a.id - +b.id);
      // always one server with room for you
      if (list.every(r => r.n >= MAX_ROOM)) list.push({id: String(Math.max(...list.map(r => +r.id)) + 1), n: 0});
      return json({max: MAX_ROOM, servers: list.filter((r, i) => i < 3 || r.n > 0 || i === list.length - 1)});
    }
    return json({err: 'not found'}, 404);
  }
}

// ---------------------------------------------------------------- ROOM (trading plaza)
export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.env = env; this.ps = new Map(); this.trades = new Map(); this.presents = []; this.pid = 0; this.tick = null; }
  async fetch(req) {
    const url = new URL(req.url);
    if (req.headers.get('Upgrade') !== 'websocket') return json({err: 'websocket only'}, 400);
    this.roomId = (url.searchParams.get('room') || '1').replace(/\D/g, '') || '1';
    if (this.ps.size >= MAX_ROOM) { const pair = new WebSocketPair(); pair[1].accept(); pair[1].send(JSON.stringify({t: 'full'})); pair[1].close(4001, 'full'); return new Response(null, {status: 101, webSocket: pair[0]}); }
    const pair = new WebSocketPair(), ws = pair[1]; ws.accept();
    const id = ++this.pid; const me = {id, ws, joined: false, slot: -1, x: 0, z: 0, lastP: 0, dreq: {}};
    this.ps.set(id, me);
    ws.addEventListener('message', e => { try { this.onMsg(me, JSON.parse(e.data)); } catch (err) {} });
    const bye = () => this.leave(me); ws.addEventListener('close', bye); ws.addEventListener('error', bye);
    if (!this.tick) this.tick = setInterval(() => this.onTick(), 5000);
    return new Response(null, {status: 101, webSocket: pair[0]});
  }
  send(p, o) { try { p.ws.send(JSON.stringify(o)); } catch (e) {} }
  all(o, except) { const s = JSON.stringify(o); for (const p of this.ps.values()) if (p !== except && p.joined) try { p.ws.send(s); } catch (e) {} }
  pub(p) { return {id: p.id, name: p.name, look: p.look, base: p.base, shelf: p.shelf, dw: p.dw, owner: p.owner, slot: p.slot, x: p.x, z: p.z, f: p.f || 0, a: p.a || 0}; }
  report() { hub(this.env).fetch('https://hub/api/roomcount', {method: 'POST', body: JSON.stringify({id: this.roomId, n: [...this.ps.values()].filter(p => p.joined).length})}).catch(() => {}); }
  leave(p) {
    if (!this.ps.has(p.id)) return; this.ps.delete(p.id);
    for (const [k, t] of this.trades) if (t.a === p.id || t.b === p.id) { const o = this.ps.get(t.a === p.id ? t.b : t.a); if (o) this.send(o, {t: 'tradeCancel', why: 'left'}); this.trades.delete(k); }
    if (p.joined) { this.all({t: 'del', id: p.id}); this.report(); }
    if (!this.ps.size && this.tick) { clearInterval(this.tick); this.tick = null; }
  }
  onTick() {
    // Christmas presents (Dec 1 - Dec 26)
    const d = new Date(), xmas = d.getMonth() === 11 && d.getDate() <= 26;
    if (xmas && this.presents.length < 3 && Math.random() < .25) {
      const a = Math.random() * 6.28, r = 4 + Math.random() * 10, g = {id: ++this.pid, x: Math.cos(a) * r, z: Math.sin(a) * r};
      this.presents.push(g); this.all({t: 'present', g});
    }
  }
  async onMsg(p, m) {
    if (m.t === 'join') {
      if (p.joined) return;
      // ask the hub if the name is really yours (and if you are the owner)
      const r = await hub(this.env).fetch('https://hub/api/hello', {method: 'POST', body: JSON.stringify({name: m.name, token: m.token, devCode: m.devCode})}).then(r => r.json()).catch(() => ({ok: false, err: 'Server error'}));
      if (!r.ok) { this.send(p, {t: 'err', err: r.err}); try { p.ws.close(4002, 'name'); } catch (e) {} return; }
      const used = new Set([...this.ps.values()].map(q => q.slot)); let slot = 0; while (used.has(slot)) slot++;
      Object.assign(p, {joined: true, name: clean(m.name), token: m.token, look: m.look || {}, base: m.base || {}, shelf: (m.shelf || []).slice(0, 6), dw: m.dw | 0, owner: r.owner, slot});
      this.send(p, {t: 'welcome', you: p.id, slot, owner: r.owner, ownerName: r.ownerName, players: [...this.ps.values()].filter(q => q.joined && q !== p).map(q => this.pub(q)), presents: this.presents, max: MAX_ROOM, room: this.roomId});
      this.all({t: 'add', p: this.pub(p)}, p); this.report(); return;
    }
    if (!p.joined) return;
    const other = id => { const o = this.ps.get(id); return o && o.joined ? o : null; };
    switch (m.t) {
      case 'p': { const now = Date.now(); if (now - p.lastP < 90) return; p.lastP = now; p.x = +m.x || 0; p.z = +m.z || 0; p.f = +m.f || 0; p.a = m.a | 0;
        const s = JSON.stringify({t: 'p', id: p.id, x: p.x, z: p.z, y: +m.y || 0, f: p.f, a: p.a}); for (const q of this.ps.values()) if (q !== p && q.joined) try { q.ws.send(s); } catch (e) {} return; }
      case 'act': if (['emote', 'emoji', 'jump', 'shout', 'snow'].includes(m.k)) this.all({t: 'act', id: p.id, k: m.k, v: String(m.v || '').slice(0, 80)}, p); return;
      case 'look': Object.assign(p, {look: m.look || p.look, base: m.base || p.base, shelf: (m.shelf || p.shelf).slice(0, 6)}); this.all({t: 'look', id: p.id, look: p.look, base: p.base, shelf: p.shelf}, p); return;
      case 'gift': { const i = this.presents.findIndex(g => g.id === m.id); if (i < 0) return; const g = this.presents[i]; if (Math.hypot(p.x - g.x, p.z - g.z) > 4) return; this.presents.splice(i, 1);
        const r = Math.random(), reward = r < .05 ? {k: 'burger'} : r < .4 ? {k: 'ing', n: 2} : {k: 'coins', mins: 3 + Math.floor(Math.random() * 6)};
        this.send(p, {t: 'giftGot', id: g.id, reward}); this.all({t: 'giftGone', id: g.id, by: p.name}, p); return; }
      // ---------- duel requests ----------
      case 'duelReq': { const o = other(m.to); if (!o || o === p) return; if (p.dreq[o.id] && Date.now() - p.dreq[o.id] < 8000) return; p.dreq[o.id] = Date.now(); this.send(o, {t: 'duelReq', from: p.id, name: p.name, dw: p.dw}); return; }
      case 'duelAns': { const o = other(m.to); if (!o || !o.dreq[p.id]) return; delete o.dreq[p.id];
        if (!m.ok) { this.send(o, {t: 'duelNo', from: p.id, name: p.name}); return; }
        const id = crypto.randomUUID().replace(/-/g, '').slice(0, 20);
        this.send(o, {t: 'duelGo', id, opp: this.pub(p)}); this.send(p, {t: 'duelGo', id, opp: this.pub(o)}); return; }
      // ---------- trades ----------
      case 'tradeReq': { const o = other(m.to); if (!o || o === p) return; this.send(o, {t: 'tradeReq', from: p.id, name: p.name}); p.treq = o.id; return; }
      case 'tradeAns': { const o = other(m.to); if (!o || o.treq !== p.id) return; o.treq = null;
        if (!m.ok) { this.send(o, {t: 'tradeNo', name: p.name}); return; }
        for (const [k, t] of this.trades) if ([t.a, t.b].some(x => x === p.id || x === o.id)) this.trades.delete(k);
        const key = o.id + ':' + p.id, t = {a: o.id, b: p.id, offer: {[o.id]: [], [p.id]: []}, acc: {[o.id]: false, [p.id]: false}, lock: {[o.id]: 0, [p.id]: 0}}; this.trades.set(key, t);
        this.tradeState(t); return; }
      case 'trade': {
        let key, t; for (const [k, x] of this.trades) if (x.a === p.id || x.b === p.id) { key = k; t = x; } if (!t) return;
        const oid = t.a === p.id ? t.b : t.a, o = other(oid); if (!o) { this.trades.delete(key); return; }
        const now = Date.now();
        if (m.k === 'cancel') { this.trades.delete(key); this.send(o, {t: 'tradeCancel', why: p.name + ' cancelled'}); this.send(p, {t: 'tradeCancel', why: 'Cancelled'}); return; }
        if (m.k === 'offer') { t.offer[p.id] = (m.items || []).slice(0, 4).map(it => ({id: String(it.id).slice(0, 20), lv: it.lv | 0 || 1, mut: it.mut ? String(it.mut).slice(0, 12) : null, k: it.k, layers: it.layers, stage: it.stage}));
          t.acc[p.id] = t.acc[oid] = false; t.lock[p.id] = t.lock[oid] = now + 2000; this.tradeState(t); return; }
        if (m.k === 'accept') { if (now < t.lock[p.id]) return; t.acc[p.id] = true; t.lock[oid] = Math.max(t.lock[oid], now + 2000); // the other one waits 2 seconds
          if (t.acc[oid] && t.acc[p.id] && (t.offer[p.id].length || t.offer[oid].length)) {
            this.send(p, {t: 'tradeDone', give: t.offer[p.id], get: t.offer[oid], with: o.name}); this.send(o, {t: 'tradeDone', give: t.offer[oid], get: t.offer[p.id], with: p.name}); this.trades.delete(key); return; }
          this.tradeState(t); return; }
        return; }
    }
  }
  tradeState(t) { const now = Date.now(); for (const [me, them] of [[t.a, t.b], [t.b, t.a]]) { const p = this.ps.get(me), o = this.ps.get(them); if (!p || !o) continue;
    this.send(p, {t: 'tradeState', with: o.name, withId: o.id, mine: t.offer[me], theirs: t.offer[them], acc: {me: t.acc[me], them: t.acc[them]}, wait: Math.max(0, t.lock[me] - now)}); } }
}

// ---------------------------------------------------------------- DUEL (private 2 player server)
const ROUND = 180, WIN = 3;
const BASE_X = 14; // bases at -14 and +14 (side 0 = left, 1 = right)
export class Duel extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.env = env; this.pl = [null, null]; this.phase = 'wait'; this.mode = 'b'; this.bet = [null, null]; this.acc = [false, false]; this.lock = [0, 0]; this.score = [0, 0]; this.carry = [-1, -1]; this.timer = null; this.created = Date.now(); }
  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return json({err: 'websocket only'}, 400);
    const url = new URL(req.url), tok = String(url.searchParams.get('tok') || '').slice(0, 40), name = clean(url.searchParams.get('name'));
    const pair = new WebSocketPair(), ws = pair[1]; ws.accept();
    let side = this.pl.findIndex(p => p && p.tok === tok); if (side < 0) side = this.pl.findIndex(p => !p);
    if (side < 0 || this.phase === 'over') { ws.send(JSON.stringify({t: 'end', why: 'This duel is closed'})); ws.close(); return new Response(null, {status: 101, webSocket: pair[0]}); }
    const me = {side, ws, tok, name, x: side ? BASE_X - 3 : -BASE_X + 3, z: 0, f: 0, stun: 0, mustard: 0, lastSquirt: 0, lastSwing: 0};
    this.pl[side] = me;
    ws.addEventListener('message', e => { try { this.onMsg(me, JSON.parse(e.data)); } catch (err) {} });
    const bye = () => this.gone(me); ws.addEventListener('close', bye); ws.addEventListener('error', bye);
    this.send(me, {t: 'hello', side, phase: this.phase});
    if (this.pl[0] && this.pl[1] && this.phase === 'wait') { this.phase = 'setup'; this.state(); }
    else if (this.phase === 'wait') setTimeout(() => { if (this.phase === 'wait') { this.all({t: 'end', why: 'The other player did not come'}); this.phase = 'over'; } }, 25000);
    return new Response(null, {status: 101, webSocket: pair[0]});
  }
  send(p, o) { if (p) try { p.ws.send(JSON.stringify(o)); } catch (e) {} }
  all(o) { this.pl.forEach(p => this.send(p, o)); }
  state() { const now = Date.now(); this.pl.forEach((p, i) => { if (!p) return; const o = this.pl[1 - i];
    this.send(p, {t: 'setup', mode: this.mode, myBet: this.bet[i], theirBet: this.bet[1 - i], acc: {me: this.acc[i], them: this.acc[1 - i]}, wait: Math.max(0, this.lock[i] - now), opp: o ? o.name : ''}); }); }
  gone(p) {
    if (this.pl[p.side] !== p) return; this.pl[p.side] = null; const o = this.pl[1 - p.side];
    if (this.phase === 'play') this.finish(1 - p.side, 'left');           // leaving during the fight = you lose
    else if (this.phase !== 'over') { this.phase = 'over'; this.send(o, {t: 'end', why: (p.name || 'They') + ' left'}); }
  }
  onMsg(p, m) {
    const i = p.side, o = this.pl[1 - i], now = Date.now();
    if (this.phase === 'setup') {
      if (m.t === 'decline') { this.phase = 'over'; this.send(o, {t: 'end', why: p.name + ' said DECLINE'}); this.send(p, {t: 'end', why: 'You declined'}); return; }
      if (m.t === 'mode' && (m.m === 'b' || m.m === 'bm')) { this.mode = m.m; this.acc = [false, false]; this.lock = [now + 2000, now + 2000]; this.state(); return; }
      if (m.t === 'bet' && m.item && m.item.id) { this.bet[i] = {id: String(m.item.id).slice(0, 20), lv: m.item.lv | 0 || 1, mut: m.item.mut ? String(m.item.mut).slice(0, 12) : null, k: m.item.k}; this.acc = [false, false]; this.lock = [now + 2000, now + 2000]; this.state(); return; }
      if (m.t === 'accept') { if (now < this.lock[i] || !this.bet[i]) return; this.acc[i] = true; this.lock[1 - i] = Math.max(this.lock[1 - i], now + 2000);
        if (this.acc[0] && this.acc[1] && this.bet[0] && this.bet[1]) { this.phase = 'play'; this.all({t: 'start', mode: this.mode, bets: this.bet, names: this.pl.map(q => q && q.name)}); this.newRound(); }
        else this.state(); return; }
      return;
    }
    if (this.phase !== 'play') return;
    if (m.t === 'p') { p.x = +m.x || 0; p.z = +m.z || 0; p.f = +m.f || 0; this.send(o, {t: 'p', x: p.x, z: p.z, y: +m.y || 0, f: p.f, a: m.a | 0});
      // scored? (you carry their burger and you are on your own base)
      if (this.carry[1 - i] === i && this.live && Math.hypot(p.x - (i ? BASE_X : -BASE_X), p.z) < 2.4) this.point(i);
      return; }
    if (!this.live) return;
    if (m.t === 'grab') { const bx = (1 - i) ? BASE_X : -BASE_X; if (this.carry[1 - i] < 0 && now > p.stun && Math.hypot(p.x - bx, p.z) < 2.6) { this.carry[1 - i] = i; this.all({t: 'carry', who: i, carry: this.carry}); } return; }
    if (m.t === 'swing') { if (now - p.lastSwing < 420 || now < p.stun || now < p.mustard) return; p.lastSwing = now; this.send(o, {t: 'swing'});
      const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz), dot = d > 0 ? (dx * Math.sin(p.f) + dz * Math.cos(p.f)) / d : 1;
      if (d < 2.8 && dot > 0) { o.stun = now + 500; const hit = {t: 'hit', to: 1 - i, kx: d ? dx / d : 0, kz: d ? dz / d : 0};
        const c = this.carry.indexOf(1 - i); if (c >= 0) { this.carry[c] = -1; hit.drop = c; } hit.carry = this.carry; this.all(hit); }
      return; }
    if (m.t === 'squirt' && this.mode === 'bm') { if (now - p.lastSquirt < 3500 || now < p.stun || now < p.mustard) return; p.lastSquirt = now;
      const dir = +m.d || 0, sx = p.x, sz = p.z; this.all({t: 'squirt', by: i, x: sx, z: sz, d: dir});
      // the mustard flies 14 per second for 1.1 seconds; check where they are when it gets there
      const vx = Math.sin(dir), vz = Math.cos(dir), along = (o.x - sx) * vx + (o.z - sz) * vz;
      if (along > 0 && along < 15.4) setTimeout(() => { if (!this.live) return; const a2 = (o.x - sx) * vx + (o.z - sz) * vz, side2 = Math.abs((o.x - sx) * vz - (o.z - sz) * vx);
        if (a2 > -.5 && a2 < 16 && side2 < 1.1) { o.mustard = Date.now() + 2500; const c = this.carry.indexOf(o.side); const msg = {t: 'mustard', to: o.side, dur: 2.5}; if (c >= 0) { this.carry[c] = -1; msg.drop = c; } msg.carry = this.carry; this.all(msg); } }, along / 14 * 1000);
      return; }
  }
  newRound() {
    this.live = false; this.carry = [-1, -1]; this.pl.forEach(p => { if (p) { p.stun = 0; p.mustard = 0; } });
    this.all({t: 'round', score: this.score, n: this.score[0] + this.score[1] + 1, time: ROUND});
    clearTimeout(this.timer);
    setTimeout(() => { if (this.phase !== 'play') return; this.live = true; this.roundEnd = Date.now() + ROUND * 1000; this.all({t: 'go', time: ROUND}); this.timer = setTimeout(() => { if (this.phase === 'play' && this.live) { this.all({t: 'timeup', score: this.score}); this.newRound(); } }, ROUND * 1000); }, 3500);
  }
  point(i) { this.live = false; this.score[i]++; clearTimeout(this.timer); this.all({t: 'point', who: i, score: this.score});
    if (this.score[i] >= WIN) setTimeout(() => this.finish(i, 'score'), 2500); else setTimeout(() => this.newRound(), 2500); }
  finish(w, why) { if (this.phase === 'over') return; this.phase = 'over'; this.live = false; clearTimeout(this.timer);
    this.all({t: 'over', winner: w, why, bets: this.bet, score: this.score}); }
}
