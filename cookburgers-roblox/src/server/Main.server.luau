--!nocheck
-- The server: owns everybody's coins, burgers, runners, trades, duels and admin stuff.
local Players = game:GetService("Players")
local RS = game:GetService("ReplicatedStorage")
local Run = game:GetService("RunService")
local Http = game:GetService("HttpService")
local Market = game:GetService("MarketplaceService")
local TextService = game:GetService("TextService")
local Msg = game:GetService("MessagingService")
local Policy = game:GetService("PolicyService")
local SP = game:GetService("StarterPlayer")
local Sh = RS:WaitForChild("Shared")
local D, R, Cfg, W, Char = require(Sh.Data), require(Sh.Rules), require(Sh.Config), require(Sh.World), require(Sh.Char)
local Store = require(script.Parent.Store)
local U = W.U
local OBS = Http:JSONDecode(Sh.ZoneRocks.Value)

local Net = Instance.new("Folder"); Net.Name = "Net"
local Ev = Instance.new("RemoteEvent"); Ev.Name = "Ev"; Ev.Parent = Net
local Do = Instance.new("RemoteFunction"); Do.Name = "Do"; Do.Parent = Net
local Fast = Instance.new("UnreliableRemoteEvent"); Fast.Name = "Fast"; Fast.Parent = Net
Net.Parent = RS

local P = {} -- [player] = {S=save, dirty, kitchen, place, ...}
local rand = Random.new()
local function now() return os.time() end
local world = { weather = nil, abuse = false, party = nil }
local function X() return { now = now(), weather = world.weather, abuse = world.abuse } end
local function tell(p, m) if p and p.Parent then Ev:FireClient(p, m) end end
local function toast(p, txt, col) tell(p, { t = "toast", txt = txt, col = col }) end
local function all(m) Ev:FireAllClients(m) end
local function dirty(p) local q = P[p]; if q then q.dirty = true end end
local function root(p) local c = p.Character; return c and c:FindFirstChild("HumanoidRootPart") end
local function hum(p) local c = p.Character; return c and c:FindFirstChildOfClass("Humanoid") end
local function num(v) return type(v) == "number" and v == v and math.abs(v) < 1e300 end
local function dist(p, pos) local r = root(p); if not r then return 1e9 end; local d = r.Position - pos; return Vector3.new(d.X, 0, d.Z).Magnitude end
local ready = {}
local duels, byUid = {}, {}

if not R.xmas(now()) then local x = workspace.Map:FindFirstChild("Xmas"); if x then x:Destroy() end end

-- ================= bodies =================
Players.CharacterAutoLoads = false
local body = Char.dress(Char.skeleton(false), {})
local h = Instance.new("Humanoid")
h.RigType = Enum.HumanoidRigType.R15
h.AutomaticScalingEnabled = false
h.RequiresNeck = false
h.HipHeight = Char.HIP
h.BreakJointsOnDeath = false
h.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
h.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff
h.JumpHeight = 9
h.UseJumpPower = false
h.Parent = body
body.Name = "StarterCharacter"
body.Parent = SP

local function speedOf(q) if world.freeze then return 0 end; return R.speed(q.S) * (world.party == "giant" and 1.25 or 1) end
local function setSpeed(p) local q, hm = P[p], hum(p); if q and hm then hm.WalkSpeed = (q.stun and os.clock() < q.stun) and 0 or speedOf(q); hm.JumpHeight = world.party == "moon" and 45 or 9 end end
local function held(p)
	local q, c = P[p], p.Character
	if not q or not c then return end
	if q.duel and q.duel.phase == "play" then Char.hold(c, "bat")
	elseif string.sub(q.place, 1, 1) == "z" then Char.hold(c, "net", q.S.net)
	else Char.hold(c, nil) end
end
local function dress(p) local q, c = P[p], p.Character; if q then p:SetAttribute("Look", Http:JSONEncode(q.S.look)) end; if q and c and c:FindFirstChild("UpperTorso") then Char.dress(c, q.S.look); held(p) end end
local function homeCF(q) return W.kitchenCF(q.kitchen) * CFrame.new(W.SPAWN) end
local function spot(q)
	if q.place == "home" then return homeCF(q) end
	local z = string.match(q.place, "^z(%d)$")
	if z then return CFrame.new(W.zonePos(tonumber(z)) + Vector3.new(0, 3.6, 15 * U)) end
	return homeCF(q)
end
local function move(p, cf) local c = p.Character; if c and c.PrimaryPart then c:PivotTo(cf); c.PrimaryPart.AssemblyLinearVelocity = Vector3.zero end end
local function setPlace(p, place)
	local q = P[p]; q.place = place
	p:SetAttribute("Place", place); held(p)
end

-- what other people can see about you
local function pub(p)
	local q = P[p]; if not q then return end
	local S = q.S
	p:SetAttribute("Pub", Http:JSONEncode({ shelf = S.shelf, cap = R.shelfCap(S), pot = S.pot, dice = S.dice, col = S.baseCol, decor = S.decorOn, title = S.title, pet = S.look.pet, rank = q.rank, vip = S.pass and S.pass.vip or false, wins = S.dwins, reb = S.rebirths, best = S.best, afk = S.afk, boil = q.boil and { id = q.boil.id, t0 = q.boil.t0, total = q.boil.total } or nil }))
	local ls = p:FindFirstChild("leaderstats")
	if ls then ls.Coins.Value = R.fmt(S.coins); ls.Rebirths.Value = S.rebirths; ls.Duels.Value = S.dwins end
end
local function changed(p) dirty(p); pub(p) end
local function quest(p, kind, n) local q = P[p]; local d = R.questAdd(q.S, kind, n, now()); if d then tell(p, { t = "quest", n = d }) end; q.dirty = true end
local function titles(p) for _, n in R.checkTitles(P[p].S) do if n ~= "Fresh Chef" then tell(p, { t = "title", n = n }) end; P[p].dirty = true end end

-- ================= coming and going =================
local function freeKitchen() local used = {}; for _, q in P do used[q.kitchen] = true end; for i = 1, W.KITCHENS do if not used[i] then return i end end return nil end
local RANK = { owner = 3, admin = 2, mod = 1 }
local roleCache = Store.roles()
local function rankOf(p)
	if Run:IsStudio() or (game.CreatorType == Enum.CreatorType.User and p.UserId == game.CreatorId) then return "owner" end
	if game.CreatorType == Enum.CreatorType.Group then local ok, r = pcall(function() return p:GetRankInGroup(game.CreatorId) end); if ok and r == 255 then return "owner" end end
	return Cfg.Staff[p.UserId] or roleCache[tostring(p.UserId)]
end
local function passes(p, S)
	S.pass = {}
	for _, g in Cfg.Passes do if g.id > 0 then local ok, has = pcall(function() return Market:UserOwnsGamePassAsync(p.UserId, g.id) end); if ok and has then S.pass[g.key] = true end end end
end
local function onChar(p, c)
	c:WaitForChild("HumanoidRootPart")
	local hm = c:WaitForChild("Humanoid")
	hm:SetStateEnabled(Enum.HumanoidStateType.Dead, true)
	task.wait()
	local q = P[p]; if not q then return end
	Char.dress(c, q.S.look); held(p)
	if q.jet then Char.jetpack(c, true) end
	c:PivotTo(spot(q)); setSpeed(p)
	hm.Died:Once(function() task.wait(1.5); if p.Parent then p:LoadCharacter() end end)
end
local function join(p)
	if P[p] then return end
	if not freeKitchen() then p:Kick("All 8 kitchens here are taken. Join again to get another server!") return end
	local S, saved = Store.load(p.UserId)
	if not p.Parent then if saved then Store.save(p.UserId, S, true) end return end
	passes(p, S)
	local kit = freeKitchen(); if not kit then if saved then Store.save(p.UserId, S, true) end p:Kick("All 8 kitchens here are taken. Join again to get another server!") return end
	local q = { S = S, saved = saved, kitchen = kit, place = "home", dirty = true, rank = rankOf(p), tok = 25, tokT = os.clock(), join = os.clock(), locked = {}, warns = 0 }
	P[p] = q; byUid[p.UserId] = p
	local ls = Instance.new("Folder"); ls.Name = "leaderstats"
	for _, n in { "Coins", "Rebirths", "Duels" } do local v = Instance.new(n == "Coins" and "StringValue" or "IntValue"); v.Name = n; v.Parent = ls end
	ls.Parent = p
	p:SetAttribute("Look", Http:JSONEncode(S.look)); p:SetAttribute("Kitchen", q.kitchen); p:SetAttribute("Place", "home")
	-- money made while away (up to 12 hours)
	local away = S.t > 0 and math.clamp(now() - S.t, 0, 12 * 3600) or 0
	local got = away > 60 and R.ips(S, X()) * away or 0
	if got > 0 then R.earn(S, got) end
	local ok, info = pcall(function() return Policy:GetPolicyInfoForPlayerAsync(p) end)
	q.noPacks = not ok or info.ArePaidRandomItemsRestricted == true
	pub(p)
	p.CharacterAdded:Connect(function(c) onChar(p, c) end)
	p:LoadCharacter()
	q.hello = { t = "hello", S = S, rank = q.rank, away = got, awayT = away, saved = saved, noPacks = q.noPacks }
	if ready[p] then tell(p, q.hello) end
	if not saved then toast(p, "Saving is OFF right now. Your progress will not be kept.", 0xff8a8a) end
	if S.rulesOK then titles(p) end
end
local endDuel, cancelTrade
local function leave(p)
	local q = P[p]; if not q then return end
	if q.duel then endDuel(q.duel, 3 - q.side, "left") end
	if q.trade then cancelTrade(q.trade, p.DisplayName .. " left") end
	P[p] = nil; ready[p] = nil; byUid[p.UserId] = nil
	if q.boil then R.finishBoil(q.S, q.boil) end
	if q.saved then Store.save(p.UserId, q.S, true); Store.top(p.UserId, q.S) end
end
Players.PlayerAdded:Connect(join)
Players.PlayerRemoving:Connect(leave)
for _, p in Players:GetPlayers() do task.spawn(join, p) end
game:BindToClose(function()
	local n = 0
	for p in P do n += 1; task.spawn(function() leave(p); n -= 1 end) end
	local t = os.clock()
	while n > 0 and os.clock() - t < 25 do task.wait(0.2) end
end)

-- ================= runners =================
local zones = {}
for z = 0, 6 do zones[z] = { list = {}, spawn = 0, id = 0 } end
local function inZone(z) local l = {}; for p, q in P do if q.place == "z" .. z then table.insert(l, p) end end; return l end
local function zoneTell(z, m) for _, p in inZone(z) do tell(p, m) end end
local function spawnRunner(z, who)
	local zn, q = zones[z], P[who[rand:NextInteger(1, #who)]]
	local S = q.S
	local ing = R.rollRunner(S, z, now())
	if ing == "core" then for _, r in zn.list do if r.ing == "core" then return end end end
	local a, d = rand:NextNumber() * 6.283, (8 + rand:NextNumber() * 12) * U
	local x, y = math.cos(a) * d, math.sin(a) * d
	for _, p in who do local r = root(p); if r then local c = W.zonePos(z); if (Vector3.new(x, 0, y) - Vector3.new(r.Position.X - c.X, 0, r.Position.Z - c.Z)).Magnitude < 7 * U then x = -x end end end
	zn.id = zn.id % 60000 + 1
	local r = { id = zn.id, ing = ing, x = x, z = y, dir = rand:NextNumber() * 6.28, think = 1, tired = 0, stam = 1, slow = 0, t = rand:NextNumber() * 9, spd = (3.7 + z * 0.45) * (ing == "core" and 1.5 or 1) * (S.tut < 99 and 0.7 or 1) * ((D.ING[ing].z or 0) < z and 0.85 or 1) * U }
	table.insert(zn.list, r)
	zoneTell(z, { t = "rs", id = r.id, ing = ing, x = x, z = y })
end
local function angLerp(a, b, k) local d = (b - a + math.pi) % (2 * math.pi) - math.pi; return a + d * k end
local function stepRunners(z, dt)
	local zn, who = zones[z], inZone(z)
	if #who == 0 then if #zn.list > 0 then zn.list = {} end return end
	zn.spawn -= dt
	if zn.spawn <= 0 and #zn.list < 8 + #who * 2 then spawnRunner(z, who); zn.spawn = 1.1 / math.min(3, #who) end
	local c, pos = W.zonePos(z), {}
	for _, p in who do local r = root(p); if r then table.insert(pos, { r.Position.X - c.X, r.Position.Z - c.Z }) end end
	local rocks = OBS[z + 1] or {}
	for _, r in zn.list do
		r.t += dt; r.think -= dt; r.slow = math.max(0, r.slow - dt); r.tired = math.max(0, r.tired - dt)
		local dx, dz, d = 0, 0, 1e9
		for _, q in pos do local ax, az = r.x - q[1], r.z - q[2]; local l = math.sqrt(ax * ax + az * az); if l < d then dx, dz, d = ax, az, l end end
		local sp
		if r.tired > 0 then sp = 0.9 * U; if r.think <= 0 then r.dir += (rand:NextNumber() - 0.5) * 1.5; r.think = 0.6 end; r.stam = math.min(1, r.stam + dt * 0.3)
		elseif d < 5.5 * U then r.dir = angLerp(r.dir, math.atan2(dx, dz) + math.sin(r.t * 2.3) * 0.5, math.min(1, dt * 6)); sp = r.spd; r.stam -= dt / 3.6; if r.stam <= 0 then r.tired = 1.7; r.stam = 0 end
		else if r.think <= 0 then r.dir += (rand:NextNumber() - 0.5) * 2.4; r.think = 1 + rand:NextNumber() * 2 end; sp = 1.3 * U; r.stam = math.min(1, r.stam + dt * 0.25) end
		if r.x * r.x + r.z * r.z > (21 * U) ^ 2 then r.dir = angLerp(r.dir, math.atan2(-r.x, -r.z), math.min(1, dt * 8)) end
		if r.slow > 0 then sp *= 0.4 end
		r.x += math.sin(r.dir) * sp * dt; r.z += math.cos(r.dir) * sp * dt
		for _, o in rocks do local ax, az = r.x - o[1], r.z - o[2]; local l2, rad = ax * ax + az * az, o[3] + 1.3; if l2 < rad * rad and l2 > 0.001 then local l = math.sqrt(l2); r.x, r.z = o[1] + ax / l * rad, o[2] + az / l * rad; r.dir += dt * 6 end end
		local l = math.sqrt(r.x * r.x + r.z * r.z)
		if l > 24 * U then r.x *= 24 * U / l; r.z *= 24 * U / l end
		r.sp = sp
	end
	local b = buffer.create(#zn.list * 8)
	for i, r in zn.list do
		local o = (i - 1) * 8
		buffer.writeu16(b, o, r.id); buffer.writei16(b, o + 2, math.floor(r.x * 200)); buffer.writei16(b, o + 4, math.floor(r.z * 200))
		buffer.writeu8(b, o + 6, math.floor((r.dir % (2 * math.pi)) / (2 * math.pi) * 255)); buffer.writeu8(b, o + 7, (r.tired > 0 and 1 or 0) + (r.sp > 3 * U and 2 or 0))
	end
	for _, p in who do Fast:FireClient(p, z, b) end
end

-- ================= actions players can do =================
local A = {}
local function near(p, v, r) return dist(p, (W.kitchenCF(P[p].kitchen) * CFrame.new(v)).Position) < r * U end
function A.roll(p, q)
	local S = q.S
	if q.place ~= "home" or not near(p, W.DICE, 5) then return end
	if q.diceT and os.clock() < q.diceT then return end
	if #S.recipes >= 4 then toast(p, "4 recipes max! Cook one or throw one away") return end
	q.diceT = os.clock() + D.find(D.DICE, S.dice).cd - 0.2
	local id = R.rollRecipe(S, X())
	all({ t = "dice", who = p.UserId })
	task.delay(0.95, function()
		if not P[p] then return end
		quest(p, "roll", 1)
		local dup = table.find(S.recipes, id) ~= nil
		if not dup then if #S.recipes >= 4 then return end; table.insert(S.recipes, id); for _, i in D.BID[id].ing do S.seen[i] = true end end
		if S.tut == 2 then S.tut = 3 end
		tell(p, { t = "recipe", id = id, dup = dup }); q.dirty = true
	end)
	return D.find(D.DICE, S.dice).cd
end
function A.tossRecipe(p, q, id) local i = table.find(q.S.recipes, id); if i and q.S.tut >= 99 then table.remove(q.S.recipes, i); q.dirty = true end end
function A.boil(p, q, id)
	if q.boil or type(id) ~= "string" or not D.BID[id] or q.place ~= "home" or not near(p, W.POT, 6) then return end
	if id == "eternal" then for k in q.locked do return toast(p, "Finish your trade or duel first") end end
	local b, why = R.boil(q.S, id, X())
	if not b then toast(p, why or "Can't cook that") return end
	b.t0 = workspace:GetServerTimeNow(); q.boil = b
	if q.S.tut == 6 then q.S.tut = 7 end
	changed(p); all({ t = "splash", who = p.UserId })
	task.delay(b.total, function()
		if not P[p] or q.boil ~= b then return end
		q.boil = nil
		local it, new = R.finishBoil(q.S, b)
		quest(p, "cook", 1)
		if q.S.tut == 7 then q.S.tut = 8 end
		local giant = q.S.tut >= 99 and rand:NextNumber() < 0.02
		if giant then q.S.stats.giant = true end
		changed(p); titles(p)
		all({ t = "cooked", who = p.UserId, it = it, giant = giant })
		tell(p, { t = "card", it = it, new = new, head = b.eternal and "ETERNAL STACK" or new and "NEW BURGER!" or "COOKED!", eternal = b.eternal })
		if D.RI[D.BID[it.id].r] >= 4 or it.mut == "rainbow" then all({ t = "news", txt = p.DisplayName .. " cooked a " .. (it.mut and D.MID[it.mut].n .. " " or "") .. D.BID[it.id].n .. "!", col = D.RAR[D.BID[it.id].r].col }) end
	end)
	return true
end
local function locked(p, q, k) if q.locked[k] then toast(p, "That burger is in a trade or duel right now") return true end return false end
function A.merge(p, q, a, b)
	if locked(p, q, a) or locked(p, q, b) then return end
	local it, new, kind = R.merge(q.S, a, b)
	if not it then toast(p, "These two don't mix. Try other burgers!") return end
	if q.S.tut == 9 then q.S.tut = 10 end
	changed(p); titles(p)
	tell(p, { t = "card", it = it, new = new, head = kind == "secret" and "SECRET BURGER!" or "MERGED! LEVEL " .. it.lv, secret = kind == "secret" })
	if kind == "secret" and new then all({ t = "news", txt = p.DisplayName .. " found a SECRET burger!", col = D.RAR.S.col }) end
	return true
end
function A.mergeAll(p, q)
	local n, again = 0, true
	while again do
		again = false
		for i, a in q.S.shelf do
			for j = i + 1, #q.S.shelf do local b = q.S.shelf[j]; if a.id == b.id and a.lv == b.lv and a.lv < D.MAXLV and a.id ~= "eternal" and not q.locked[a.k] and not q.locked[b.k] then R.merge(q.S, a.k, b.k); n += 1; again = true; break end end
			if again then break end
		end
	end
	if n > 0 then if q.S.tut == 9 then q.S.tut = 10 end; changed(p); titles(p); toast(p, "Merged " .. n .. " time" .. (n > 1 and "s" or "") .. "!", 0x7aff9a) else toast(p, "Nothing to merge right now") end
	return n
end
function A.sell(p, q, k)
	if locked(p, q, k) or q.S.tut < 99 then return end
	local v = R.sell(q.S, k, X()); if not v then return end
	quest(p, "sell", 1); changed(p); toast(p, "Sold for " .. R.fmt(v) .. " coins", 0xffe23b); tell(p, { t = "coins" })
	return true
end
function A.eternalUp(p, q, k)
	if locked(p, q, k) then return end
	local it, asc = R.eternalUp(q.S, k)
	if not it then toast(p, "Not enough coins") return end
	changed(p); if asc then tell(p, { t = "cut", title = "ASCENDED", sub = "Your Eternal Stack reached stage " .. (it.stage + 1), col = 0xfff2a0 }) end
	return true
end
function A.ing(p, q, i, n, sell)
	if type(i) ~= "string" or not q.S.bag[i] or not num(n) then return end
	n = math.clamp(math.floor(n), 1, q.S.bag[i])
	q.S.bag[i] -= n; if q.S.bag[i] <= 0 then q.S.bag[i] = nil end
	if sell then local v = R.ingValue(q.S, i) * n; R.earn(q.S, v); toast(p, "Sold " .. n .. " " .. D.ING[i].n .. " for " .. R.fmt(v), 0xffe23b); tell(p, { t = "coins" }) end
	q.dirty = true
end
function A.sellBag(p, q) -- sells everything no recipe needs
	local keep, v, n = {}, 0, 0
	for _, id in q.S.recipes do for _, i in D.BID[id].ing do keep[i] = (keep[i] or 0) + 1 end end
	for i, c in table.clone(q.S.bag) do local x = c - math.min(c, keep[i] or 0); if x > 0 then v += R.ingValue(q.S, i) * x; n += x; q.S.bag[i] = c - x > 0 and c - x or nil end end
	if n > 0 then R.earn(q.S, v); toast(p, "Sold " .. n .. " for " .. R.fmt(v), 0xffe23b); tell(p, { t = "coins" }) else toast(p, "Nothing extra to sell") end
	q.dirty = true
end
function A.go(p, q, to)
	if q.duel then return end
	if to == "home" then setPlace(p, "home"); move(p, homeCF(q)); if q.S.tut == 5 then q.S.tut = 6 end; q.dirty = true; return true end
	local z = type(to) == "string" and tonumber(string.match(to, "^z(%d)$"))
	if not z or z > 6 or not q.S.zones[z + 1] then return end
	setPlace(p, "z" .. z)
	move(p, CFrame.new(W.zonePos(z) + Vector3.new(rand:NextNumber(-4, 4), 3.6, 15 * U)))
	if q.S.tut == 3 then q.S.tut = 4 end
	if rand:NextNumber() < 0.03 and q.S.tut >= 99 then p:SetAttribute("Neck", workspace:GetServerTimeNow() + 45); q.S.stats.neck = true; titles(p) end
	q.dirty = true
	local l = {}
	for _, r in zones[z].list do table.insert(l, { r.id, r.ing, r.x, r.z }) end
	tell(p, { t = "rl", z = z, l = l })
	return true
end
function A.swing(p, q, fx, fz)
	if not num(fx) or not num(fz) then return end
	if q.stun and os.clock() < q.stun then return end
	if q.duel then if q.duel.swing then q.duel.swing(q.side, fx, fz) end return end
	local z = tonumber(string.match(q.place, "^z(%d)$") or ""); if not z then return end
	local N = D.find(D.NETS, q.S.net)
	if q.swingT and os.clock() < q.swingT then return end
	q.swingT = os.clock() + N.swing + 0.05
	all({ t = "swing", who = p.UserId })
	task.wait((N.swing + 0.12) * 0.45)
	local r0 = root(p); if not r0 or not P[p] then return end
	local c = W.zonePos(z)
	local px, pz = r0.Position.X - c.X, r0.Position.Z - c.Z
	local cand, n = {}, 0
	for _, r in zones[z].list do local dx, dz = r.x - px, r.z - pz; local d = math.sqrt(dx * dx + dz * dz); if d < N.range * U + 3.5 then table.insert(cand, { r, d, d > 0.1 and (dx * fx + dz * fz) / d or 1 }) end end
	table.sort(cand, function(a, b) return a[2] < b[2] end)
	for _, o in cand do
		local r = o[1]
		if (o[3] > 0 or o[2] < 1.6 * U) and n < N.power and not r.gone then
			if r.ing ~= "core" and R.bagCount(q.S) >= R.bagCap(q.S) then tell(p, { t = "bagfull" }); break end
			n += 1; r.gone = true
			table.remove(zones[z].list, table.find(zones[z].list, r))
			local fresh = not q.S.seen[r.ing]
			if r.ing == "core" then q.S.cores += 1; all({ t = "news", txt = p.DisplayName .. " caught an ETERNAL CORE!", col = 0xfff2a0 }) else q.S.bag[r.ing] = (q.S.bag[r.ing] or 0) + 1 end
			q.S.seen[r.ing] = true
			quest(p, "catch", 1)
			zoneTell(z, { t = "rc", id = r.id, who = p.UserId, ing = r.ing, fresh = fresh })
			if q.S.tut == 4 and not next(R.needed(q.S)) then q.S.tut = 5 end
		elseif N.slow > 0 then r.slow = 2.5 end
	end
	if n > 0 then q.dirty = true end
	return n
end
local LISTS = { pot = D.POTS, dice = D.DICE, net = D.NETS }
local function pay(p, q, c) if not R.pay(q.S, c) then toast(p, "Need " .. R.fmt(c) .. " coins", 0xff8a8a) return false end; tell(p, { t = "coins" }) return true end
function A.buy(p, q, kind, id)
	local S = q.S
	if LISTS[kind] then
		local it = D.find(LISTS[kind], id); if not it then return end
		if not S.owned[id] then if not pay(p, q, it.price) then return end; S.owned[id] = true end
		S[kind] = id; changed(p); held(p); return true
	elseif kind == "upg" then
		local u = D.find(D.UPGS, id); if not u or S.upg[id] >= u.max then return end
		if not pay(p, q, R.upgCost(S, id)) then return end
		S.upg[id] += 1; setSpeed(p); changed(p); return true
	elseif kind == "zone" then
		local ok, why = R.buyZone(S, id); if not ok then toast(p, why or "Can't unlock that yet", 0xff8a8a) return end
		dirty(p); tell(p, { t = "cut", title = string.upper(D.ZONES[id].n) .. " UNLOCKED", sub = "New ingredients, new burgers", col = 0x7afff0 }); return true
	elseif kind == "rebirth" then
		if q.boil or next(q.locked) then toast(p, "Finish cooking and trading first") return end
		if not R.rebirthDo(S) then toast(p, "Need " .. R.fmt(R.rebirthCost(S)) .. " coins", 0xff8a8a) return end
		setPlace(p, "home"); setSpeed(p); changed(p); titles(p)
		tell(p, { t = "cut", title = "REBIRTH " .. S.rebirths, sub = "Money x" .. string.format("%.1f", R.rb(S)) .. " forever  +1 Rebirth Token", col = 0xff6af0 }); return true
	elseif kind == "perk" then
		local k = D.find(D.RB_PERKS, id); if not k or S.perks[id] or S.tokens < k.cost then return end
		S.tokens -= k.cost; S.perks[id] = true; setSpeed(p); dirty(p); return true
	elseif kind == "base" then
		local c = D.find(D.BASE_COLS, id); if not c then return end
		if not S.baseOwn[id] then if c.ev and not R.event(now()) then return end; if not pay(p, q, c.price) then return end; S.baseOwn[id] = true end
		S.baseCol = id; changed(p); return true
	elseif kind == "decor" then
		local c = D.find(D.DECOR, id); if not c then return end
		if not S.decor[id] then if c.ev and not R.event(now()) then return end; if not pay(p, q, c.price) then return end; S.decor[id] = true; S.decorOn[id] = true else S.decorOn[id] = not S.decorOn[id] or nil end
		changed(p); return true
	elseif kind == "jet" then
		if not S.jetpack then if not pay(p, q, D.JETPACK_PRICE or 25000) then return end; S.jetpack = true; dirty(p) end
		return true
	elseif kind == "emote" or kind == "emoji" or kind == "afk" then
		local own = ({ emote = "emotes", emoji = "emojis", afk = "afks" })[kind]
		local it = D.find(({ emote = D.EMOTES, emoji = D.EMOJIS, afk = D.AFKS })[kind], id); if not it then return end
		if not S[own][id] then if it.ev and not R.event(now()) then return end; if not pay(p, q, it.price) then return end; S[own][id] = true end
		if kind == "afk" then S.afk = id; pub(p) end
		dirty(p); return true
	end
end
local COSK = { hatType = "hat", face = "face", back = "back" }
function A.look(p, q, k, v)
	local S = q.S
	if k == "body" then local ok = false; for _, b in Char.BODIES do if b.id == v then ok = true end end; if not ok then return end
	elseif k == "skin" or k == "shirt" or k == "pants" or k == "hat" or k == "hair" then if not num(v) or v < 0 or v > 0xffffff then return end; v = math.floor(v)
	elseif k == "eyes" then v = v == "white" and "white" or "dark"
	elseif COSK[k] then
		local it = D.find(D.COS[COSK[k]], v); if not it then return end
		local key = COSK[k] .. ":" .. v
		if it.price > 0 or it.ev then if not S.cos[key] then if it.ev and not R.event(now()) then return end; if not pay(p, q, it.price) then return end; S.cos[key] = true end end
	elseif k == "pet" then
		local it = D.find(D.PETS, v); if not it then return end
		if v ~= "none" and not S.cos["pet:" .. v] then if it.ev and not R.event(now()) then return end; if not pay(p, q, it.price) then return end; S.cos["pet:" .. v] = true end
	else return end
	S.look[k] = v; dress(p); changed(p); return true
end
function A.title(p, q, n) if n == "" or q.S.titles[n] then q.S.title = n; changed(p) return true end end
function A.jet(p, q, on) if q.S.jetpack and q.place == "home" or not on then q.jet = on == true; if p.Character then Char.jetpack(p.Character, q.jet) end; p:SetAttribute("Jet", q.jet) return q.jet end end
function A.emote(p, q, id)
	if id ~= nil and (not q.S.emotes[id] or q.duel and q.duel.phase == "play") then return end
	all({ t = "emote", who = p.UserId, id = id })
	if id then if not q.emoT or os.clock() > q.emoT then q.emoT = os.clock() + 1; quest(p, "emote", 1) end end
	return true
end
function A.afk(p, q, on) all({ t = "afk", who = p.UserId, id = on and q.S.afk or nil }) end
function A.moon(p, q) q.S.stats.moon = true; titles(p); all({ t = "moon", who = p.UserId }) end
function A.spin(p, q) if near(p, W.DICE, 2.4) then q.S.stats.spin = true; titles(p); all({ t = "emote", who = p.UserId, id = "dizzy" }) end end
function A.emoji(p, q, id) if q.S.emojis[id] then all({ t = "emoji", who = p.UserId, id = id }) end end
function A.throw(p, q, dir) if typeof(dir) == "Vector3" and dir.Magnitude < 1.5 and R.xmas(now()) and (not q.sbT or os.clock() > q.sbT) then q.sbT = os.clock() + 0.7; local r = root(p); if r then all({ t = "ball", who = p.UserId, from = r.Position + Vector3.new(0, 1.5, 0), dir = dir }) end end end
-- luck
local function reveal(p, q, prize, why)
	local it, new, sold = R.prize(q.S, prize, X())
	quest(p, "luck", 1); changed(p); titles(p)
	return { it = it, new = new, sold = sold, why = why }
end
function A.crate(p, q, i, free)
	local c = D.CRATES[i]; if not c then return end
	if free then if (q.freeCrates or {})[c.id] and q.freeCrates[c.id] > 0 then q.freeCrates[c.id] -= 1 else return end
	elseif not pay(p, q, math.floor(R.luckBase(q.S, X()) * c.k)) then return end
	local strip = {}
	for n = 1, 34 do strip[n] = R.crateRoll(c) end
	local r = reveal(p, q, strip[30], c.n); r.strip = strip; r.win = 30
	return r
end
function A.machine(p, q)
	local cost = math.floor(R.luckBase(q.S, X()))
	if not pay(p, q, cost) then return end
	local pool = R.luckPool(R.pickW(R.MACHINE))
	local strip = {}
	for k = 1, 3 do strip[k] = {}; for n = 1, 16 do local l = R.luckPool(R.pickW(R.MACHINE)); strip[k][n] = l[rand:NextInteger(1, #l)].id end end
	local r = reveal(p, q, { id = pool[rand:NextInteger(1, #pool)].id }, "BURGER MACHINE")
	r.reels = strip
	all({ t = "machine", who = p.UserId })
	return r
end
function A.wheel(p, q)
	local S, x = q.S, X()
	local free = S.wheel ~= R.day(x.now)
	local segs = R.wheel(S, x)
	if not free and not pay(p, q, math.floor(R.luckBase(S, x) * 8)) then return end
	S.wheel = R.day(x.now)
	local i = R.pickSeg(segs); local s = segs[i]
	local out = { i = i, segs = segs }
	if s.coins then R.earn(S, s.coins); quest(p, "luck", 1) elseif s.crate then q.freeCrates = q.freeCrates or {}; local id = D.CRATES[s.crate].id; q.freeCrates[id] = (q.freeCrates[id] or 0) + 1; out.crate = s.crate; quest(p, "luck", 1) elseif s.burger then out.r = reveal(p, q, { id = s.burger }, "LUCKY WHEEL") end
	q.dirty = true
	return out
end
function A.daily(p, q)
	local r = R.claimDaily(q.S, X()); if not r then return end
	if r.crate then q.freeCrates = q.freeCrates or {}; q.freeCrates[r.crate] = (q.freeCrates[r.crate] or 0) + 1; local _, i = D.find(D.CRATES, r.crate); r.crateI = i end
	q.dirty = true; return r
end
function A.claimQuest(p, q, i)
	local v, allDone = R.claimQuest(q.S, i, X()); if not v then return end
	if allDone then q.freeCrates = q.freeCrates or {}; q.freeCrates.gold = (q.freeCrates.gold or 0) + 1 end
	q.dirty = true; return { coins = v, all = allDone }
end
function A.gift(p, q)
	local sp = workspace.Map:FindFirstChild("Xmas") and workspace.Map.Xmas:FindFirstChild("GiftSpot")
	if not sp or q.S.gift == R.day(now()) or dist(p, sp.Position) > 16 then return end
	q.S.gift = R.day(now())
	local z, S = rand:NextNumber(), q.S
	if z < 0.06 then local l = {}; for _, b in D.B do if b.look.ev == "xmas2026" and D.RI[b.r] <= 3 then table.insert(l, b.id) end end; local r = reveal(p, q, { id = l[rand:NextInteger(1, #l)] }, "CHRISTMAS GIFT!"); return r
	elseif z < 0.45 then local l = {}; for _, i in D.INGO do if D.ING[i].ev == "xmas2026" then table.insert(l, i) end end; local i = l[rand:NextInteger(1, #l)]; S.bag[i] = (S.bag[i] or 0) + 2; toast(p, "Present: 2 " .. D.ING[i].n .. "!", 0xff4a5a)
	else local c = math.max(500, R.ips(S, X()) * 180); R.earn(S, c); toast(p, "Present: " .. R.fmt(c) .. " coins!", 0xffe23b); tell(p, { t = "coins" }) end
	q.dirty = true; return { ok = true }
end
function A.set(p, q, k, v) if (k == "music" or k == "sfx") and num(v) then q.S.settings[k] = math.clamp(v, 0, 1) elseif k == "snow" then q.S.settings.snow = v == true end end
function A.rules(p, q) q.S.rulesOK = true; titles(p) end
function A.seenNew(p, q) q.S.seenNew = #Cfg.Whatsnew end
function A.tut(p, q, step)
	local S = q.S
	if step == "skip" then S.tut = 99; q.dirty = true return end
	if S.tut == 1 and step == 2 then S.tut = 2 elseif S.tut == 8 and step == 9 then S.tut = 9
	elseif S.tut == 10 and step == 99 then S.tut = 99; local it, new = R.give(S, "bacon"); changed(p); tell(p, { t = "card", it = it, new = new, head = "FREE BURGER!" }) end
	if S.tut == 9 and #S.shelf < 2 then S.tut = 10 end
	q.dirty = true
end
function A.code(p, q, c)
	if type(c) ~= "string" then return end
	c = string.upper(string.sub(c, 1, 30)); local g = Cfg.Codes and Cfg.Codes[c]
	if not g then return "That code does not work" end
	if q.S.codes[c] then return "You already used that one" end
	q.S.codes[c] = true
	if g.mins then local v = R.luckBase(q.S, X()) * g.mins; R.earn(q.S, v); toast(p, "Code: +" .. R.fmt(v) .. " coins!", 0xffe23b) end
	if g.crate then q.freeCrates = q.freeCrates or {}; q.freeCrates[g.crate] = (q.freeCrates[g.crate] or 0) + 1; tell(p, { t = "freecrate", i = select(2, D.find(D.CRATES, g.crate)) }) end
	q.dirty = true; return "Code used!"
end
local function filter(p, txt) local ok, r = pcall(function() return TextService:FilterStringAsync(txt, p.UserId):GetNonChatStringForBroadcastAsync() end); return ok and r or nil end
function A.bug(p, q, txt) if type(txt) ~= "string" or #txt < 3 or q.bugT and os.clock() < q.bugT then return "Wait a bit first" end; q.bugT = os.clock() + 60; local f = filter(p, string.sub(txt, 1, 300)); if not f then return "Couldn't send, try again" end; task.spawn(Store.bug, { n = p.Name, t = now(), x = f }) return "Sent! Thanks" end

-- ================= trading =================
local function other(tr, p) return tr.a == p and tr.b or tr.a end
local function tradeState(tr) for _, p in { tr.a, tr.b } do local o = other(tr, p); tell(p, { t = "trade", with = o.DisplayName, uid = o.UserId, mine = tr.offer[p], theirs = tr.items[o], theirCoins = tr.coins[o], myCoins = tr.coins[p], myOk = tr.acc[p], theirOk = tr.acc[o], lock = math.max(0, (tr.lock[p] or 0) - os.clock()) }) end end
local function freeLocks(p) local q = P[p]; if q then q.locked = {}; q.trade = nil end end
function cancelTrade(tr, why) for _, p in { tr.a, tr.b } do freeLocks(p); tell(p, { t = "tradeEnd", why = why }) end end
function A.ask(p, q, uid, kind)
	local o = byUid[uid]
	if not o or o == p or (kind ~= "trade" and kind ~= "duel") then return end
	local oq = P[o]
	if q.trade or q.duel or oq.trade or oq.duel then toast(p, "Somebody is busy right now") return end
	if q.S.tut < 99 or oq.S.tut < 99 then toast(p, "Finish the tutorial first") return end
	if q.askT and os.clock() < q.askT then toast(p, "Wait a second") return end
	q.askT = os.clock() + 3
	oq.asks = oq.asks or {}; oq.asks[p.UserId .. kind] = os.clock() + 20
	tell(o, { t = "ask", kind = kind, from = p.DisplayName, uid = p.UserId }); toast(p, "Asked " .. o.DisplayName .. "...")
end
local startDuel
function A.answer(p, q, uid, kind, yes)
	local o = byUid[uid]; local key = tostring(uid) .. tostring(kind)
	if not o or not q.asks or not q.asks[key] or os.clock() > q.asks[key] then return end
	q.asks[key] = nil
	if not yes then toast(o, p.DisplayName .. " said no") return end
	local oq = P[o]; if q.trade or q.duel or oq.trade or oq.duel then return end
	if kind == "trade" then
		local tr = { a = o, b = p, offer = { [o] = {}, [p] = {} }, items = { [o] = {}, [p] = {} }, coins = { [o] = 0, [p] = 0 }, acc = {}, lock = {} }
		q.trade, oq.trade = tr, tr; tradeState(tr)
	else startDuel(o, p) end
end
function A.offer(p, q, ks, coins)
	local tr = q.trade; if not tr or type(ks) ~= "table" or not num(coins) then return end
	local l, items, seen = {}, {}, {}
	for i = 1, 4 do local it = ks[i] and R.byK(q.S, ks[i]); if it and not seen[it.k] then seen[it.k] = true; table.insert(l, it.k); table.insert(items, it) end end
	tr.offer[p], tr.items[p] = l, items; tr.coins[p] = math.clamp(math.floor(coins), 0, math.floor(q.S.coins))
	q.locked = seen; tr.acc = {}; tr.lock = { [tr.a] = os.clock() + 2, [tr.b] = os.clock() + 2 }
	tradeState(tr)
end
function A.tradeNo(p, q) if q.trade then cancelTrade(q.trade, p.DisplayName .. " cancelled") end end
function A.tradeOk(p, q)
	local tr = q.trade; if not tr or os.clock() < (tr.lock[p] or 0) then return end
	local o = other(tr, p); local oq = P[o]
	tr.acc[p] = true
	if not tr.acc[o] then tr.lock[o] = math.max(tr.lock[o] or 0, os.clock() + 2); tradeState(tr) return end
	if #tr.offer[p] + #tr.offer[o] + tr.coins[p] + tr.coins[o] == 0 then tr.acc = {}; tradeState(tr) return end
	local why
	for _, z in { p, o } do
		local zq, w = P[z], other(tr, z)
		if zq.S.coins < tr.coins[z] then why = z.DisplayName .. " doesn't have the coins" end
		for _, k in tr.offer[z] do if not R.byK(zq.S, k) then why = "A burger is gone" end end
		if #zq.S.shelf - #tr.offer[z] + #tr.offer[w] > math.max(R.shelfCap(zq.S), #zq.S.shelf) then why = z.DisplayName .. "'s shelf is too full" end
	end
	if why then tr.acc = {}; toast(p, why, 0xff8a8a); toast(o, why, 0xff8a8a); tradeState(tr) return end
	local moved = {}
	for _, z in { p, o } do moved[z] = {}; for _, k in tr.offer[z] do local it, i = R.byK(P[z].S, k); table.remove(P[z].S.shelf, i); table.insert(moved[z], it) end; P[z].S.coins -= tr.coins[z] end
	for _, z in { p, o } do local w, S = other(tr, z), P[z].S; for _, it in moved[w] do it.k = S.nextK; S.nextK += 1; table.insert(S.shelf, it); S.book[it.id] = true end; R.earn(S, tr.coins[w]); S.stats.trades = (S.stats.trades or 0) + 1 end
	for _, z in { p, o } do local w = other(tr, z); freeLocks(z); changed(z); titles(z); tell(z, { t = "tradeEnd", ok = true, got = moved[w], coins = tr.coins[w] }) end
	for _, z in { p, o } do local zq = P[z]; if zq.saved then task.spawn(Store.save, z.UserId, zq.S) end end
end

-- ================= duels =================
local BX, ROUND, WIN = 14 * U, 180, 3
local arenas = {}
local function duelInfo(d) return { names = { d.p[1].DisplayName, d.p[2].DisplayName }, uids = { d.p[1].UserId, d.p[2].UserId }, bets = { d.bet[1] or false, d.bet[2] or false }, mode = d.mode, score = d.score, acc = { d.acc[1] or false, d.acc[2] or false }, phase = d.phase, arena = d.arena, id = d.id } end
local function dAll(d, m) for _, p in d.p do tell(p, m) end; for p in d.watch do tell(p, m) end end
local function duelState(d) for i, p in d.p do local m = duelInfo(d); m.t = "duel"; m.side = i; m.lock = math.max(0, d.lock[i] - os.clock()); tell(p, m) end end
local function board()
	local l = {}
	for _, d in duels do if d.phase == "play" then table.insert(l, { id = d.id, a = d.p[1].DisplayName, b = d.p[2].DisplayName, s = d.score }) end end
	workspace:SetAttribute("Duels", Http:JSONEncode(l))
end
local dn = 0
function startDuel(a, b)
	local ar; for i = 1, W.ARENAS do if not arenas[i] then ar = i; break end end
	if not ar then toast(a, "All duel fields are full, try again soon"); toast(b, "All duel fields are full, try again soon") return end
	dn += 1
	local d = { id = dn, p = { a, b }, arena = ar, bet = {}, acc = {}, lock = { 0, 0 }, score = { 0, 0 }, carry = {}, mode = "b", phase = "setup", watch = {}, rem = {} }
	arenas[ar] = d; duels[dn] = d
	P[a].duel, P[a].side, P[b].duel, P[b].side = d, 1, d, 2
	duelState(d)
end
local function closeDuel(d, why)
	if d.phase == "dead" then return end
	d.phase = "dead"; arenas[d.arena] = nil; duels[d.id] = nil
	for _, p in d.p do local q = P[p]; if q and q.duel == d then q.duel = nil; q.side = nil; q.locked = {}; q.stun = nil; if q.place ~= "home" and string.sub(q.place, 1, 1) == "d" then setPlace(p, "home"); move(p, homeCF(q)) end; setSpeed(p); held(p); tell(p, { t = "duelEnd", why = why }) end end
	for p in d.watch do if P[p] then P[p].watch = nil; setPlace(p, "home"); move(p, homeCF(P[p])) end; tell(p, { t = "duelEnd", why = "The duel is over" }) end
	board()
end
function A.duelSet(p, q, k, v)
	local d = q.duel; if not d or d.phase ~= "setup" then return end
	local i = q.side
	if k == "mode" then d.mode = v == "bm" and "bm" or "b" elseif k == "bet" then local it = R.byK(q.S, v); if not it then return end; d.bet[i] = it; q.locked = { [it.k] = true } else return end
	d.acc = {}; d.lock = { os.clock() + 2, os.clock() + 2 }; duelState(d)
end
local newRound
function A.duelNo(p, q)
	local d = q.duel; if not d then return end
	if d.phase == "play" then endDuel(d, 3 - q.side, "gave up") else closeDuel(d, p.DisplayName .. " left") end
end
function A.duelOk(p, q)
	local d = q.duel; if not d then return end
	local i = q.side
	if d.phase == "over" then d.rem[i] = true; if d.rem[1] and d.rem[2] then d.phase = "setup"; d.bet = {}; d.acc = {}; d.rem = {}; d.score = { 0, 0 }; for _, z in d.p do P[z].locked = {} end; duelState(d) else tell(d.p[3 - i], { t = "rematch", from = p.DisplayName }) end return end
	if d.phase ~= "setup" or not d.bet[i] or os.clock() < d.lock[i] then return end
	d.acc[i] = true; d.lock[3 - i] = math.max(d.lock[3 - i], os.clock() + 2)
	if d.acc[1] and d.acc[2] then
		d.phase = "play"; d.score = { 0, 0 }; d.first = true
		for _, z in d.p do setPlace(z, "d" .. d.arena); P[z].jet = false; if z.Character then Char.jetpack(z.Character, false) end; z:SetAttribute("Jet", false) end
		local m = duelInfo(d); m.t = "duelStart"; for s, z in d.p do m.side = s; m.shelf = nil; tell(z, m) end
		board(); newRound(d)
	else duelState(d) end
end
local function carrySet(d) for s, p in d.p do local on = d.carry[3 - s] == s; p:SetAttribute("Carry", on and d.bet[3 - s] and Http:JSONEncode(d.bet[3 - s]) or nil) end; dAll(d, { t = "carry", carry = { d.carry[1] or 0, d.carry[2] or 0 } }) end
local function drop(d, s) if d.carry[3 - s] == s then d.carry[3 - s] = nil; carrySet(d) return true end end
function newRound(d)
	d.live = false; d.carry = {}; d.tok = (d.tok or 0) + 1
	local tok, c = d.tok, W.arenaPos(d.arena)
	carrySet(d)
	for s, p in d.p do local q = P[p]; if q then q.stun = nil; local x = s == 1 and -BX + 3 * U or BX - 3 * U; move(p, CFrame.lookAt(c + Vector3.new(x, 3.6, 0), c + Vector3.new(0, 3.6, 0))); local hm = hum(p); if hm then hm.WalkSpeed = 0 end end end
	local wait = d.first and 6.5 or 3.5; d.first = false
	dAll(d, { t = "round", score = d.score, wait = wait })
	task.delay(wait, function()
		if d.tok ~= tok or d.phase ~= "play" then return end
		d.live = true; d.ends = os.clock() + ROUND
		for _, p in d.p do setSpeed(p) end
		dAll(d, { t = "go", time = ROUND })
		task.delay(ROUND, function() if d.tok == tok and d.live and d.phase == "play" then dAll(d, { t = "toast", txt = "TIME'S UP! New round" }); newRound(d) end end)
	end)
	d.swing = function(s, fx, fz)
		if not d.live then return end
		local p, o = d.p[s], d.p[3 - s]; local q, oq = P[p], P[o]
		if not q or not oq or q.swingT and os.clock() < q.swingT then return end
		q.swingT = os.clock() + 0.42; dAll(d, { t = "swing", who = p.UserId })
		task.wait(0.14)
		local r, ro = root(p), root(o); if not r or not ro or not d.live then return end
		local v = (ro.Position - r.Position) * Vector3.new(1, 0, 1); local dd = v.Magnitude
		if dd < 2.8 * U + 2 and (dd < 2 or (v.X * fx + v.Z * fz) / dd > 0) then
			oq.stun = os.clock() + 0.5; setSpeed(o); task.delay(0.52, setSpeed, o)
			local dropped = drop(d, 3 - s)
			local kv = dd > 0.1 and v.Unit or Vector3.new(fx, 0, fz)
			dAll(d, { t = "hit", to = o.UserId, k = kv, drop = dropped })
		end
	end
end
function A.squirt(p, q, fx, fz)
	local d = q.duel; if not d or not d.live or d.mode ~= "bm" or not num(fx) or not num(fz) then return end
	if q.sqT and os.clock() < q.sqT or q.stun and os.clock() < q.stun then return end
	local l = math.sqrt(fx * fx + fz * fz); if l < 0.1 then return end; fx /= l; fz /= l
	q.sqT = os.clock() + 3.5
	local r = root(p); if not r then return end
	local s0, o = r.Position, d.p[3 - q.side]
	dAll(d, { t = "squirt", who = p.UserId, from = s0, dir = Vector3.new(fx, 0, fz) })
	local ro = root(o); if not ro then return end
	local v = ro.Position - s0; local along = v.X * fx + v.Z * fz
	if along <= 0 or along > 15.4 * U then return end
	task.wait(along / (14 * U))
	ro = root(o); if not ro or not d.live or not P[o] then return end
	v = ro.Position - s0
	if v.X * fx + v.Z * fz > -1 and math.abs(v.X * fz - v.Z * fx) < 1.2 * U then P[o].stun = os.clock() + 2.5; setSpeed(o); task.delay(2.55, setSpeed, o); drop(d, 3 - q.side); dAll(d, { t = "mustard", to = o.UserId }) end
end
local function stepDuel(d)
	if not d.live then return end
	local c = W.arenaPos(d.arena)
	for s, p in d.p do
		local r, q = root(p), P[p]
		if r and q and not (q.stun and os.clock() < q.stun) then
			local mine = c + Vector3.new(s == 1 and -BX or BX, 0, 0); local theirs = c + Vector3.new(s == 1 and BX or -BX, 0, 0)
			if d.carry[3 - s] == s then
				if ((r.Position - mine) * Vector3.new(1, 0, 1)).Magnitude < 2.4 * U then
					d.live = false; d.score[s] += 1; dAll(d, { t = "point", who = s, score = d.score }); board()
					task.delay(2.5, function() if d.phase ~= "play" then return end; if d.score[s] >= WIN then endDuel(d, s, "score") else newRound(d) end end)
					return
				end
			elseif ((r.Position - theirs) * Vector3.new(1, 0, 1)).Magnitude < 2.6 * U then d.carry[3 - s] = s; carrySet(d) end
		end
	end
end
function endDuel(d, w, why)
	if d.phase ~= "play" then closeDuel(d, why == "left" and "They left" or why) return end
	d.phase = "over"; d.live = false; d.tok += 1
	d.carry = {}; carrySet(d)
	local a, b = d.p[w], d.p[3 - w]; local qa, qb = P[a], P[b]
	local won
	if qa and qb and d.bet[3 - w] then
		local it, i = R.byK(qb.S, d.bet[3 - w].k)
		if it then table.remove(qb.S.shelf, i); it.k = qa.S.nextK; qa.S.nextK += 1; table.insert(qa.S.shelf, it); qa.S.book[it.id] = true; won = it end
		qa.S.dwins += 1; qb.S.dlosses += 1
		quest(a, "duel", 1); titles(a); changed(a); changed(b)
		for _, z in d.p do if P[z].saved then task.spawn(Store.save, z.UserId, P[z].S) end; P[z].locked = {} end
	end
	for s, p in d.p do tell(p, { t = "duelOver", win = s == w, why = why, it = won, score = d.score }) end
	for p in d.watch do tell(p, { t = "toast", txt = a.DisplayName .. " won the duel!", col = 0xffd21f }) end
	all({ t = "news", txt = a.DisplayName .. " beat " .. b.DisplayName .. " " .. d.score[w] .. "-" .. d.score[3 - w] .. "!", col = 0xffd21f })
	board()
	if why == "left" then task.delay(4, closeDuel, d, "Duel over") else task.delay(25, function() if d.phase == "over" then closeDuel(d, "Duel over") end end) end
end
function A.watch(p, q, id)
	local d = duels[id]; if not d or d.phase ~= "play" or q.duel or q.trade then return end
	d.watch[p] = true; q.watch = d; setPlace(p, "w" .. d.arena); move(p, CFrame.new(W.arenaPos(d.arena) + Vector3.new(rand:NextNumber(-20, 20), 9, 13.6 * U)))
	local m = duelInfo(d); m.t = "watching"; tell(p, m); return true
end
function A.watchStop(p, q) if q.watch then q.watch.watch[p] = nil; q.watch = nil; setPlace(p, "home"); move(p, homeCF(q)) end end

-- ================= weather, party, admin =================
local function setWeather(id)
	local w = id and D.find(D.WEATHER, id)
	if not w then local t = {}; for _, z in D.WEATHER do t[z.id] = z.w end; w = D.find(D.WEATHER, R.pickW(t)) end
	world.weather = w.id; world.weatherT = os.clock() + 60; workspace:SetAttribute("Weather", w.id)
	all({ t = "weather", id = w.id })
end
local function setParty(id, secs)
	world.party = id; world.partyT = os.clock() + (secs or 60); workspace:SetAttribute("Party", id)
	for p in P do setSpeed(p); local c = p.Character; if c then pcall(function() c:ScaleTo(id == "giant" and 2.2 or 1) end); local hm = hum(p); if hm then hm.HipHeight = Char.HIP * (id == "giant" and 2.2 or 1) end end end
	if id then all({ t = "party", id = id, secs = secs or 60 }) end
end
local function setAbuse(mins) world.abuse = mins > 0; world.abuseT = os.clock() + mins * 60; workspace:SetAttribute("AbuseEnd", mins > 0 and workspace:GetServerTimeNow() + mins * 60 or nil); if mins > 0 then all({ t = "abuse", mins = mins }) end end
function A.rain(p, q) if world.party ~= "burgerrain" or q.rainT and os.clock() < q.rainT then return end; q.rainT = os.clock() + 0.35; local v = math.max(20, R.ips(q.S, X()) * 4); R.earn(q.S, v); q.dirty = true; return v end
local function apply(m)
	if m.c == "abuse" then setAbuse(m.n) elseif m.c == "party" then setParty(m.id, m.n) elseif m.c == "weather" then setWeather(m.id) elseif m.c == "notice" then all({ t = "notice", txt = m.txt })
	elseif m.c == "role" then roleCache = Store.roles(); for p, q in P do q.rank = rankOf(p); pub(p); tell(p, { t = "rank", rank = q.rank }) end end
end
local function everywhere(m) if Run:IsStudio() or not pcall(function() Msg:PublishAsync("cookburgers", Http:JSONEncode(m)) end) then apply(m) end end
task.spawn(function() if not Run:IsStudio() then pcall(function() Msg:SubscribeAsync("cookburgers", function(d) local ok, m = pcall(Http.JSONDecode, Http, d.Data); if ok then apply(m) end end) end) end end)
local NEED = { give = 3, giveall = 3, coins = 3, abuse = 3, partyall = 3, weatherall = 3, role = 3, notice = 3, ban = 2, unban = 2, party = 2, weather = 2, kick = 1, warn = 1, tp = 1, bring = 1, say = 2, bugs = 1, freeze = 2 }
function A.admin(p, q, c, a, b, d2, e)
	local my = RANK[q.rank] or 0
	if not NEED[c] or my < NEED[c] then return "You can't do that" end
	local o = num(a) and byUid[a]; local oq = o and P[o]
	if (c == "kick" or c == "warn" or c == "ban") and o and (RANK[oq.rank] or 0) >= my and o ~= p then return "You can't do that to them" end
	if c == "give" or c == "giveall" then
		if not D.BID[b] then return "Pick a burger" end
		local mut = D.MUTX[d2] and d2 or nil; local lv = num(e) and math.clamp(math.floor(e), 1, D.MAXLV) or 1
		for z, zq in P do if c == "giveall" or z == o then if #zq.S.shelf < R.shelfCap(zq.S) + 2 then local it, new = R.give(zq.S, b, mut, lv); if b == "eternal" then it.stage, it.layers = 0, 1 end; changed(z); titles(z); tell(z, { t = "card", it = it, new = new, head = "A GIFT FROM THE KITCHEN!" }) end end end
		return "Given"
	elseif c == "coins" then if not oq or not num(b) then return end; R.earn(oq.S, math.clamp(b, 0, 1e30)); dirty(o); tell(o, { t = "coins" }); toast(o, "You got " .. R.fmt(b) .. " coins!", 0xffe23b) return "Done"
	elseif c == "abuse" then everywhere({ c = "abuse", n = math.clamp(tonumber(a) or 0, 0, 120) }) return "Admin Abuse on every server"
	elseif c == "party" or c == "partyall" then if a ~= nil and not D.find(D.PARTIES, a) then return end; if c == "party" then setParty(a, 90) else everywhere({ c = "party", id = a, n = 90 }) end return "Party!"
	elseif c == "weather" or c == "weatherall" then if not D.find(D.WEATHER, a) then return end; if c == "weather" then setWeather(a) else everywhere({ c = "weather", id = a }) end return "Weather changed"
	elseif c == "notice" or c == "say" then if type(a) ~= "string" then return end; local f = filter(p, string.sub(a, 1, 160)); if not f then return "Couldn't send" end; if c == "say" then all({ t = "notice", txt = f }) else everywhere({ c = "notice", txt = f }) end return "Sent"
	elseif c == "role" then local uid = tonumber(a) or (type(a) == "string" and select(2, pcall(function() return Players:GetUserIdFromNameAsync(a) end))); if not num(uid) then return "Name not found" end; Store.setRole(uid, (b == "admin" or b == "mod") and b or nil); everywhere({ c = "role" }) return "Role saved"
	elseif c == "warn" then if not o then return end; oq.warns += 1; tell(o, { t = "warn", n = oq.warns }); if oq.warns >= 3 then o:Kick("Kicked: 3 warnings") end return "Warned (" .. oq.warns .. "/3)"
	elseif c == "kick" then if o then o:Kick("You were kicked by the staff") end return "Kicked"
	elseif c == "ban" then
		local uid = o and a or (type(a) == "string" and select(2, pcall(function() return Players:GetUserIdFromNameAsync(a) end)))
		if not num(uid) then return "Name not found" end
		if roleCache[tostring(uid)] and my < 3 or uid == game.CreatorId then return "You can't ban them" end
		local ok = pcall(function() Players:BanAsync({ UserIds = { uid }, Duration = num(b) and b or -1, DisplayReason = "Banned from Cook Burgers", PrivateReason = "by " .. p.Name }) end) return ok and "Banned" or "Ban did not work"
	elseif c == "unban" then local ok, uid = pcall(function() return Players:GetUserIdFromNameAsync(a) end); if not ok then return "Name not found" end; ok = pcall(function() Players:UnbanAsync({ UserIds = { uid } }) end) return ok and "Unbanned" or "Did not work"
	elseif c == "tp" and o and not q.duel then local r = root(o); if r then setPlace(p, string.sub(oq.place, 1, 1) == "d" and "w" .. string.sub(oq.place, 2) or oq.place); move(p, r.CFrame * CFrame.new(4, 0, 4)) end return "Moved"
	elseif c == "bring" and o and not oq.duel and not q.duel then local r = root(p); if r then setPlace(o, q.place); move(o, r.CFrame * CFrame.new(4, 0, 4)) end return "Brought"
	elseif c == "freeze" then world.freeze = not world.freeze; for z in P do setSpeed(z) end return world.freeze and "Everyone frozen" or "Unfrozen"
	elseif c == "bugs" then return Store.bugs() end
end

-- ================= buying with Robux =================
Market.PromptGamePassPurchaseFinished:Connect(function(p, id, ok) local q = P[p]; if not ok or not q then return end; for _, g in Cfg.Passes do if g.id == id then q.S.pass[g.key] = true; changed(p); tell(p, { t = "cut", title = g.n, sub = "Thank you!", col = 0xffd21f }) end end end)
Market.ProcessReceipt = function(r)
	local p = Players:GetPlayerByUserId(r.PlayerId); local q = p and P[p]
	if not q or not q.saved then return Enum.ProductPurchaseDecision.NotProcessedYet end
	q.S.receipts = q.S.receipts or {}
	if table.find(q.S.receipts, r.PurchaseId) then return Enum.ProductPurchaseDecision.PurchaseGranted end
	local g; for _, z in Cfg.Products do if z.id == r.ProductId and z.id > 0 then g = z end end
	if not g then return Enum.ProductPurchaseDecision.NotProcessedYet end
	local v = 0
	if g.mins then v = R.luckBase(q.S, X()) * g.mins; R.earn(q.S, v) end
	table.insert(q.S.receipts, r.PurchaseId); while #q.S.receipts > 60 do table.remove(q.S.receipts, 1) end
	if not Store.save(p.UserId, q.S) then
		-- not saved: take it back so Roblox tries again later
		q.S.coins = math.max(0, q.S.coins - v); table.remove(q.S.receipts, table.find(q.S.receipts, r.PurchaseId))
		return Enum.ProductPurchaseDecision.NotProcessedYet
	end
	if g.party then setParty(g.party, 90); all({ t = "news", txt = p.DisplayName .. " started a party!", col = 0xff6af0 }) end
	if g.mins then tell(p, { t = "coins" }); toast(p, "+" .. R.fmt(v) .. " coins! Thank you!", 0xffe23b) end
	changed(p)
	return Enum.ProductPurchaseDecision.PurchaseGranted
end

-- ================= the wire =================
Do.OnServerInvoke = function(p, name, ...)
	if name == "ready" then ready[p] = true; if P[p] and P[p].hello then tell(p, P[p].hello) end return end
	local q = P[p]
	if not q or type(name) ~= "string" or not A[name] then return nil end
	local t = os.clock()
	q.tok = math.min(25, q.tok + (t - q.tokT) * 12); q.tokT = t
	if q.tok < 1 then return nil end
	q.tok -= 1; q.moved = t
	return A[name](p, q, ...)
end

-- ================= loops =================
task.spawn(function() -- money, weather, quests: once a second
	local n, nextWeather = 0, os.clock() + 120 + rand:NextNumber() * 90
	while true do
		task.wait(1); n += 1
		local x, t = X(), os.clock()
		if world.weather and t > world.weatherT then world.weather = nil; workspace:SetAttribute("Weather", nil); nextWeather = t + 150 + rand:NextNumber() * 150 elseif not world.weather and t > nextWeather then setWeather() end
		if world.party and t > world.partyT then setParty(nil) end
		if world.abuse and t > world.abuseT then setAbuse(0) elseif world.abuse and not world.weather and n % 20 == 0 then setWeather() end
		for p, q in P do
			local S = q.S
			R.earn(S, R.ips(S, x)); S.played += 1
			local d = R.questAdd(S, "play", 1, x.now); if d then tell(p, { t = "quest", n = d }) end
			if n % 5 == 0 then local ls = p:FindFirstChild("leaderstats"); if ls then ls.Coins.Value = R.fmt(S.coins) end; titles(p) end
			tell(p, { t = "c", c = S.coins, b = S.best })
			if q.saved and (n + q.kitchen * 7) % 90 == 0 then task.spawn(function() Store.save(p.UserId, S); Store.top(p.UserId, S) end) end
		end
	end
end)
task.spawn(function() -- send saves to screens a few times a second when something changed
	while true do task.wait(0.15); for p, q in P do if q.dirty then q.dirty = false; tell(p, { t = "S", S = q.S, fc = q.freeCrates }) end end end
end)
task.spawn(function() while true do local t = Store.tops(); workspace:SetAttribute("Tops", Http:JSONEncode(t)); task.wait(120) end end)
local acc = 0
Run.Heartbeat:Connect(function(dt)
	acc += dt
	if acc < 0.1 then return end
	local s = math.min(acc, 0.25); acc = 0
	for z = 0, 6 do stepRunners(z, s) end
	for _, d in duels do if d.phase == "play" then stepDuel(d) end end
	for p, q in P do local r = root(p); if r and r.Position.Y < -40 then move(p, spot(q)) end end
end)
