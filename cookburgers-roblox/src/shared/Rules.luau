--!nocheck
-- All the game rules in one place. The server runs these, the screens read them.
-- x = {now=seconds, weather=id or nil, abuse=true/false, luck=server luck number}
local D = require(script.Parent.Data)
local R = {}
local floor, min, max = math.floor, math.min, math.max
local rng = Random.new()
function R.seed(n) rng = Random.new(n) end
local function rnd() return rng:NextNumber() end
R.rnd = rnd
local function pick(l) return l[rng:NextInteger(1, #l)] end
local function pickW(t) local tot = 0; local ks = {}; for k in t do table.insert(ks, k) end; table.sort(ks); for _, k in ks do tot += t[k] end; local q = rnd() * tot; for _, k in ks do q -= t[k]; if q <= 0 then return k end end; return ks[#ks] end
R.pickW = pickW

function R.new()
	return { v = 1, coins = 250, best = 250, shelf = { { id = "classic", lv = 1, k = 1 } }, nextK = 2, bag = {}, recipes = {}, zones = { true }, pot = "rusty", dice = "basic", net = "stick",
		owned = { basic = true, rusty = true, stick = true }, upg = { shelf = 0, bag = 0, boots = 0, boil = 0 }, perks = {}, tokens = 0, rebirths = 0, cores = 0, eternals = 0, book = { classic = true }, seen = {},
		look = {}, cos = {}, emotes = { wave = true, cheer = true }, emojis = { happy = true, sad = true, angry = true, gg = true, thumb = true }, afks = { sit = true }, afk = "sit", baseCol = "wood", baseOwn = { wood = true }, decor = {}, decorOn = {}, jetpack = false,
		titles = { ["Fresh Chef"] = true }, title = "Fresh Chef", daily = { last = 0, streak = 0 }, quests = nil, wheel = 0, gift = 0, dwins = 0, dlosses = 0, tut = 1, played = 0, stats = { trades = 0 }, settings = { music = 0.6, sfx = 0.9, snow = true }, codes = {}, seenNew = 0, t = 0 }
end
-- old saves get anything new that was added later
function R.fix(S)
	local n = R.new()
	for k, v in n do
		if S[k] == nil then S[k] = v
		elseif type(v) == "table" and (k == "upg" or k == "settings" or k == "stats" or k == "daily" or k == "look") then for a, b in v do if S[k][a] == nil then S[k][a] = b end end end
	end
	for i = #S.shelf, 1, -1 do if not D.BID[S.shelf[i].id] then table.remove(S.shelf, i) end end
	for i = #S.recipes, 1, -1 do if not D.BID[S.recipes[i]] then table.remove(S.recipes, i) end end
	return S
end

function R.day(now) return floor(now / 86400) end
function R.event(now) for _, e in D.EVENTS do if now >= e.start and now < e.stop then return e end end return nil end
function R.xmas(now) local e = R.event(now); return e ~= nil and e.id == "xmas2026" end
function R.eclipse(now) return (R.day(now) + 4) % 7 == 6 end -- Saturday
local botdKey, botdSet
function R.botd(now)
	local key = R.day(now)
	if botdKey == key then return botdSet end
	local q = Random.new(key * 7 + 13)
	local set, list = {}, {}
	for _, r in { "C", "R", "E", "L", "M" } do
		local l = {}
		for _, b in D.B do if b.r == r and not b.look.ev and not b.look.secret then table.insert(l, b.id) end end
		local id = l[q:NextInteger(1, #l)]
		set[id] = true; table.insert(list, id)
	end
	set.list = list
	botdKey, botdSet = key, set
	return set
end
function R.inc(it, x)
	local b = D.BID[it.id]
	local v = D.RAR[b.r].inc * 2.5 ^ ((it.lv or 1) - 1)
	if x and x.now and R.botd(x.now)[it.id] then v *= 3 end
	if it.mut then v *= D.MUTX[it.mut] or 1 end
	if it.id == "eternal" then v *= (1 + ((it.layers or 1) - 1) * 0.5) * 10 ^ (it.stage or 0) end
	return v
end
function R.rb(S) return 1 + 0.5 * S.rebirths end
function R.ips(S, x)
	local t = 0
	for _, it in S.shelf do t += R.inc(it, x) end
	return t * R.rb(S) * ((x and x.abuse) and 2 or 1) * ((S.pass and S.pass.money2) and 2 or 1)
end
function R.shelfCap(S) return 8 + S.upg.shelf + ((S.pass and S.pass.shelf2) and 2 or 0) end
function R.bagCap(S) return 10 + S.upg.bag * 3 end
function R.bagCount(S) local n = 0; for _, c in S.bag do n += c end; return n end
function R.boilTime(S) return 6 * 0.82 ^ S.upg.boil * ((S.pass and S.pass.boil2) and 0.5 or 1) end
function R.speed(S) return 6.8 * 2.4 * (1 + S.upg.boots * 0.08) * (S.perks.feet and 1.15 or 1) * 1.12 end
function R.upgCost(S, id) local u = D.find(D.UPGS, id); return floor(u.base * u.gr ^ S.upg[id]) end
function R.rebirthCost(S) return 1e6 * 6 ^ S.rebirths end
function R.maxZone(S) local m = 0; for i = 1, 7 do if S.zones[i] then m = i - 1 end end; return m end
local ZV = { 4, 30, 300, 2500, 20000, 160000, 1.2e6 }
function R.ingValue(S, i)
	local d = D.ING[i]
	local v = d.ev and 400 * (1 + R.maxZone(S)) or ZV[(d.z or 0) + 1] or 4
	if i == "gold" or i == "diamond" then v *= 3 end
	return v * R.rb(S)
end
function R.sellValue(S, it, x) return R.inc(it, x) * R.rb(S) * 30 end
function R.needed(S)
	local need, out = {}, {}
	for _, id in S.recipes do for _, i in D.BID[id].ing do need[i] = (need[i] or 0) + 1 end end
	for i, n in need do if (S.bag[i] or 0) < n then out[i] = true end end
	return out
end
function R.canCook(S, id)
	local need = {}
	for _, i in D.BID[id].ing do need[i] = (need[i] or 0) + 1 end
	for i, n in need do if (S.bag[i] or 0) < n then return false end end
	return true
end
function R.luckPool(r) local l = {}; for _, b in D.B do if b.r == r and not b.look.secret and not b.look.eternal and not b.look.ev then table.insert(l, b) end end; return l end
function R.isRare(it) local b = D.BID[it.id]; return D.RI[b.r] >= 3 or b.look.ev ~= nil or it.mut == "rainbow" or it.mut == "glitch" or it.mut == "galaxy" or it.mut == "frosted" or it.mut == "diamond" end

function R.give(S, id, mut, lv)
	local it = { id = id, lv = lv or 1, mut = mut, k = S.nextK }
	S.nextK += 1
	table.insert(S.shelf, it)
	local new = not S.book[id]
	S.book[id] = true
	return it, new
end
function R.earn(S, n) S.coins += n; if S.coins > S.best then S.best = S.coins end end
function R.pay(S, n) if S.coins < n then return false end; S.coins -= n; return true end
function R.byK(S, k) for i, it in S.shelf do if it.k == k then return it, i end end return nil end

-- ===== dice =====
function R.rollRecipe(S, x)
	if S.tut < 99 and not table.find(S.recipes, "classic") then return "classic" end
	local boost = D.find(D.DICE, S.dice).boost * (S.perks.luck and 1.6 or 1)
	local ev = R.event(x.now)
	if ev and rnd() < 0.18 then
		local w = {}
		for _, b in D.B do if b.look.ev == ev.id then w[b.id] = D.RAR[b.r].w * boost ^ (D.RI[b.r] * 0.25) end end
		if next(w) then return pickW(w) end
	end
	local mz = R.maxZone(S) + 1
	local byR, w = {}, {}
	for _, b in D.B do
		if not b.look.secret and not b.look.eternal and not b.look.ev and #b.ing > 0 then
			local ok = true
			for _, i in b.ing do if (D.ING[i].z or 0) > mz then ok = false end end
			if ok then byR[b.r] = byR[b.r] or {}; table.insert(byR[b.r], b.id) end
		end
	end
	for r in byR do w[r] = D.RAR[r].w * boost ^ (D.RI[r] * 0.25) end
	return pick(byR[pickW(w)])
end
function R.rollMutation(S, x)
	if R.xmas(x.now) and rnd() < 0.05 then return "frosted" end
	local P = D.find(D.POTS, S.pot)
	if P.base == 0 and not P.tag then return nil end
	local mg = S.perks.magnet and 0.06 or 0
	if x.weather and rnd() < 0.3 + mg then return D.find(D.WEATHER, x.weather).mut end
	if P.tag and rnd() < (P.tag == "rainbow" and 0.2 or 0.25) + mg then return P.tag end
	if rnd() < P.base + mg then return pickW({ wet = 40, frozen = 25, fire = 20, electric = 15 }) end
	return nil
end
function R.eternalReady(S)
	local have = 0
	for _, id in D.ETERNAL_NEEDS do for _, it in S.shelf do if it.id == id and it.lv >= D.MAXLV then have += 1; break end end end
	return have >= #D.ETERNAL_NEEDS and S.cores > 0 and S.pot == "rainp", have
end
-- starts a boil: returns {id, mut, total} or nil, "why"
function R.boil(S, id, x)
	if #S.shelf >= R.shelfCap(S) and id ~= "eternal" then return nil, "Shelf is full! Sell or merge a burger first" end
	if id == "eternal" then
		if not R.eternalReady(S) then return nil, "Not ready for the Eternal Stack yet" end
		for _, n in D.ETERNAL_NEEDS do for i, it in S.shelf do if it.id == n and it.lv >= D.MAXLV then table.remove(S.shelf, i); break end end end
		S.cores -= 1
		return { id = id, total = 8, eternal = true }
	end
	local at = table.find(S.recipes, id)
	if not at then return nil, "You need that recipe first" end
	if not R.canCook(S, id) then return nil, "Missing ingredients" end
	for _, i in D.BID[id].ing do S.bag[i] -= 1; if S.bag[i] <= 0 then S.bag[i] = nil end end
	table.remove(S.recipes, at)
	local tut = S.tut < 99
	return { id = id, mut = not tut and R.rollMutation(S, x) or nil, total = tut and 3 or R.boilTime(S) }
end
function R.finishBoil(S, b)
	local it, new = R.give(S, b.id, b.mut)
	if b.eternal then it.stage, it.layers = 0, 1; S.eternals += 1 end
	return it, new
end
-- ===== merging =====
function R.mergeKind(a, b)
	if a.id == b.id and a.lv == b.lv and a.lv < D.MAXLV and a.id ~= "eternal" then return "lv", a.id end
	for _, s in D.SECRETS do local q = s.look.secret; if (q[1] == a.id and q[2] == b.id) or (q[2] == a.id and q[1] == b.id) then return "secret", s.id end end
	return nil
end
function R.merge(S, ka, kb)
	if ka == kb then return nil end
	local a, b = R.byK(S, ka), R.byK(S, kb)
	if not a or not b then return nil end
	local kind, id = R.mergeKind(a, b)
	if not kind then return nil end
	local ma, mb = a.mut and D.MUTX[a.mut] or 0, b.mut and D.MUTX[b.mut] or 0
	local mut = ma >= mb and a.mut or b.mut
	for i = #S.shelf, 1, -1 do local q = S.shelf[i]; if q == a or q == b then table.remove(S.shelf, i) end end
	local it, new = R.give(S, id, mut, kind == "lv" and a.lv + 1 or 1)
	return it, new, kind
end
function R.sell(S, k, x)
	local it, i = R.byK(S, k)
	if not it then return nil end
	local v = R.sellValue(S, it, x)
	table.remove(S.shelf, i); R.earn(S, v)
	return v, it
end
function R.eternalCost(it) return 1e9 * 2.2 ^ ((it.layers - 1) + (it.stage or 0) * 10) end
function R.eternalUp(S, k)
	local it = R.byK(S, k)
	if not it or it.id ~= "eternal" or (it.stage >= 2 and it.layers >= 10) then return nil end
	if not R.pay(S, R.eternalCost(it)) then return nil end
	if it.layers < 10 then it.layers += 1; return it, false end
	it.stage += 1; it.layers = 1
	return it, true
end
-- ===== zones and runners =====
function R.zoneList(S, zi, now)
	local list, tut, need = {}, S.tut < 99, R.needed(S)
	local n = 0
	for _, i in D.INGO do
		local d = D.ING[i]
		if (d.z or 0) == zi and not d.eclipse and not d.ev then
			n += 1
			if zi == 0 or n <= 2 or S.seen[i] or need[i] then table.insert(list, { i = i, w = (i == "gold" or i == "diamond") and 1 or n <= 2 and 10 or n <= 4 and 5 or 3 }) end
		end
	end
	if zi > 0 then for _, i in D.INGO do local d = D.ING[i]; if (d.z or 0) == 0 and not d.ev and not d.eclipse then table.insert(list, { i = i, w = 0.6 }) end end end
	if R.xmas(now) then for _, i in D.INGO do if D.ING[i].ev == "xmas2026" then table.insert(list, { i = i, w = 1.6 }) end end end
	local tot = 0
	for _, o in list do if need[o.i] then o.w *= tut and 12 or 1.8 end; tot += o.w end
	for _, o in list do o.p = o.w / tot end
	table.sort(list, function(a, b) return a.p > b.p end)
	return list
end
function R.rollRunner(S, zi, now)
	if zi == 6 and R.eclipse(now) and rnd() < 0.04 then return "core" end
	local q = rnd()
	local L = R.zoneList(S, zi, now)
	for _, o in L do q -= o.p; if q <= 0 then return o.i end end
	return L[1].i
end
function R.buyZone(S, i) -- i = 1..7
	local z = D.ZONES[i]
	if not z or S.zones[i] then return nil end
	if not S.zones[i - 1] then return nil, "Unlock the zone before it first" end
	if (z.rb or z.rebirth) and S.rebirths < 1 then return nil, "You need 1 rebirth for this one" end
	if not R.pay(S, z.price) then return nil, "Not enough coins" end
	S.zones[i] = true
	return true
end
-- ===== rebirth =====
function R.rebirth(S)
	if S.coins < R.rebirthCost(S) then return false end
	local n = R.new()
	for _, k in { "coins", "shelf", "bag", "recipes", "zones", "upg" } do S[k] = n[k] end
	if not S.perks.keeppot then S.pot, S.dice = "rusty", "basic" end
	local own = { basic = true, rusty = true, stick = true }
	if S.perks.keeppot then for _, l in { D.POTS, D.DICE } do for _, q in l do if S.owned[q.id] then own[q.id] = true end end end end
	S.owned, S.net = own, "stick"
	S.shelf = {}
	S.rebirths += 1; S.tokens += 1
	return true
end
function R.rebirthDo(S)
	local et = {}
	for _, it in S.shelf do if it.id == "eternal" then table.insert(et, it) end end
	if not R.rebirth(S) then return false end
	R.give(S, "classic")
	for _, it in et do table.insert(S.shelf, it) end
	if S.perks.start then S.coins = 5000 end
	return true
end
-- ===== luck =====
function R.luckBase(S, x) return max(100, R.ips(S, x) * 60) end
R.MACHINE = { C = 62, R = 27, E = 8.7, L = 2, M = 0.3 }
function R.crateRoll(c)
	local pool = R.luckPool(pickW(c.w))
	if #pool == 0 then pool = R.luckPool("C") end
	local mut
	if rnd() < c.mut then local l = {}; for _, m in D.MUTS do if not m.ev and m.x <= 8 then table.insert(l, m.id) end end; mut = pick(l) end
	return { id = pick(pool).id, mut = mut }
end
function R.wheel(S, x)
	local b = R.luckBase(S, x)
	local s = { { n = R.fmt(b * 2), c = 0xff9a3a, coins = b * 2, w = 20 }, { n = "BURGER CRATE", c = 0xffb84a, crate = 1, w = 14 }, { n = R.fmt(b * 5), c = 0x3ac06a, coins = b * 5, w = 16 }, { n = R.fmt(b * 3), c = 0x3a9aff, coins = b * 3, w = 18 }, { n = "GOLDEN CRATE", c = 0xffd21f, crate = 2, w = 7 }, { n = R.fmt(b * 10), c = 0xb05aff, coins = b * 10, w = 10 }, { n = R.fmt(b * 25), c = 0xff4a8a, coins = b * 25, w = 5 }, { n = "JACKPOT", c = 0x3a1a5b, coins = b * 100, w = 1.2, jack = true } }
	if R.xmas(x.now) then s[2] = { n = "GINGERBREAD", c = 0xc8743a, burger = "gingerb", w = 10 } end
	return s
end
function R.pickSeg(segs) local w = {}; for i, s in segs do w[i] = s.w end; return pickW(w) end
-- puts a prize on the shelf, or sells it if there is no room
function R.prize(S, p, x)
	if #S.shelf < R.shelfCap(S) then local it, new = R.give(S, p.id, p.mut); return it, new, nil end
	local it = { id = p.id, lv = 1, mut = p.mut, k = 0 }
	local new = not S.book[p.id]; S.book[p.id] = true
	local v = R.sellValue(S, it, x); R.earn(S, v)
	return it, new, v
end
-- ===== daily =====
function R.quests(S, now)
	local key = R.day(now)
	if S.quests and S.quests.day == key then return S.quests.list end
	local q = Random.new(key * 31 + 5)
	local pool, list = table.clone(D.QUESTS), {}
	for i = 1, 3 do local Q = table.remove(pool, q:NextInteger(1, #pool)); table.insert(list, { id = Q.id, need = Q.ns[i], have = 0, lv = i }) end
	S.quests = { day = key, list = list }
	return list
end
function R.questAdd(S, kind, n, now)
	local done
	for _, q in R.quests(S, now) do
		if q.id == kind and not q.ready then
			local Q = D.find(D.QUESTS, kind)
			local goal = q.need * (Q.min and 60 or 1)
			q.have = min(goal, q.have + n)
			if q.have >= goal then q.ready = true; done = (string.gsub(Q.n, "{n}", tostring(q.need))) end
		end
	end
	return done
end
function R.dailyReady(S, now) return S.daily.last ~= R.day(now) end
function R.claimDaily(S, x)
	if not R.dailyReady(S, x.now) then return nil end
	local d = S.daily
	if d.last ~= R.day(x.now) - 1 then d.streak = 0 end
	local day = d.streak % 7 + 1
	local r = D.DAILY[day]
	d.streak += 1; d.last = R.day(x.now)
	local out = { day = day }
	if r.k then out.coins = R.luckBase(S, x) * r.k * ((S.pass and S.pass.vip) and 1.5 or 1); R.earn(S, out.coins) end
	if r.crate then out.crate = r.crate end
	if r.pet then local l = {}; for _, p in D.PETS do if p.price > 0 and not S.cos["pet:" .. p.id] then table.insert(l, p) end end; if #l > 0 then local p = pick(l); S.cos["pet:" .. p.id] = true; out.pet = p.n end end
	return out
end
function R.claimQuest(S, i, x)
	local l = R.quests(S, x.now)
	local q = l[i]
	if not q or not q.ready or q.done then return nil end
	q.done = true
	local v = R.luckBase(S, x) * D.find(D.QUESTS, q.id).k * q.lv
	R.earn(S, v)
	local all = true
	for _, z in l do if not z.done then all = false end end
	return v, all
end
-- ===== titles =====
R.TITLES = {
	{ "Fresh Chef", "Start playing", function() return true end },
	{ "Merge Master", "Make a Level 5 burger", function(S) for _, i in S.shelf do if i.lv >= 5 then return true end end end },
	{ "Rainbow Hunter", "Get a RAINBOW burger", function(S) for _, i in S.shelf do if i.mut == "rainbow" then return true end end end },
	{ "Glitch Finder", "Find a secret glitch", function(S) return S.stats.moon or S.stats.spin or S.stats.neck or S.stats.giant end },
	{ "Moonwalker", "???", function(S) return S.stats.moon end, true },
	{ "Collector", "40 burgers in your Index", function(S) local n = 0; for _ in S.book do n += 1 end; return n >= 40 end },
	{ "Millionaire", "Have 1M coins", function(S) return S.best >= 1e6 end },
	{ "Billionaire", "Have 1B coins", function(S) return S.best >= 1e9 end },
	{ "Trader", "Finish 5 trades", function(S) return (S.stats.trades or 0) >= 5 end },
	{ "Duelist", "Win 1 duel", function(S) return S.dwins >= 1 end },
	{ "Duel King", "Win 10 duels", function(S) return S.dwins >= 10 end },
	{ "Duel Legend", "Win 50 duels", function(S) return S.dwins >= 50 end },
	{ "Reborn", "Rebirth once", function(S) return S.rebirths >= 1 end },
	{ "ETERNAL", "Make the ETERNAL STACK", function(S) return S.eternals >= 1 end },
	{ "Christmas 2026", "Cook a Christmas 2026 burger", function(S) for id in S.book do local b = D.BID[id]; if b and b.look.ev == "xmas2026" then return true end end end },
}
function R.checkTitles(S) local got = {}; for _, t in R.TITLES do if not S.titles[t[1]] and t[3](S) then S.titles[t[1]] = true; table.insert(got, t[1]) end end; return got end
-- ===== numbers on screen =====
local UN = { "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No", "De" }
function R.fmt(n)
	n = n or 0
	if n < 1000 then return tostring(floor(n)) end
	local i = min(#UN, floor(math.log10(n) / 3 + 1e-9))
	local q = n / 1000 ^ i
	if q >= 1000 and i < #UN then q /= 1000; i += 1 end
	return (string.format(q >= 100 and "%.0f" or q >= 10 and "%.1f" or "%.2f", q)) .. UN[i]
end
function R.time(s) s = max(0, floor(s)); local d, h, m = floor(s / 86400), floor(s % 86400 / 3600), floor(s % 3600 / 60); if d > 0 then return d .. "d " .. h .. "h " .. m .. "m" elseif h > 0 then return h .. "h " .. m .. "m" elseif m > 0 then return m .. "m " .. s % 60 .. "s" end; return s .. "s" end
return R
