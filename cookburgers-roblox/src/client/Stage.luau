--!nocheck
-- Everything that moves in the world: kitchens, pots, dice, runners, weather, sky, parties
local RS = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local Lighting = game:GetService("Lighting")
local TS = game:GetService("TweenService")
local Http = game:GetService("HttpService")
local Sh = RS.Shared
local D, K, G, W, R, Char = require(Sh.Data), require(Sh.Build), require(Sh.Burger), require(Sh.World), require(Sh.Rules), require(Sh.Char)
local UI, Snd, H, C = require(script.Parent.UI), require(script.Parent.Sound), require(script.Parent.People), require(script.Parent.State)
local V, CF, A = Vector3.new, CFrame.new, CFrame.Angles
local U, NEON = W.U, { mat = Enum.Material.Neon, shadow = false }
local sin, cos, abs, pi, rnd = math.sin, math.cos, math.abs, math.pi, math.random
local map = workspace:WaitForChild("Map")
local fold = Instance.new("Folder"); fold.Name = "Moving"; fold.Parent = workspace
local St = { fold = fold, runners = {}, time = 0 }

-- ===== little bits that fly around =====
local bits = {}
function St.bit(kind, pos, size, color, vel, life, opt)
	if #bits > 260 then return end
	opt = opt or {}
	local p = K.part(fold, kind, V(size, size, size), CF(pos), color, { mat = opt.neon and Enum.Material.Neon or nil, shadow = false })
	table.insert(bits, { p = p, v = vel, t = 0, life = life, g = opt.g or 40, s = size, rot = V(rnd() * 8, rnd() * 8, rnd() * 8), grow = opt.grow })
	return p
end
function St.burst(pos, colors, n, sp, opt)
	for i = 1, n do local a, u = rnd() * 6.283, rnd(); St.bit(i % 3 == 0 and "box" or "ball", pos, 0.25 + rnd() * 0.45, colors[i % #colors + 1], V(cos(a) * sp * (0.4 + u * 0.6), sp * (0.6 + rnd()), sin(a) * sp * (0.4 + u * 0.6)), 0.6 + rnd() * 0.6, opt) end
end
local CONF = { 0xff4a5a, 0xffd21f, 0x3ac06a, 0x3ab0ff, 0xb06aff, 0xff8a1a }
St.CONF = CONF
local flies = {}
-- something flies in a curve from one spot to another
function St.fly(o, from, to, time, high, done, scale) table.insert(flies, { o = o, a = from, b = to, t = 0, T = time, h = high, done = done, s = scale }) end
local texts = {}
function St.text(pos, txt, color, big)
	local a = Instance.new("Part"); a.Anchored = true; a.CanCollide = false; a.CanQuery = false; a.Transparency = 1; a.Size = V(0.1, 0.1, 0.1); a.CFrame = CF(pos); a.Parent = fold
	local g = UI.new("BillboardGui", a, { Size = UDim2.fromScale(big and 14 or 8, big and 2.6 or 1.6), LightInfluence = 0, AlwaysOnTop = true })
	local l = UI.text(g, txt, 20, { Size = UDim2.fromScale(1, 1), TextScaled = true, Font = UI.BIG, col = color or 0xffffff, out = 3 })
	table.insert(texts, { a = a, l = l, t = 0, p = pos, L = big and 2 or 1.3 })
end

-- ===== kitchens =====
local function pack(folder, cf) return function(kind, x, y, z, sx, sy, sz, c, opt, rot) return K.part(folder, kind, V(sx, sy, sz) * U, cf * CF(x * U, y * U, z * U) * (rot or CF()), c, opt) end end
local GOLDY = { mat = Enum.Material.Metal, refl = 0.25 }
local DECOR = {}
function DECOR.flowers(p) for k = 0, 5 do local x, z = (k < 3 and -1 or 1) * 8.4, -2 + (k % 3) * 2.2; p("cyl", x, 0.5, z, 0.8, 0.6, 0, 0xc8643a); for i = 0, 4 do local a = i * 1.257; p("ball", x + cos(a) * 0.2, 1.05 + (i % 2) * 0.15, z + sin(a) * 0.2, 0.3, 0.3, 0.3, CONF[(i + k) % 6 + 1]) end; p("ball", x, 0.85, z, 0.65, 0.45, 0.65, 0x3aa03a) end end
function DECOR.lamp(p) for _, s in { -1, 1 } do p("cyl", s * 7, 2.2, 7.3, 0.2, 4, 0, 0x2a2a3a); p("cyl", s * 7, 0.4, 7.3, 0.7, 0.4, 0, 0x2a2a3a); local l = p("ball", s * 7, 4.4, 7.3, 0.8, 0.8, 0.8, 0xfff2b0, NEON); UI.new("PointLight", l, { Color = K.col(0xffe0a0), Range = 22, Brightness = 1.4 }); p("cone", s * 7, 4.95, 7.3, 1, 0.4, 1, 0x2a2a3a) end end
function DECOR.flag(p) p("cyl", -8.4, 3.2, 3.6, 0.16, 6, 0, 0xc8ccd8, GOLDY); p("ball", -8.4, 6.3, 3.6, 0.34, 0.34, 0.34, 0xffd21f, GOLDY); for i = 0, 5 do local q = p("box", -8.1 + i * 0.42, 5.4, 3.6, 0.44, 1.5, 0.08, i % 2 == 0 and 0xe0263f or 0xffffff); q.Name = "Flag" .. i end end
function DECOR.gnome(p) p("ball", 6.6, 0.8, 5.4, 1, 1.1, 0.9, 0x2a6ad0); p("ball", 6.6, 1.6, 5.4, 0.8, 0.8, 0.8, 0xffd2a8); p("ball", 6.6, 1.35, 5.62, 0.75, 0.7, 0.5, 0xffffff); p("cone", 6.6, 2.4, 5.4, 0.95, 1.2, 0.95, 0xe0263f); p("ball", 6.6, 1.68, 5.84, 0.22, 0.22, 0.22, 0xff9a8a); for _, s in { -1, 1 } do p("ball", 6.6 + s * 0.17, 1.82, 5.76, 0.1, 0.16, 0.08, 0x1a1a1a); p("ball", 6.6 + s * 0.28, 0.3, 5.6, 0.4, 0.3, 0.6, 0x5a3218) end end
function DECOR.fountain(p) p("cyl", 6.9, 0.45, -0.9, 2.6, 0.5, 0, 0x9aa0b0); p("cyl", 6.9, 0.7, -0.9, 2.2, 0.1, 0, 0x3ab0ff, { mat = Enum.Material.Glass, tr = 0.2 }); p("cyl", 6.9, 1.1, -0.9, 0.4, 1.2, 0, 0x9aa0b0); p("cyl", 6.9, 1.7, -0.9, 1.2, 0.2, 0, 0xb0b6c4); for i = 0, 7 do local a = i / 8 * 6.283; local q = p("ball", 6.9 + cos(a) * 0.6, 1.5, -0.9 + sin(a) * 0.6, 0.16, 0.6, 0.16, 0x9af2ff, NEON); q.Name = "Drop" end end
function DECOR.neon(p) for i, q in { { -0.9, 0xff4ad8 }, { 0, 0xffe23b }, { 0.9, 0x4affff } } do p("ring", q[1] * 2.4, 7.6, -6, 1.8, 0.8, 1.8, q[2], NEON, A(pi / 2, 0, 0)); p("ball", q[1] * 2.4, 7.75, -6, 0.9, 0.5, 0.3, q[2], NEON); p("box", q[1] * 2.4, 7.4, -6, 0.9, 0.14, 0.3, q[2], NEON) end; for _, s in { -1, 1 } do p("cyl", s * 2.4, 6.4, -6, 0.12, 1.4, 0, 0x3a3a44) end end
function DECOR.statue(p) p("cyl", -6.7, 0.5, 5.7, 1.8, 0.7, 0, 0xf4f4f8); local g = 0xffc23a; p("cyl", -6.7, 1.15, 5.7, 1.5, 0.45, 0, g, GOLDY); p("cyl", -6.7, 1.5, 5.7, 1.65, 0.28, 0, g, GOLDY); p("cyl", -6.7, 1.75, 5.7, 1.8, 0.14, 0, g, GOLDY); p("ball", -6.7, 1.9, 5.7, 1.6, 1.3, 1.6, g, GOLDY); p("cone", -6.7, 2.85, 5.7, 0.6, 0.6, 0.6, g, GOLDY) end
function DECOR.xtree(p) p("cyl", 7.2, 0.6, 3.6, 0.4, 0.8, 0, 0x7a4a22); for i = 0, 2 do p("cone", 7.2, 1.5 + i * 0.95, 3.6, 2.3 - i * 0.55, 1.4, 2.3 - i * 0.55, 0x1f8a3c) end; for i = 0, 15 do local h = i / 15; local r = (1 - h) * 0.95 + 0.1; p("ball", 7.2 + cos(i * 2.4) * r, 1 + h * 2.7, 3.6 + sin(i * 2.4) * r, 0.18, 0.18, 0.18, CONF[i % 6 + 1], NEON) end; p("ball", 7.2, 4.2, 3.6, 0.4, 0.4, 0.4, 0xffe23b, NEON) end
local kits = {}
for i = 1, W.KITCHENS do local m = map.Kitchens["K" .. i]; kits[i] = { i = i, m = m, cf = W.kitchenCF(i), shelf = {}, t = rnd() * 9 } end
St.kits = kits
local function clearKit(k) for _, b in k.shelf do b.o.model:Destroy() end; k.shelf = {}; for _, n in { "pot", "dice", "decor" } do if k[n] then k[n]:Destroy(); k[n] = nil end end; k.potId, k.diceId, k.decorS, k.col, k.owner = nil, nil, nil, nil, nil end
local function potModel(k, id)
	if k.pot then k.pot:Destroy() end
	local f = Instance.new("Folder"); f.Parent = fold; k.pot = f; k.potId = id
	local p = pack(f, k.cf * CF(-4.2 * U, 0, 2 * U)); local c = (D.find(D.POTS, id) or D.POTS[1]).col; local o = id == "rusty" and { mat = Enum.Material.CorrodedMetal } or GOLDY
	p("ball", 0, 1.75, 0, 2.2, 1.5, 2.2, c, o); p("cyl", 0, 2.1, 0, 2.2, 0.7, 0, c, o); p("ring", 0, 2.5, 0, 2.5, 1.4, 2.5, c, o)
	k.soup = p("cyl", 0, 2.4, 0, 2, 0.12, 0, id == "rainp" and 0xff6af0 or 0xe8902a, { shadow = false })
	for _, s in { -1, 1 } do p("ring", s * 1.25, 2, 0, 0.7, 0.8, 0.7, 0x3a3a44, GOLDY, A(pi / 2, 0, 0)) end
	k.fire = {}; for i = 0, 4 do k.fire[i + 1] = p("cone", cos(i * 1.257) * 0.5, 0.75, sin(i * 1.257) * 0.5, 0.55, 0.9, 0.55, i % 2 == 0 and 0xff6a1a or 0xffc23a, NEON) end
	local l = UI.new("PointLight", k.fire[1], { Color = K.col(0xff9a3a), Range = 16, Brightness = 1.5 })
	k.bub = {}; for i = 1, 5 do k.bub[i] = p("ball", 0, 2.4, 0, 0.3, 0.3, 0.3, 0xffd88a, { shadow = false }) end
end
local function diceModel(k, id)
	if k.dice then k.dice:Destroy() end
	k.diceId = id; local d = D.find(D.DICE, id) or D.DICE[1]
	local o = K.obj("Dice"); local s = 0.85 * U
	K.add(o, "box", V(s, s, s), CF(), d.col, id ~= "basic" and { mat = id == "raindice" and Enum.Material.Neon or Enum.Material.Metal, refl = 0.2 } or nil)
	local dark = 0x2a1440
	local function pip(v) K.add(o, "ball", V(s, s, s) * 0.2, CF(v * s), dark, { shadow = false }) end
	pip(V(0, 0.5, 0)); for _, a in { -0.25, 0.25 } do pip(V(a, -0.5, a)); pip(V(0.5, a, a)); pip(V(0.5, a, -a)); for _, b in { -0.25, 0, 0.25 } do pip(V(-0.5, b, a)) end; pip(V(a, a, 0.5)); pip(V(a, -a, 0.5)); pip(V(a, a, -0.5)) end; pip(V(0, 0, 0.5)); pip(V(0, 0, -0.5))
	o.model.Parent = fold; k.diceO = o; k.dice = o.model
end
local function tagFor(b, it, mine)
	local g = UI.new("BillboardGui", b.o.parts[1], { Size = UDim2.fromScale(4.2, 1.7), StudsOffsetWorldSpace = V(0, b.o.h + 0.9, 0), LightInfluence = 0, MaxDistance = mine and 60 or 34 })
	local rr = D.RAR[D.BID[it.id].r]
	b.lab = UI.text(g, "", 20, { Size = UDim2.fromScale(1, 0.5), TextScaled = true, Font = UI.BIG, col = 0xffe23b, out = 2 })
	UI.text(g, string.rep("★", it.lv or 1), 20, { Size = UDim2.fromScale(1, 0.4), Position = UDim2.fromScale(0, 0.5), TextScaled = true, col = rr.col, out = 2 })
end
local function drawKit(k)
	local p = k.p; local b = H.pub(p); local mine = p == C.me
	if not b.shelf then return end
	if k.owner ~= p.UserId then clearKit(k); k.owner = p.UserId end
	for n = 1, 20 do
		local it = b.shelf[n]; local key = it and (it.k .. it.id .. (it.mut or "") .. it.lv .. (it.layers or "") .. (it.stage or "")); local cur = k.shelf[n]
		if cur and cur.key ~= key then cur.o.model:Destroy(); k.shelf[n] = nil; cur = nil end
		if it and not cur then
			local o = G.build(it.id, { mut = it.mut, U = 2.3 * (0.92 + (it.lv or 1) * 0.04), layers = it.layers, stage = it.stage, mini = not mine })
			o.model.Parent = fold
			local q = { o = o, key = key, it = it, pop = St.time, at = k.cf * CF(W.slot(n)) }; k.shelf[n] = q
			if o.h > 7 then q.sc = 7 / o.h end
			tagFor(q, it, mine)
			if k.flying and k.flying.k == it.k then q.hide = true; k.flying.q = q end
		end
		if cur then cur.it = it end
	end
	if k.potId ~= b.pot then potModel(k, b.pot) end
	if k.diceId ~= b.dice then diceModel(k, b.dice) end
	if k.col ~= b.col then k.col = b.col; local c = D.find(D.BASE_COLS, b.col) or D.BASE_COLS[1]; for _, q in k.m:GetDescendants() do if q.Name == "Deck" then q.Color = K.col(c.deck) elseif q.Name == "Accent" then q.Color = K.col(c.aw) end end end
	local ds = Http:JSONEncode(b.decor or {}); if ds ~= k.decorS then k.decorS = ds; if k.decor then k.decor:Destroy() end; local f = Instance.new("Folder"); f.Name = "Decor"; f.Parent = fold; k.decor = f; for id, on in b.decor or {} do if on and DECOR[id] then DECOR[id](pack(f, k.cf)) end end end
	local boil = b.boil; if boil and (not k.boil or k.boil.t0 ~= boil.t0) then k.boil = boil elseif not boil then k.boil = nil end
	k.m.NameSign.Sign.T.Text = string.upper(p.DisplayName) .. "'S KITCHEN"
end
function St.kits_refresh()
	local by = {}
	for _, p in Players:GetPlayers() do local i = p:GetAttribute("Kitchen"); if i and kits[i] then by[i] = p end end
	for i, k in kits do
		if by[i] ~= k.p then k.p = by[i]; k.s = nil; if not k.p then clearKit(k); k.boil = nil; k.m.NameSign.Sign.T.Text = "EMPTY KITCHEN" end end
		if k.p then local s = k.p:GetAttribute("Pub"); if s ~= k.s then k.s = s; drawKit(k) end end
	end
end
function St.kitOf(uid) for _, k in kits do if k.p and k.p.UserId == uid then return k end end return nil end
function St.dice(uid) local k = St.kitOf(uid); if k then k.roll = 0; if (k.cf.Position - C.pos()).Magnitude < 90 then Snd.play("dice"); task.delay(0.35, Snd.play, "dice", 0.8, 1.2); task.delay(0.6, Snd.play, "dice", 0.6, 1.3) end end end
function St.splash(uid) local k = St.kitOf(uid); if k then local p = (k.cf * CF(-4.2 * U, 2.6 * U, 2 * U)).Position; St.burst(p, { 0xffb84a, 0xffd88a, 0xe8902a }, 18, 16); if (p - C.pos()).Magnitude < 80 then Snd.play("splash"); Snd.play("pot") end end end
function St.cooked(uid, it, giant)
	local k = St.kitOf(uid); if not k then return end
	local o = G.build(it.id, { mut = it.mut, U = 2.3, mini = true, layers = it.layers, stage = it.stage }); o.model.Parent = fold
	local from = (k.cf * CF(-4.2 * U, 2.8 * U, 2 * U)).Position
	St.burst(from, CONF, 22, 20)
	local fl = { k = it.k }; k.flying = fl
	for _, q in k.shelf do if q.it.k == it.k then fl.q = q; q.hide = true end end
	task.wait()
	local to = fl.q and fl.q.at.Position or (k.cf * CF(0, 2 * U, -4.7 * U)).Position
	St.fly(o, from, to, 1.05, 11, function() o.model:Destroy(); if fl.q then fl.q.hide = nil; fl.q.pop = St.time; if giant then fl.q.giant = St.time + 6; Snd.play("boom") end end; k.flying = nil; St.burst(to + V(0, 1, 0), { 0xffffff, 0xffe23b }, 10, 9); if uid == C.me.UserId then Snd.play("coin") end end)
end
local function stepKits(dt, t)
	local pos = workspace.CurrentCamera.CFrame.Position
	for _, k in kits do
		if k.p and k.potId and (k.cf.Position - pos).Magnitude < 210 then
			local x = nil
			local near = (k.cf.Position - pos).Magnitude < 90
			for n, q in k.shelf do
				if near or q.pop > t - 1 or q.giant or not q.done then
					local e = t - q.pop; local s = e < 0.45 and math.max(0.05, 1 + sin(e / 0.45 * pi) * 0.35 - (1 - e / 0.45) ^ 3) or 1
					if q.giant then if t < q.giant then s = 1 + math.min(1, (q.giant - t) * 2) * 2 else q.giant = nil end end
					K.scale(q.o, s * (q.sc or 1))
					local wob = near and sin(t * 2 + n) * 0.025 or 0
					G.animate(q.o, t + n, q.hide and CF(0, -300, 0) or q.at * A(0, sin(t * 0.7 + n) * 0.25, 0), 1 - wob, 1 + wob); q.done = e > 1
				end
				if near and q.lab and (q.labT or 0) < t then q.labT = t + 1; x = x or C.X(); q.lab.Text = "+" .. R.fmt(R.inc(q.it, x) * (1 + 0.5 * (H.pub(k.p).reb or 0))) end
			end
			-- pot
			local on = k.boil and workspace:GetServerTimeNow() - k.boil.t0 < k.boil.total
			for i, f in k.fire do local h = (on and 1.5 or 0.55) * U * (0.8 + sin(t * 13 + i * 2) * 0.25); f.Size = V(0.55 * U, h, 0.55 * U); f.Transparency = on and 0 or 0.25 end
			for i, b in k.bub do local u = (t * (on and 1.7 or 0.4) + i * 0.37) % 1; b.CFrame = k.cf * CF((-4.2 + cos(i * 2.4) * 0.6) * U, (2.42 + u * (on and 0.8 or 0.15)) * U, (2 + sin(i * 2.4) * 0.6) * U); b.Transparency = u end
			if on then k.steam = (k.steam or 0) - dt; if k.steam < 0 and near then k.steam = 0.16; St.bit("ball", (k.cf * CF((-4.2 + rnd() - 0.5) * U, 2.6 * U, (2 + rnd() - 0.5) * U)).Position, 0.7, 0xffffff, V(rnd() - 0.5, 4 + rnd() * 2, rnd() - 0.5), 1.2, { g = 0, grow = 1.6 }) end end
			-- dice
			local d = k.diceO
			if d then
				local at = k.cf * CF(4.2 * U, (1.25 + 0.43) * U, 2 * U)
				if k.roll then k.roll += dt; local u = k.roll / 0.95; if u >= 1 then k.roll = nil; k.face = rnd(0, 3) else at = k.cf * CF((4.2 + sin(u * 9) * 0.35 * (1 - u)) * U, (1.68 + abs(cos(u * pi * 2.5)) * (1 - u) * 2.4) * U, 2 * U) * A(u * 21, u * 14, u * 9) end end
				if not k.roll then at = at * A(0, 0.4 + (k.face or 0) * 1.57, 0) end
				if k.diceId == "raindice" then d.parts[1].Color = Color3.fromHSV(t * 0.2 % 1, 0.6, 1) end
				K.place(d, at)
			end
			if near and k.decor then for _, q in k.decor:GetChildren() do if q.Name == "Drop" then q.Transparency = 0.3 + (t * 2 % 1) * 0.6 elseif string.sub(q.Name, 1, 4) == "Flag" then local i = tonumber(string.sub(q.Name, 5)); q.CFrame = k.cf * CF((-8.1 + i * 0.42) * U, 5.4 * U, (3.6 + sin(t * 4 + i * 0.8) * 0.05 * i) * U) end end end
		end
	end
end

-- ===== runners =====
local function addRunner(id, ing, x, z)
	if St.runners[id] then return end
	local d = D.ING[ing]
	local o = G.ingredient(ing, 3.7)
	local n0 = o.n
	H.eyes(o, 1.5, 0.35, 0.18)
	local r = { id = id, ing = ing, o = o, x = x, z = z, tx = x, tz = z, dir = 0, td = 0, t = rnd() * 9, grow = 0, legs = {} }
	for _, s in { -1, 1 } do local _, l = K.add(o, "cyl", V(0.24, 1, 0.24), CF(s * 0.42, -1.35, 0), 0x3a2010, { shadow = false }); local _, f = K.add(o, "ball", V(0.5, 0.34, 0.75), CF(s * 0.42, -1.85, 0.12), ing == "core" and 0xfff2a0 or 0xe0263f, { shadow = false }); table.insert(r.legs, { l, f, s }) end
	o.model.Parent = fold
	if ing == "core" or d.ev or (d.z or 0) >= 3 then local l = UI.new("PointLight", o.parts[1], { Color = K.col(d.c), Range = 9, Brightness = 1 }) end
	St.runners[id] = r
end
function St.clearRunners() for _, r in St.runners do r.o.model:Destroy(); if r.ring then r.ring:Destroy() end end; St.runners = {} end
St.addRunner = addRunner
function St.runnerData(z, b)
	if z ~= C.zone() then return end
	for i = 0, buffer.len(b) / 8 - 1 do local o = i * 8; local r = St.runners[buffer.readu16(b, o)]; if r then r.tx, r.tz, r.td = buffer.readi16(b, o + 2) / 200, buffer.readi16(b, o + 4) / 200, buffer.readu8(b, o + 6) / 255 * 6.2832; local f = buffer.readu8(b, o + 7); r.tired = f % 2 == 1; r.run = f >= 2; r.seen = St.time end end
end
function St.caught(id, uid)
	local r = St.runners[id]; if not r then return end
	St.runners[id] = nil; if r.ring then r.ring:Destroy() end
	local u = H.by(uid); local from = W.zonePos(C.zone() or 0) + V(r.x, 2.5, r.z)
	St.burst(from, { D.ING[r.ing].c, 0xffffff, 0xffe23b }, 14, 14)
	if u and u.root then St.fly(r.o, from, u.root, 0.4, 5, function() r.o.model:Destroy() end, 0.35) else r.o.model:Destroy() end
end
local arrow, arrowO
do arrowO = K.obj("Arrow"); K.add(arrowO, "cone", V(1.7, 1.7, 1.7), CF(0, 0, 0) * A(pi, 0, 0), 0xffe23b, NEON); K.add(arrowO, "cyl", V(0.75, 1.5, 0.75), CF(0, 1.4, 0), 0xffe23b, NEON); arrowO.model.Parent = fold end
local RAREI = { gold = true, diamond = true, rainbow = true, infinity = true, void = true, glitch = true, cursed = true, moon = true }
St.target = nil -- where the yellow arrow points
local function stepRunners(dt, t)
	local z = C.zone(); if not z then if next(St.runners) then St.clearRunners() end return end
	local c, need = W.zonePos(z), C.S and R.needed(C.S) or {}
	local me, best, bd = C.pos(), nil, 1e9
	for id, r in St.runners do
		if r.seen and t - r.seen > 3 then r.o.model:Destroy(); if r.ring then r.ring:Destroy() end; St.runners[id] = nil; continue end
		r.t += dt; r.grow = math.min(1, r.grow + dt * 3)
		local k = math.min(1, dt * 12); local ox, oz = r.x, r.z
		r.x += (r.tx - r.x) * k; r.z += (r.tz - r.z) * k
		local d = (r.td - r.dir + pi) % (2 * pi) - pi; r.dir += d * math.min(1, dt * 10)
		local sp = r.run and 17 or r.tired and 5 or 8
		local ph = r.t * sp; local hop = r.tired and 0 or abs(sin(ph)) * 0.45
		for _, l in r.legs do local a = sin(ph) * l[3] * (r.tired and 0.2 or 0.9); r.o.offs[l[1]] = CF(l[3] * 0.42, -0.95, 0) * A(-a, 0, 0) * CF(0, -0.4, 0); r.o.offs[l[2]] = CF(l[3] * 0.42, -0.95, 0) * A(-a, 0, 0) * CF(0, -0.9, 0.12) end
		local at = c + V(r.x, 2.35 + hop, r.z)
		K.scale(r.o, math.max(0.05, r.grow))
		K.place(r.o, CF(at) * A(0, r.dir, 0) * A(r.tired and 0.35 or r.run and 0.25 or 0, 0, sin(ph) * 0.13))
		if r.tired and rnd() < dt * 5 then St.bit("ball", at + V(0, 1.4, 0), 0.25, 0x5ab8ff, V((rnd() - 0.5) * 8, 7, (rnd() - 0.5) * 8), 0.4) end
		local want = need[r.ing] or r.ing == "core" or RAREI[r.ing] and C.S and C.S.perks.sniff or C.track == r.ing
		if want and not r.ring then r.ring = K.part(fold, "ring", V(4.4, 1.2, 4.4), CF(at), r.ing == "core" and 0xfff2a0 or 0x7aff5a, NEON) elseif not want and r.ring then r.ring:Destroy(); r.ring = nil end
		if r.ring then r.ring.CFrame = CF(c + V(r.x, 0.3, r.z)) * A(0, t * 2, 0) end
		local dd = (at - me).Magnitude; local pri = C.track == r.ing and dd - 1000 or dd
		if want and pri < bd then best, bd = at, pri end
	end
	St.want = best
end
local function stepArrow(dt, t)
	local to = St.target or St.want
	if not to then K.place(arrowO, CF(0, -500, 0)) return end
	local r = C.root(); if not r then return end
	local d = (to - r.Position) * V(1, 0, 1)
	if d.Magnitude < 16 then K.place(arrowO, CF(to + V(0, 4.6 + sin(t * 6) * 0.5, 0)) * A(0, t * 3, 0))
	else local u = d.Unit; K.place(arrowO, CFrame.lookAt(r.Position + V(0, 4.6, 0) + u * (3.4 + sin(t * 7) * 0.4), r.Position + V(0, 4.6, 0) + u * 9) * A(pi / 2, 0, 0) * A(0, 0, 0)) end
end

-- ===== sky and weather =====
local at = Lighting:FindFirstChildOfClass("Atmosphere") or UI.new("Atmosphere", Lighting, {})
local cc = Lighting:FindFirstChildOfClass("ColorCorrectionEffect") or UI.new("ColorCorrectionEffect", Lighting, {})
if not Lighting:FindFirstChildOfClass("BloomEffect") then UI.new("BloomEffect", Lighting, { Intensity = 0.5, Size = 20, Threshold = 1.6 }) end
function St.sky(place)
	local z = tonumber(string.match(place, "^z(%d)$") or ""); local c = z and D.ZONES[z + 1].sky or 0x9ad8ff
	local dark = z and z >= 5 or false; local xm = not z and R.xmas(os.time())
	Lighting.ClockTime = dark and 0 or z == 3 and 17.6 or xm and 17.4 or 14
	Lighting.Brightness = dark and 1.4 or 2.4
	Lighting.Ambient = dark and Color3.fromRGB(120, 105, 160) or Color3.fromRGB(128, 122, 136); Lighting.OutdoorAmbient = dark and Color3.fromRGB(130, 115, 175) or Color3.fromRGB(150, 145, 160)
	at.Color = K.col(c); at.Decay = K.col(c); at.Density = dark and 0.12 or 0.3; at.Haze = dark and 0.4 or 1.4; at.Offset = 0.15; at.Glare = 0
end
local drops, dropKind = {}, nil
local WX = { rain = { 60, "cyl", V(1.6, 0.08, 0.08), 0x9ac8ff, 90, 0 }, storm = { 70, "cyl", V(1.9, 0.09, 0.09), 0x8ab0ff, 110, 8 }, snow = { 70, "ball", V(0.35, 0.35, 0.35), 0xffffff, 11, 3 }, heat = { 40, "ball", V(0.22, 0.22, 0.22), 0xff9a3a, -8, 3, true }, goldrush = { 50, "cyl", V(0.15, 0.9, 0.9), 0xffc81f, 26, 2, true }, hail = { 46, "ball", V(0.55, 0.7, 0.55), 0x9ff2ff, 60, 4, true }, meteor = { 12, "ball", V(1, 1, 4.5), 0xc06aff, 60, 45, true }, glitchstorm = { 50, "box", V(0.7, 0.7, 0.7), 0xff3ad0, 30, 10, true }, rainbow = { 60, "ball", V(0.4, 0.4, 0.4), 0xff6af0, 9, 3, true } }
local rbow
function St.weather(id)
	for _, d in ipairs(drops) do d.p:Destroy() end; drops = {}
	if rbow then rbow:Destroy(); rbow = nil end
	dropKind = id
	local w = WX[id or (R.xmas(os.time()) and C.S and C.S.settings.snow and "snow" or "")]
	cc.TintColor = id == "heat" and Color3.fromRGB(255, 226, 200) or id == "storm" and Color3.fromRGB(190, 195, 225) or id == "goldrush" and Color3.fromRGB(255, 240, 200) or id == "glitchstorm" and Color3.fromRGB(240, 205, 255) or id == "rain" and Color3.fromRGB(215, 225, 245) or Color3.new(1, 1, 1)
	cc.Saturation = 0.08
	if id == "rainbow" then rbow = Instance.new("Folder"); rbow.Parent = fold end
	if not w then return end
	for i = 1, w[1] do local p = K.part(fold, w[2], w[3], CF(0, -400, 0), (id == "rainbow" or id == "glitchstorm") and CONF[i % 6 + 1] or w[4], { mat = w[7] and Enum.Material.Neon or nil, shadow = false }); drops[i] = { p = p, x = (rnd() - 0.5) * 110, z = (rnd() - 0.5) * 110, y = rnd() * 55, s = 0.8 + rnd() * 0.5 } end
	drops.w = w
end
local flash = 0
local function stepWeather(dt, t)
	local w = drops.w; if not w then return end
	local c = workspace.CurrentCamera.CFrame.Position
	for i, d in ipairs(drops) do
		d.y -= w[5] * d.s * dt
		if d.y < -12 then d.y += 60; d.x = (rnd() - 0.5) * 110; d.z = (rnd() - 0.5) * 110 elseif d.y > 50 then d.y -= 60 end
		local sway = sin(t * 1.3 + i) * w[6] * 0.4
		local cf = CF(c.X + d.x + sway, c.Y + d.y - 8, c.Z + d.z)
		if dropKind == "meteor" then cf = CF(c.X + d.x * 2 + d.y * 0.8, c.Y + d.y + 14, c.Z + d.z * 2) * A(0.9, 1.57, 0) elseif w[2] == "cyl" and w[5] > 60 then cf = cf * A(0, 0, pi / 2) elseif w[5] < 40 then cf = cf * A(t * d.s * 2, t * 2, 0) end
		d.p.CFrame = cf
	end
	if dropKind == "storm" then flash -= dt; if flash < 0 then flash = 5 + rnd() * 7; cc.Brightness = 0.5; TS:Create(cc, TweenInfo.new(0.5), { Brightness = 0 }):Play(); Snd.play("thunder") end end
end

-- ===== parties =====
local party, pt, burgers = nil, 0, {}
function St.party(id)
	party = id; pt = 0
	for _, b in burgers do b.o.model:Destroy() end; burgers = {}
	if id then Snd.over("party") else Snd.over(nil); cc.TintColor = Color3.new(1, 1, 1); St.weather(workspace:GetAttribute("Weather")) end
end
local function stepParty(dt, t)
	if not party then return end
	pt -= dt
	if party == "disco" then cc.TintColor = Color3.fromHSV(math.floor(t * 2) * 0.17 % 1, 0.28, 1) end
	if pt < 0 then
		pt = party == "burgerrain" and 0.5 or 0.35
		local c = C.pos()
		if party == "burgerrain" then
			if #burgers < 12 then local l = D.B[rnd(1, 30)].id; local o = G.build(l, { U = 1.6, mini = true }); o.model.Parent = fold; table.insert(burgers, { o = o, p = c + V((rnd() - 0.5) * 60, 40, (rnd() - 0.5) * 60), t = 0 }) end
		else St.burst(c + V((rnd() - 0.5) * 40, 12, (rnd() - 0.5) * 40), CONF, 6, 10, { g = 14 }) end
	end
	for i = #burgers, 1, -1 do local b = burgers[i]; b.t += dt; local floor0 = 1; if b.p.Y > floor0 then b.p -= V(0, 22 * dt, 0) end; G.animate(b.o, t, CF(b.p) * A(0, t * 2, 0)); if (b.p - C.pos()).Magnitude < 5.5 then b.o.model:Destroy(); table.remove(burgers, i); St.burst(b.p, { 0xffd21f }, 8, 12); Snd.play("coin"); task.spawn(function() local v = C.act("rain"); if v then St.text(b.p + V(0, 2, 0), "+" .. R.fmt(v), 0xffe23b) end end) elseif b.t > 14 then b.o.model:Destroy(); table.remove(burgers, i) end end
end

-- ===== duel field =====
local duel = {}
function St.duel(bets, arena, carry) -- puts the two bet burgers on their bases
	for _, o in duel do o.model:Destroy() end; duel = { }
	St.duelD = bets and { bets = bets, c = W.arenaPos(arena) } or nil
	if bets then for i = 1, 2 do local it = bets[i]; if it then local o = G.build(it.id, { mut = it.mut, U = 2.4, layers = it.layers, stage = it.stage }); o.model.Parent = fold; duel[i] = o end end end
	St.duelCarry = carry or { 0, 0 }
end
local function stepDuel(t)
	local d = St.duelD; if not d then return end
	for i, o in duel do local on = (St.duelCarry[i] or 0) == 0; G.animate(o, t, on and CF(d.c + V((i == 1 and -14 or 14) * U, 1.4 + sin(t * 2) * 0.25, 0)) * A(0, t, 0) or CF(0, -300, 0)) end
end

-- ===== plaza =====
local bulbs, fb = {}, nil
for _, q in map:GetDescendants() do if q.Name == "Bulb" then table.insert(bulbs, q) end end
local crowd = {}
for _, q in map.Arenas:GetDescendants() do if q.Name == "Crowd" then table.insert(crowd, { q, q.CFrame, rnd() * 6 }) end end
local slow = 0
function St.step(dt)
	St.time += dt; local t = St.time
	stepKits(dt, t); stepRunners(dt, t); stepArrow(dt, t); stepWeather(dt, t); stepParty(dt, t); stepDuel(t)
	for i = #bits, 1, -1 do local b = bits[i]; b.t += dt; if b.t >= b.life then b.p:Destroy(); table.remove(bits, i) else b.v -= V(0, b.g * dt, 0); local k = 1 - b.t / b.life; local s = b.grow and b.s * (1 + b.t * b.grow) or b.s * k; b.p.Size = V(s, s, s); if b.grow then b.p.Transparency = 1 - k * 0.6 end; b.p.CFrame = (b.p.CFrame + b.v * dt) * A(b.rot.X * dt, b.rot.Y * dt, 0); local m = b.p:FindFirstChildOfClass("SpecialMesh"); if m and m.MeshType == Enum.MeshType.FileMesh then m.Scale = V(s, s, s) end end end
	for i = #flies, 1, -1 do local f = flies[i]; f.t += dt / f.T; local to = typeof(f.b) == "Vector3" and f.b or f.b.Position; if f.t >= 1 then table.remove(flies, i); f.done() else local s = f.s and 1 + (f.s - 1) * f.t or 1; K.scale(f.o, s); K.place(f.o, CF(f.a:Lerp(to, f.t) + V(0, sin(f.t * pi) * f.h, 0)) * A(f.t * 6.28, f.t * 6.28, 0)) end end
	for i = #texts, 1, -1 do local x = texts[i]; x.t += dt; if x.t > x.L then x.a:Destroy(); table.remove(texts, i) else x.a.CFrame = CF(x.p + V(0, x.t * 3, 0)); local f = math.clamp((x.t - x.L + 0.4) / 0.4, 0, 1); x.l.TextTransparency = f; x.l.UIStroke.Transparency = f end end
	slow -= dt
	if slow < 0 then slow = 0.35; local s = math.floor(t * 3); for i, b in bulbs do b.Material = (i + s) % 3 == 0 and Enum.Material.SmoothPlastic or Enum.Material.Neon end; St.kits_refresh() end
	if string.find(C.place(), "^[dw]%d") then for _, q in crowd do q[1].CFrame = q[2] + V(0, abs(sin(t * 5 + q[3])) * 0.7, 0) end end
end
-- ===== big boards =====
local function board(stand, txt) local s = map.Plaza:FindFirstChild(stand); local b = s and s:FindFirstChild("Board"); if b then b.Live.T.Text = txt end end
local function tops()
	local ok, t = pcall(Http.JSONDecode, Http, workspace:GetAttribute("Tops") or "{}"); if not ok then return end
	St.tops = t
	for k, st in { coins = "TopCoins", duels = "TopDuels" } do local l = {}; for i, e in t[k] or {} do table.insert(l, i .. ". " .. e.n .. "  " .. (k == "coins" and R.fmt(e.v) or e.v .. " wins")) end; board(st, #l > 0 and table.concat(l, "\n") or "Nobody yet. Be the first!") end
end
workspace:GetAttributeChangedSignal("Tops"):Connect(tops); tops()
local function dlist() local ok, l = pcall(Http.JSONDecode, Http, workspace:GetAttribute("Duels") or "[]"); if not ok then l = {} end; St.duels = l; local q = {}; for _, d in l do table.insert(q, d.a .. "  " .. d.s[1] .. " - " .. d.s[2] .. "  " .. d.b) end; board("Duels", #q > 0 and table.concat(q, "\n") or "No duels right now.\nWalk up to a player and press PLAYER to challenge them!") end
workspace:GetAttributeChangedSignal("Duels"):Connect(dlist); dlist()
workspace:GetAttributeChangedSignal("Weather"):Connect(function() St.weather(workspace:GetAttribute("Weather")) end)
workspace:GetAttributeChangedSignal("Party"):Connect(function() St.party(workspace:GetAttribute("Party")) end)
return St
