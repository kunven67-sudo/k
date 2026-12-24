--!nocheck
-- Builds the whole map: plaza, 8 kitchens, 7 zones, duel arenas. Runs once while the place file is made.
local D = require(script.Parent.Data)
local K = require(script.Parent.Build)
local G = require(script.Parent.Burger)
local V, CF, A = Vector3.new, CFrame.new, CFrame.Angles
local M = Enum.Material
local pi, sin, cos = math.pi, math.sin, math.cos
local U = 2.4
local W = { U = U, KITCHENS = 8, KR = 100, ZR = 25 * U, ARENAS = 3 }
local rng = Random.new(77)
local function rnd() return rng:NextNumber() end
local GOLD, NEON = { mat = M.Metal, refl = 0.2 }, { mat = M.Neon, shadow = false }
local WOOD, PLANK = { mat = M.Wood }, { mat = M.WoodPlanks }

function W.kitchenCF(i)
	local a = (i - 1) / W.KITCHENS * 2 * pi
	local p = V(cos(a) * W.KR, 0, sin(a) * W.KR)
	return CFrame.lookAt(p, V(0, 0, 0)) * A(0, pi, 0) -- local +Z looks at the plaza
end
function W.zonePos(z) return V((z - 3) * 300, 0, -900) end -- z = 0..6
function W.arenaPos(i) return V((i - 2) * 260, 0, 900) end
-- shelf spots in kitchen space
function W.slot(n) local row = n <= 10 and 0 or 1; local c = (n - 1) % 10; return V((-7.56 + c * 1.68) * U, (row == 1 and 1.7 or 0.8) * U, (row == 1 and -6.6 or -4.7) * U) end
W.POT, W.DICE, W.PORTAL, W.SPAWN = V(-4.2 * U, 0.4, 2 * U), V(4.2 * U, 0.4, 2 * U), V(0, 0.4, 7.2 * U), V(0, 3.6, 4 * U)

local function pen(parent, cf)
	local P = { parent = parent, cf = cf or CF() }
	function P.p(kind, x, y, z, sx, sy, sz, c, opt, rot)
		local q = P.cf * CF(x * U, y * U, z * U)
		if rot then q = q * rot end
		return K.part(P.parent, kind, V(sx * U, sy * U, sz * U), q, c, opt)
	end
	function P.at(c2, par) return pen(par or P.parent, P.cf * c2) end
	return P
end
local function S(o) local q = { solid = true }; for k, v in o or {} do q[k] = v end; return q end
local function folder(parent, name) local f = Instance.new("Folder"); f.Name = name; f.Parent = parent; return f end
function W.label(part, face, text, color, size, name)
	local g = K.gui(part, "SurfaceGui", { Name = name or "Sign", Face = face, CanvasSize = Vector2.new(size and size.X or 600, size and size.Y or 150), LightInfluence = 0.2 })
	local t = K.gui(g, "TextLabel", { Name = "T", Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, Text = text, TextScaled = true, Font = Enum.Font.LuckiestGuy, TextColor3 = K.col(color or 0xffffff) })
	K.gui(t, "UIStroke", { Thickness = 5, Color = K.col(0x1a0b2b) })
	return t
end
local function sign(P, x, y, z, w, text, color, posts, name)
	local b = P.p("box", x, y, z, w, w * 0.24, 0.16, 0xb8783a, S(PLANK))
	b.Name = name or "SignBoard"
	P.p("box", x, y + w * 0.13, z, w + 0.2, 0.12, 0.24, 0x8a5426, WOOD); P.p("box", x, y - w * 0.13, z, w + 0.2, 0.12, 0.24, 0x8a5426, WOOD)
	W.label(b, Enum.NormalId.Back, text, color); W.label(b, Enum.NormalId.Front, text, color)
	if posts then for _, s in { -1, 1 } do P.p("cyl", x + s * w * 0.42, y / 2, z - 0.02, 0.18, y + 0.2, 0, 0x7a4a22, S(WOOD)) end end
	return b
end
function W.tree(P, x, z, kind)
	local h = 0.85 + rnd() * 0.5
	if kind == 1 or kind == 4 then -- pine
		P.p("cyl", x, 0.5, z, 0.4, 1, 0, 0x6a4022, S(WOOD))
		for i = 0, 2 do
			P.p("cone", x, 1.6 * h + i * 0.95 * h, z, 2.6 - i * 0.65, 1.7 * h, 2.6 - i * 0.65, i % 2 == 0 and 0x2a8a3c or 0x329a46, nil, A(0, i, 0))
			if kind == 4 then P.p("cone", x, 1.95 * h + i * 0.95 * h, z, 1.8 - i * 0.5, 1 * h, 1.8 - i * 0.5, 0xffffff, nil, A(0, i, 0)) end
		end
	elseif kind == 2 then -- palm
		for i = 0, 3 do P.p("cyl", x + i * i * 0.05, 0.45 + i * 0.85, z, 0.36 - i * 0.04, 0.95, 0, i % 2 == 0 and 0xa87a48 or 0x96693a, S(WOOD), A(0, 0, -0.06 * i)) end
		for i = 0, 6 do local a = i / 7 * 2 * pi; P.p("ball", x + 0.45 + cos(a) * 0.85, 3.45, z + sin(a) * 0.85, 2, 0.12, 0.55, i % 2 == 0 and 0x3aa83a or 0x4ab84a, nil, A(0, -a, 0) * A(0, 0, -0.35)) end
		for i = 0, 1 do P.p("ball", x + 0.3 + i * 0.35, 3.25, z + 0.2, 0.32, 0.32, 0.32, 0x6a4022) end
	elseif kind == 3 then -- burnt
		P.p("cyl", x, 1.1, z, 0.36, 2.2, 0, 0x2a1a1a, S(WOOD)); for i = 0, 2 do P.p("cyl", x + cos(i * 2) * 0.4, 1.7 + i * 0.3, z + sin(i * 2) * 0.4, 0.14, 1.1, 0, 0x2a1a1a, WOOD, A(0, -i * 2, 0) * A(0, 0, -0.9)) end
	else
		P.p("cyl", x, 0.75 * h, z, 0.5, 1.5 * h, 0, 0x7a4a22, S(WOOD))
		local g = ({ 0x3fae3a, 0x55c23f, 0x2f9a3a })[rng:NextInteger(1, 3)]
		P.p("ball", x, 2.3 * h, z, 2.7, 2.3, 2.7, g); P.p("ball", x + 0.7, 1.95 * h, z + 0.3, 1.7, 1.4, 1.7, K.col(g):Lerp(Color3.new(0, 0, 0), 0.08)); P.p("ball", x - 0.6, 2.75 * h, z - 0.3, 1.7, 1.4, 1.7, K.col(g):Lerp(Color3.new(1, 1, 0.6), 0.14))
	end
end
local function bush(P, x, z) for i = 0, 2 do P.p("ball", x + (i - 1) * 0.42, 0.32, z + (i % 2) * 0.25, 0.95, 0.8, 0.95, i % 2 == 0 and 0x3aa83a or 0x4ab84a) end end
local function rock(P, x, z, s, c) P.p("ball", x, s * 0.3, z, s * 2, s * 1.35, s * 1.7, c, S({ mat = M.Slate }), A(rnd() * 0.4, rnd() * 6, rnd() * 0.3)); P.p("ball", x + s * 0.7, s * 0.15, z + s * 0.4, s, s * 0.7, s, K.col(c):Lerp(Color3.new(0, 0, 0), 0.08), { mat = M.Slate }, A(0, rnd() * 6, 0.2)) end
local function flower(P, x, z) local c = ({ 0xffffff, 0xffe23b, 0xff8ab0, 0xb08aff, 0xff6a5a })[rng:NextInteger(1, 5)]; P.p("cyl", x, 0.12, z, 0.05, 0.26, 0, 0x3a9a3a, { shadow = false }); P.p("ball", x, 0.28, z, 0.3, 0.14, 0.3, c, { shadow = false }); P.p("ball", x, 0.33, z, 0.13, 0.12, 0.13, 0xffc81f, { shadow = false }) end
local function tuft(P, x, z, c) for i = -1, 1 do P.p("cone", x + i * 0.1, 0.2, z, 0.12, 0.45 - math.abs(i) * 0.1, 0.12, c, { shadow = false }, A(0, 0, -i * 0.35)) end end
local function lamp(P, x, z, light) P.p("cyl", x, 1.8, z, 0.2, 3.6, 0, 0x2a2a34, S(GOLD)); P.p("cyl", x, 0.12, z, 0.5, 0.24, 0, 0x2a2a34, GOLD); local b = P.p("ball", x, 3.75, z, 0.62, 0.62, 0.62, 0xfff0c0, NEON); if light then K.gui(b, "PointLight", { Range = 22, Brightness = 0.8, Color = K.col(0xffd9a0) }) end end
local LC = { 0xff3a4a, 0xffd21f, 0x3aff6a, 0x3ab0ff, 0xff6af0 }
local function lights(P, a, b, n, sag) -- string of colored bulbs
	for i = 0, n do local k = i / n; local p = a:Lerp(b, k) - V(0, 4 * sag * k * (1 - k), 0); local q = P.p("ball", p.X, p.Y, p.Z, 0.24, 0.3, 0.24, LC[i % 5 + 1], NEON); q.Name = "Bulb" end
end

function W.kitchen(parent, i)
	local m = Instance.new("Model"); m.Name = "K" .. i; m.Parent = parent
	local P = pen(m, W.kitchenCF(i))
	local p = P.p
	local RED = 0xe0263f
	p("box", 0, 0.02, 0, 18.4, 0.3, 16.4, 0x9a6234, S(PLANK))
	local deck = p("box", 0, 0.06, 0, 18, 0.3, 16, 0xd8a066, S(PLANK)); deck.Name = "Deck"
	for k = -1, 1, 2 do p("box", k * 6.4, 0.075, 0, 0.04, 0.3, 16, 0xb07a44, { shadow = false }) end
	p("box", 0, 0.03, 8.35, 5, 0.2, 0.7, 0xc8884a, S(PLANK))
	-- wall, two shelves, plates
	p("box", 0, 1.7, -7.7, 17.6, 3, 0.3, 0xc8884a, S(PLANK))
	for k = -4, 4 do p("box", k * 2.1, 1.7, -7.52, 0.12, 3, 0.08, 0xa86c34, WOOD) end
	p("box", 0, 0.45, -4.7, 17, 0.5, 1.5, 0x9a6234, S(PLANK)); p("box", 0, 0.9, -6.6, 17, 1.4, 1.5, 0x9a6234, S(PLANK))
	local function acc(...) local q = p(...); q.Name = "Accent"; return q end
	acc("box", 0, 0.66, -4.7, 17.1, 0.12, 1.55, RED); acc("box", 0, 1.56, -6.6, 17.1, 0.12, 1.55, RED)
	for n = 1, 20 do local s = W.slot(n) / U; p("cyl", s.X, s.Y - 0.05, s.Z, 1.3, 0.07, 0, 0xffffff, { refl = 0.05 }); p("cyl", s.X, s.Y - 0.02, s.Z, 0.95, 0.05, 0, 0xe8eef8) end
	for _, s in { -1, 1 } do p("cyl", s * 8.65, 2.2, -5.5, 0.34, 4.2, 0, 0x8a5426, S(WOOD)); p("cyl", s * 8.65, 2.2, -7.5, 0.34, 4.2, 0, 0x8a5426, S(WOOD)) end
	-- striped awning
	for k = 0, 17 do
		local q = p("box", -8.5 + k, 4.25, -6.6, 1, 0.12, 3, k % 2 == 0 and RED or 0xffffff, nil, A(0.28, 0, 0)); if k % 2 == 0 then q.Name = "Accent" end
		q = p("cyl", -8.5 + k, 3.86, -5.12, 1, 0.1, 0, k % 2 == 0 and RED or 0xffffff, nil, A(pi / 2, 0, 0)); if k % 2 == 0 then q.Name = "Accent" end
	end
	local sb = p("box", 0, 5.35, -5.5, 9.5, 1.7, 0.2, 0xb8783a, PLANK, A(-0.15, 0, 0)); sb.Name = "NameSign"
	W.label(sb, Enum.NormalId.Back, "EMPTY KITCHEN", 0xffe23b, Vector2.new(900, 160))
	for _, s in { -1, 1 } do p("box", 0, 5.35 + s * 0.88, -5.48, 9.8, 0.16, 0.3, 0x8a5426, WOOD, A(-0.15, 0, 0)) end
	-- fire pit with logs and a stand
	for k = 0, 8 do local a = k / 9 * 2 * pi; p("ball", -4.2 + cos(a) * 1.5, 0.38, 2 + sin(a) * 1.5, 0.85, 0.65, 0.7, k % 2 == 0 and 0x8a8a94 or 0x9a9aa4, S({ mat = M.Slate }), A(0, a, 0)) end
	for k = 0, 2 do p("cyl", -4.2, 0.36, 2, 0.32, 2, 0, 0x5a3218, WOOD, A(0, k * 1.05, 0) * A(0, 0, pi / 2)) end
	for k = 0, 2 do local a = k / 3 * 2 * pi + 0.5; p("cyl", -4.2 + cos(a) * 1.02, 0.9, 2 + sin(a) * 1.02, 0.15, 1.5, 0, 0x3a3a44, GOLD) end
	-- dice table with a checkered cloth
	p("cyl", 4.2, 0.6, 2, 0.6, 0.9, 0, 0x8a5426, S(WOOD))
	p("cyl", 4.2, 1.14, 2, 2.9, 0.18, 0, 0xffffff, S())
	for k = 0, 23 do local a = k / 24 * 2 * pi; p("box", 4.2 + cos(a) * 1.44, 0.92, 2 + sin(a) * 1.44, 0.06, 0.55, 0.39, k % 2 == 0 and RED or 0xffffff, { shadow = false }, A(0, -a, 0)); if k % 2 == 0 then p("cyl", 4.2 + cos(a) * 1.12, 1.235, 2 + sin(a) * 1.12, 0.4, 0.02, 0, RED, { shadow = false }) end end
	p("cyl", 4.2, 1.235, 2, 1.2, 0.03, 0, RED, { shadow = false })
	-- barrels, crate, sacks
	for _, s in { -1, 1 } do p("cyl", s * 8.1, 0.7, 6.9, 1, 1, 0, 0xb0743a, S(WOOD)); p("ball", s * 8.1, 0.7, 6.9, 1.14, 0.8, 1.14, 0xb0743a, WOOD); for _, y in { 0.38, 1.02 } do p("cyl", s * 8.1, y, 6.9, 1.08, 0.08, 0, 0x5a5a64, GOLD) end end
	p("box", -8, 0.66, 5.2, 0.95, 0.95, 0.95, 0xd8a066, S(PLANK), A(0, 0.3, 0)); p("ball", -8, 1.15, 5.2, 0.55, 0.4, 0.55, 0xe8302a); p("ball", -7.8, 1.12, 5.35, 0.4, 0.4, 0.4, 0x5ac83a)
	p("ball", 8.1, 0.6, 5.5, 0.9, 1, 0.8, 0xe8dcc0, S({ mat = M.Fabric })); p("ball", 8.1, 1.12, 5.5, 0.4, 0.25, 0.4, 0xc8b890, { mat = M.Fabric })
	-- zones portal
	for k = 0, 11 do local a = k / 12 * 2 * pi; p("box", cos(a) * 1.75, 0.32, 7.2 + sin(a) * 1.75, 0.5, 0.34, 0.86, k % 2 == 0 and 0x9aa0b0 or 0x8a90a0, { mat = M.Slate }, A(0, -a, 0)) end
	local g = p("cyl", 0, 0.27, 7.2, 3.1, 0.12, 0, 0x5ad8ff, NEON); g.Name = "Portal"
	p("cyl", 0, 0.29, 7.2, 2.1, 0.12, 0, 0x2a8aff, NEON); p("cyl", 0, 0.31, 7.2, 1.1, 0.12, 0, 0xc8f4ff, NEON)
	for _, s in { -1, 1 } do p("cyl", s * 2.1, 0.75, 7.2, 0.3, 1.2, 0, 0xc8ccd8, S({ mat = M.Slate })); p("ball", s * 2.1, 1.5, 7.2, 0.42, 0.42, 0.42, 0x9af2ff, NEON) end
	return m
end

function W.plaza(map, xm)
	local f = folder(map, "Plaza")
	local P = pen(f)
	local p = P.p
	p("box", 0, -0.5, 0, 175, 1, 175, 0x6fd04a, S({ mat = M.Grass })).Name = "Ground"
	p("cyl", 0, 0.01, 0, 48, 0.08, 0, 0xc8bfb0, S({ mat = M.Cobblestone })); p("cyl", 0, 0.0, 0, 49.6, 0.08, 0, 0xa89f90, { mat = M.Slate })
	p("cyl", 0, 0.03, 0, 20, 0.08, 0, 0xd8d0c0, { mat = M.Cobblestone })
	for i = 1, 8 do -- paths to every kitchen
		local a = (i - 1) / 8 * 2 * pi
		for k = 0, 3 do p("cyl", cos(a) * (25.6 + k * 2.4), 0.02, sin(a) * (25.6 + k * 2.4), 2.3, 0.1, 0, k % 2 == 0 and 0xd8ccb8 or 0xc8bca8, { mat = M.Slate }) end
	end
	-- fountain with a big burger on top
	local ST = { mat = M.Slate }
	p("cyl", 0, 0.2, 0, 8.4, 0.5, 0, 0xd8d0c4, S(ST)); p("ring", 0, 0.62, 0, 9, 1, 9, 0xd8d0c4, ST)
	for i = 0, 11 do local a = i / 12 * 2 * pi; p("box", cos(a) * 4.05, 0.5, sin(a) * 4.05, 0.8, 1, 2.2, 0xd8d0c4, S(ST), A(0, -a, 0)) end
	p("cyl", 0, 0.5, 0, 7.6, 0.4, 0, 0x3ab0ff, { mat = M.Glass, refl = 0.2, tr = 0.1 }).Name = "Water"
	p("cyl", 0, 1.5, 0, 1.1, 2.6, 0, 0xd8d0c4, S(ST)); p("cone", 0, 2.6, 0, 3.4, 1.2, 3.4, 0xd8d0c4, ST, A(pi, 0, 0)); p("cyl", 0, 3.15, 0, 3.4, 0.2, 0, 0xd8d0c4, S(ST)); p("cyl", 0, 3.2, 0, 3, 0.2, 0, 0x3ab0ff, { mat = M.Glass, tr = 0.1 })
	local fb = G.build("mega", { U = 2 * U, plain = true }); if not fb or fb.n < 4 then fb = G.build("classic", { U = 2 * U }) end
	K.place(fb, CF(0, 3.3 * U, 0)); fb.model.Name = "FountainBurger"; fb.model.Parent = f
	for i = 0, 7 do local a = i / 8 * 2 * pi + pi / 8; lamp(P, cos(a) * 11, sin(a) * 11, i % 2 == 0)
		local b = a + pi / 8; p("box", cos(b) * 9, 0.6, sin(b) * 9, 0.8, 0.14, 2.6, 0xc8884a, S(PLANK), A(0, -b, 0)); for _, s in { -1, 1 } do local o = CF(cos(b) * 9 * U, 0.3 * U, sin(b) * 9 * U) * A(0, -b, 0) * CF(0, 0, s * U); K.part(f, "box", V(0.6 * U, 0.6 * U, 0.2 * U), o, 0x5a5a64, S()) end
	end
	-- stands around the plaza, between the kitchens
	local function stand(k, name, title, col, fn)
		local a = (k + 0.5) / 8 * 2 * pi
		local q = folder(f, name)
		local cf = CFrame.lookAt(V(cos(a) * 21 * U, 0, sin(a) * 21 * U), V(0, 0, 0)) * A(0, pi, 0)
		local S2 = pen(q, cf)
		S2.p("cyl", 0, 0.06, 0, 6, 0.16, 0, col, S()); S2.p("cyl", 0, 0.1, 0, 5.4, 0.16, 0, 0xfff6e0, S())
		if title then sign(S2, 0, 4.7, -0.6, 5, title, col, false); for _, s in { -1, 1 } do S2.p("cyl", s * 2.3, 2.5, -0.6, 0.2, 4.8, 0, 0x8a5426, S(WOOD)) end end
		fn(S2)
		local at = Instance.new("Part"); at.Name = "Spot"; at.Anchored = true; at.CanCollide = false; at.CanQuery = false; at.Transparency = 1; at.Size = V(1, 1, 1); at.CFrame = cf; at.Parent = q
	end
	stand(0, "Wheel", "LUCKY WHEEL", 0xff4a8a, function(q)
		q.p("cyl", 0, 2.2, -0.5, 3.6, 0.3, 0, 0x3a1a5b, S(), A(pi / 2, 0, 0))
		for i = 0, 7 do local a = i / 8 * 2 * pi; q.p("ball", cos(a) * 0.95, 2.2 + sin(a) * 0.95, -0.3, 1.5, 0.95, 0.2, ({ 0xff9a3a, 0x3ac06a, 0x3a9aff, 0xffd21f, 0xb05aff, 0xff4a8a, 0x3affff, 0xffb84a })[i + 1], nil, A(0, 0, a)); q.p("ball", cos(a + 0.39) * 1.7, 2.2 + sin(a + 0.39) * 1.7, -0.3, 0.2, 0.2, 0.2, 0xfff2a0, NEON) end
		q.p("ball", 0, 2.2, -0.2, 0.7, 0.7, 0.4, 0xffd21f, GOLD); q.p("cone", 0, 3.95, -0.25, 0.5, 0.7, 0.3, 0xe0263f, nil, A(pi, 0, 0)); q.p("box", 0, 0.45, -0.5, 1.6, 0.9, 0.8, 0x7a4a22, S(WOOD))
	end)
	stand(1, "Machine", "BURGER MACHINE", 0xffd21f, function(q)
		q.p("box", 0, 1.5, -0.5, 2.8, 2.9, 1.7, 0xe0263f, S()); q.p("box", 0, 3, -0.5, 3, 0.35, 1.9, 0xffc81f, GOLD); q.p("box", 0, 0.2, -0.5, 3, 0.35, 1.9, 0xffc81f, GOLD)
		q.p("box", 0, 1.95, 0.37, 2.3, 1.2, 0.08, 0xfff6e0); for i = -1, 1 do q.p("box", i * 0.74, 1.95, 0.42, 0.66, 1.02, 0.06, 0x2a1a4a); q.p("ball", i * 0.74, 2.02, 0.48, 0.52, 0.3, 0.2, 0xe8a04a); q.p("box", i * 0.74, 1.87, 0.48, 0.5, 0.07, 0.16, 0x5ac83a); q.p("box", i * 0.74, 1.79, 0.48, 0.48, 0.09, 0.16, 0x5a2e1a); q.p("ball", i * 0.74, 1.72, 0.48, 0.5, 0.1, 0.18, 0xe8a04a) end
		q.p("box", 0, 0.8, 0.42, 1.7, 0.55, 0.1, 0x1a1a22); q.p("cyl", 1.55, 1.6, -0.4, 0.3, 0.35, 0, 0x5a5a64, GOLD, A(0, 0, pi / 2)); q.p("cyl", 1.75, 2.15, -0.4, 0.13, 1.2, 0, 0xc8d0d8, GOLD); q.p("ball", 1.75, 2.8, -0.4, 0.45, 0.45, 0.45, 0xff2a3a, { refl = 0.15 })
		for i = 0, 6 do q.p("ball", -1.35 + i * 0.45, 3.3, -0.1, 0.2, 0.2, 0.2, LC[i % 5 + 1], NEON) end
	end)
	stand(2, "Crates", "BURGER CRATES", 0xff9a3a, function(q)
		for i, c in D.CRATES do local x = (i - 2) * 1.75; q.p("box", x, 0.75, 0, 1.35, 1.2, 1.25, c.col, S(i == 2 and GOLD or nil)); q.p("box", x, 1.42, 0, 1.45, 0.2, 1.35, K.col(c.col):Lerp(Color3.new(1, 1, 1), 0.3), S()); q.p("box", x, 0.8, 0.64, 0.4, 0.45, 0.08, 0xffd21f, GOLD); for _, s in { -1, 1 } do q.p("box", x + s * 0.62, 0.75, 0.02, 0.16, 1.24, 1.3, 0x3a2416, WOOD) end end
	end)
	stand(4, "Gear", "GEAR SHOP", 0x3ac06a, function(q)
		q.p("box", 0, 0.7, 0, 4.2, 1.2, 1, 0xc8884a, S(PLANK)); q.p("box", 0, 1.35, 0, 4.5, 0.14, 1.3, 0xffffff, S()); for i = 0, 7 do q.p("box", -2.1 + i * 0.6, 3.55, 0.15, 0.6, 0.1, 1.9, i % 2 == 0 and 0x3ac06a or 0xffffff, nil, A(0.3, 0, 0)) end
		q.p("cyl", -1.3, 1.75, 0, 0.1, 1, 0, 0x9a6a3a, WOOD, A(0, 0, 0.3)); q.p("ring", -1.5, 2.45, 0, 0.8, 0.12, 0.8, 0x9a6a3a, nil, A(pi / 2, 0, 0)); q.p("box", 0.1, 1.7, 0, 0.6, 0.6, 0.6, 0xffffff, nil, A(0.1, 0.5, 0)); q.p("cyl", 1.4, 1.7, 0, 0.9, 0.6, 0, 0xffc81f, GOLD)
	end)
	stand(5, "Duels", "LIVE DUELS", 0xff5a6a, function(q)
		local b = q.p("box", 0, 2.4, -0.5, 4.2, 2.6, 0.2, 0x2a1a4a, S()); b.Name = "Board"
		local g = K.gui(b, "SurfaceGui", { Name = "Live", Face = Enum.NormalId.Back, CanvasSize = Vector2.new(840, 520), LightInfluence = 0 })
		K.gui(g, "TextLabel", { Name = "T", Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, Text = "No duels right now.\nWalk up to a player and press PLAYER to challenge them!", TextWrapped = true, TextSize = 54, Font = Enum.Font.FredokaOne, TextColor3 = Color3.new(1, 1, 1) })
		for _, s in { -1, 1 } do q.p("cyl", s * 2.5, 0.9, 0.2, 0.2, 1.4, 0, 0xd8a060, WOOD, A(0, 0, s * 0.4)) end
	end)
	for k, n in { [6] = "TOP COINS", [7] = "TOP DUELISTS" } do stand(k, k == 6 and "TopCoins" or "TopDuels", n, 0xffc81f, function(q)
		local b = q.p("box", 0, 2.35, -0.5, 4, 3.6, 0.2, 0x2a1a4a, S()); b.Name = "Board"
		local g = K.gui(b, "SurfaceGui", { Name = "Live", Face = Enum.NormalId.Back, CanvasSize = Vector2.new(800, 720), LightInfluence = 0 })
		K.gui(g, "TextLabel", { Name = "T", Size = UDim2.new(1, -40, 1, -40), Position = UDim2.fromOffset(20, 20), BackgroundTransparency = 1, Text = "Loading...", TextSize = 52, TextXAlignment = Enum.TextXAlignment.Left, TextYAlignment = Enum.TextYAlignment.Top, Font = Enum.Font.FredokaOne, TextColor3 = Color3.new(1, 1, 1), RichText = true })
	end) end
	-- the green around everything
	local R1 = 57
	for i = 0, 71 do local a = i / 72 * 2 * pi; local s = 2 * pi * 66 / 72; p("box", cos(a) * 66, 0.65, sin(a) * 66, 0.3, 1.3, 0.3, 0xfff6e6, S()); p("cone", cos(a) * 66, 1.42, sin(a) * 66, 0.4, 0.3, 0.4, 0xfff6e6); local b = a + pi / 72; for _, y in { 0.5, 0.95 } do p("box", cos(b) * 65.95, y, sin(b) * 65.95, 0.14, 0.18, s, 0xfff6e6, nil, A(0, -b, 0)) end; p("box", cos(b) * 66, 10, sin(b) * 66, 0.4, 20, s, 0xffffff, S({ tr = 1, shadow = false })) end
	local function clear(x, z) -- keep kitchens and paths open
		for i = 1, 8 do local l = W.kitchenCF(i):PointToObjectSpace(V(x * U, 0, z * U)) / U; if math.abs(l.X) < 10.6 and math.abs(l.Z) < 10 or math.abs(l.X) < 3 and l.Z > 0 and l.Z < 20 then return false end end
		return true
	end
	for i = 1, 120 do local a, r = rnd() * 2 * pi, 27 + rnd() * 37; local x, z = cos(a) * r, sin(a) * r; if clear(x, z) then local q = rnd(); if q < 0.34 and r > 32 then W.tree(P, x, z, rnd() < 0.3 and 1 or 0) elseif q < 0.6 then bush(P, x, z) elseif q < 0.72 then rock(P, x, z, 0.4 + rnd() * 0.5, 0xa8a8b0) else for _ = 1, 3 do flower(P, x + rnd() * 1.6, z + rnd() * 1.6) end end end end
	for i = 1, 150 do local a, r = rnd() * 2 * pi, 25.5 + rnd() * 39; local x, z = cos(a) * r, sin(a) * r; if clear(x, z) then tuft(P, x, z, ({ 0x58c03a, 0x6ad04a, 0x4aa834 })[rng:NextInteger(1, 3)]) end end
	for i = 0, 43 do local a = i / 44 * 2 * pi; local r = 70 + (i % 3) * 5; W.tree(P, cos(a) * r, sin(a) * r, i % 3 == 0 and 1 or 0) end
	-- soft hills far away
	for i = 0, 15 do local a = i / 16 * 2 * pi; p("ball", cos(a) * 98, -3, sin(a) * 98, 44, 16 + (i % 4) * 5, 44, i % 2 == 0 and 0x62c044 or 0x55b03c, { shadow = false }) end
	-- Christmas
	local X = pen(xm)
	local a = 3.5 / 8 * 2 * pi
	local T = X.at(CF(cos(a) * 21 * U, 0, sin(a) * 21 * U))
	T.p("cyl", 0, 0.7, 0, 0.9, 1.4, 0, 0x6a4022, S(WOOD))
	for i = 0, 4 do T.p("cone", 0, 2.4 + i * 1.35, 0, 5.4 - i * 0.95, 2.4, 5.4 - i * 0.95, i % 2 == 0 and 0x1a7a3a or 0x208a44); T.p("cone", 0, 3.05 + i * 1.35, 0, 3.1 - i * 0.55, 1.2, 3.1 - i * 0.55, 0xffffff) end
	for i = 0, 46 do local h = i / 46; local b = h * 2 * pi * 5; local r = (1 - h) * 2.75 + 0.15; T.p("ball", cos(b) * r, 1.5 + h * 7, sin(b) * r, 0.3, 0.3, 0.3, LC[i % 5 + 1], NEON).Name = "Bulb" end
	T.p("ball", 0, 9.5, 0, 0.7, 0.7, 0.7, 0xffe23b, NEON); for i = 0, 4 do T.p("cone", cos(i * 1.2566 + 0.31) * 0.5, 9.5 + sin(i * 1.2566 + 0.31) * 0.5, 0, 0.42, 0.75, 0.3, 0xffe23b, NEON, A(0, 0, i * 1.2566 + 0.31 - pi / 2)) end
	for i = 0, 6 do local b = i * 0.9 + 0.3; local s = 0.7 + (i % 3) * 0.25; local c = ({ 0xe0263f, 0x2a6ad0, 0x3ac06a, 0xffd21f })[i % 4 + 1]; T.p("box", cos(b) * 2.6, s / 2 + 0.05, sin(b) * 2.6, s, s, s, c, S(), A(0, b, 0)); T.p("box", cos(b) * 2.6, s / 2 + 0.05, sin(b) * 2.6, s * 1.03, s * 1.03, 0.14, 0xffffff, nil, A(0, b, 0)); T.p("box", cos(b) * 2.6, s / 2 + 0.05, sin(b) * 2.6, 0.14, s * 1.03, s * 1.03, 0xffffff, nil, A(0, b, 0)) end
	local gs = Instance.new("Part"); gs.Name = "GiftSpot"; gs.Anchored = true; gs.CanCollide = false; gs.CanQuery = false; gs.Transparency = 1; gs.Size = V(1, 1, 1); gs.CFrame = CF(cos(a) * 17.5 * U, 0, sin(a) * 17.5 * U); gs.Parent = xm
	for i = 0, 7 do local b, c = i / 8 * 2 * pi + pi / 8, (i + 1) / 8 * 2 * pi + pi / 8; lights(X, V(cos(b) * 11, 3.7, sin(b) * 11), V(cos(c) * 11, 3.7, sin(c) * 11), 10, 0.7) end
	for i = 1, 8 do local q = pen(xm, W.kitchenCF(i)); lights(q, V(-8.9, 4.05, -4.95), V(8.9, 4.05, -4.95), 26, 0.35); q.p("box", 0, 4.36, -6.65, 18.1, 0.16, 3.05, 0xffffff, { mat = M.Snow }, A(0.28, 0, 0)); for k = 0, 8 do q.p("ball", -8 + k * 2, 3.98, -5.15, 2.1, 0.45, 0.5, 0xffffff, { mat = M.Snow }) end end
	for i = 1, 70 do local b, r = rnd() * 2 * pi, 26 + rnd() * 38; local x, z = cos(b) * r, sin(b) * r; if clear(x, z) then X.p("ball", x, 0, z, 2 + rnd() * 3, 0.24, 2 + rnd() * 2.4, 0xffffff, { mat = M.Snow, shadow = false }, A(0, rnd() * 6, 0)) end end
end

local GROUND = { farm = { M.Grass, 0x7ad850 }, city = { M.Asphalt, 0x8a8a98 }, beach = { M.Sand, 0xffe0a0 }, volcano = { M.Basalt, 0x6a4238 }, snow = { M.Snow, 0xf4f9ff }, space = { M.Slate, 0x8a8aa4 }, glitch = { M.SmoothPlastic, 0x2a0a3a } }
local FENCE = { farm = 0x8a5a2a, city = 0x5a5a66, beach = 0xb88a5a, volcano = 0x3a2222, snow = 0xe8f0ff, space = 0x8a8aa8, glitch = 0xff3af0 }
local function prop(P, kind, x, z, obs)
	local p, q = P.p, rnd()
	local r = 1.3
	if kind == "farm" then
		if q < 0.16 then r = 2.7; p("box", x, 1.5, z, 4, 3, 3.2, 0xd8261a, S(PLANK)); for _, s in { -1, 1 } do p("box", x + s * 1.12, 3.65, z, 2.75, 0.2, 3.7, 0x7a2a1a, PLANK, A(0, 0, -s * 0.62)); p("box", x, 1, z + 1.68, 0.14, 2.3, 0.06, 0xd8261a, nil, A(0, 0, s * 0.65)) end; p("box", x, 1, z + 1.62, 1.6, 2, 0.1, 0xffffff); p("box", x, 3.4, z, 2, 1.2, 3.1, 0xd8261a, PLANK); p("box", x, 3.35, z + 1.6, 0.7, 0.7, 0.08, 0xffffff)
		elseif q < 0.34 then for i = 0, 1 do p("cyl", x + i * 1.35, 0.62, z, 1.24, 1.2, 0, 0xe8c860, S({ mat = M.Fabric }), A(pi / 2, 0, 0)); p("ring", x + i * 1.35, 0.62, z, 1.26, 1.25, 1.26, 0xc8a840, nil, A(pi / 2, 0, 0)) end
		elseif q < 0.46 then r = 0.8; p("cyl", x, 1, z, 0.16, 2, 0, 0x8a5a2a, S(WOOD)); p("cyl", x, 1.4, z, 0.13, 1.8, 0, 0x8a5a2a, WOOD, A(0, 0, pi / 2)); p("ball", x, 1.15, z, 0.8, 1, 0.55, 0x2a6ad0); p("ball", x, 2.05, z, 0.66, 0.66, 0.66, 0xe8c860); p("cyl", x, 2.3, z, 1.2, 0.07, 0, 0x9a6a3a); p("cone", x, 2.55, z, 0.7, 0.55, 0.7, 0x9a6a3a)
		else W.tree(P, x, z, q < 0.62 and 1 or 0) end
	elseif kind == "city" then
		if q < 0.72 then
			r = 2.9
			local h, w = 4 + rnd() * 9, 3 + rnd() * 1.5
			local c = ({ 0x6a8ab8, 0xd8c8b8, 0xd8a070, 0x8a6ab8, 0x5ab0a0 })[rng:NextInteger(1, 5)]
			p("box", x, h / 2, z, w, h, w, c, S({ mat = M.Concrete })); p("box", x, h, z, w + 0.35, 0.35, w + 0.35, K.col(c):Lerp(Color3.new(0, 0, 0), 0.3), S())
			for k = 1.3, h - 0.7, 1.5 do for side = 0, 3 do local a = side * pi / 2; for s = -1, 1, 2 do p("box", x + sin(a) * (w / 2) + cos(a) * s * w * 0.23, k, z + cos(a) * (w / 2) - sin(a) * s * w * 0.23, w * 0.3, 0.8, 0.08, rnd() < 0.45 and 0xfff2a0 or 0x9ac8f0, { shadow = false, refl = 0.1 }, A(0, a, 0)) end end end
			if rnd() < 0.5 then p("cyl", x, h + 0.8, z, 1.2, 1.2, 0, 0x9a6a3a, WOOD); p("cone", x, h + 1.6, z, 1.4, 0.5, 1.4, 0x6a4a2a) end
		else
			lamp(P, x, z); local c = ({ 0xe0263f, 0x2a6ad0, 0xffd21f })[rng:NextInteger(1, 3)]; local cx = x + 1.9
			p("box", cx, 0.55, z, 1.3, 0.6, 2.7, c, S({ refl = 0.08 })); p("ball", cx, 0.9, z - 0.1, 1.24, 1, 1.9, 0x9ad0f4, { refl = 0.15 }); p("box", cx, 1.36, z - 0.1, 0.9, 0.08, 0.9, c)
			for _, wx in { -0.62, 0.62 } do for _, wz in { -0.85, 0.85 } do p("cyl", cx + wx, 0.3, z + wz, 0.6, 0.24, 0, 0x1a1a1a, nil, A(0, 0, pi / 2)) end; p("ball", cx + wx * 0.65, 0.6, z + 1.35, 0.24, 0.24, 0.12, 0xfff6c0, NEON) end; r = 2.2
		end
	elseif kind == "beach" then
		if q < 0.5 then W.tree(P, x, z, 2)
		elseif q < 0.72 then p("cyl", x, 1.2, z, 0.12, 2.4, 0, 0xffffff, S()); for i = 0, 7 do p("ball", x, 2.35, z, 0.9, 0.7, 3, i % 2 == 0 and 0xff5a8a or 0xffffff, nil, A(0, i * pi / 8, 0)) end; p("box", x + 1.2, 0.04, z + 0.5, 1.9, 0.08, 0.95, 0x3ab0ff, { mat = M.Fabric })
		else for i = 0, 2 do p("cyl", x, 0.25 + i * 0.5, z, 1.7 - i * 0.45, 0.52, 0, 0xe8cc88, S({ mat = M.Sand })) end; for i = 0, 3 do p("cyl", x + cos(i * pi / 2) * 0.95, 0.5, z + sin(i * pi / 2) * 0.95, 0.55, 1, 0, 0xe0c47e, { mat = M.Sand }); p("cone", x + cos(i * pi / 2) * 0.95, 1.2, z + sin(i * pi / 2) * 0.95, 0.65, 0.5, 0.65, 0xe0c47e, { mat = M.Sand }) end; p("cyl", x, 1.9, z, 0.05, 0.8, 0, 0xffffff); p("box", x + 0.22, 2.15, z, 0.42, 0.26, 0.04, 0xe0263f) end
	elseif kind == "volcano" then
		if q < 0.22 then r = 3.2; p("cone", x, 2.2, z, 7.6, 4.6, 7.6, 0x4a2a2a, S({ mat = M.Basalt })); p("cyl", x, 3.7, z, 1.9, 0.9, 0, 0xff5a1a, NEON); for i = 0, 3 do local a = i * 1.6; p("ball", x + cos(a) * 1.5, 2.6, z + sin(a) * 1.5, 0.4, 2.4, 0.4, 0xff7a1a, NEON, A(0, -a, 0) * A(0, 0, 0.7)) end
		elseif q < 0.45 then local s = 2.8 + rnd() * 2; p("cyl", x, 0.03, z, s, 0.08, 0, 0xff6a1a, NEON); p("cyl", x, 0.02, z, s + 0.5, 0.08, 0, 0x2a1616, { mat = M.Basalt }); for i = 0, 2 do p("ball", x + rnd() - 0.5, 0.06, z + rnd() - 0.5, 0.35, 0.14, 0.35, 0xffc23a, NEON) end; r = 0
		elseif q < 0.62 then W.tree(P, x, z, 3) else rock(P, x, z, 0.8 + rnd() * 0.7, 0x4a2a2a) end
	elseif kind == "snow" then
		if q < 0.65 then W.tree(P, x, z, 4)
		elseif q < 0.82 then for i = 0, 2 do p("ball", x, 0.5 + i * 0.85 - i * i * 0.1, z, 1.3 - i * 0.33, 1.2 - i * 0.3, 1.3 - i * 0.33, 0xffffff, S({ mat = M.Snow })) end; p("cone", x, 1.85, z + 0.42, 0.17, 0.5, 0.17, 0xff8a1a, nil, A(pi / 2, 0, 0)); for _, s in { -1, 1 } do p("ball", x + s * 0.13, 2, z + 0.28, 0.1, 0.1, 0.08, 0x1a1a1a); p("cyl", x + s * 0.85, 1.4, z, 0.08, 0.9, 0, 0x5a3a1a, WOOD, A(0, 0, s * -1)) end; p("cyl", x, 1.62, z, 0.62, 0.16, 0, 0xe0263f)
		else rock(P, x, z, 0.9, 0xc8e8ff) end
	elseif kind == "space" then
		if q < 0.5 then rock(P, x, z, 0.6 + rnd(), 0x8a8aa8)
		elseif q < 0.75 then p("ring", x, 0.1, z, 3.4, 1, 3.4, 0x7a7a98, { mat = M.Slate }); p("cyl", x, 0.03, z, 2.6, 0.08, 0, 0x5a5a74, { mat = M.Slate }); r = 0
		else for i = 0, 2 do p("cone", x + cos(i * 2.1) * 0.4, 0.9 - i * 0.15, z + sin(i * 2.1) * 0.4, 0.9 - i * 0.2, 2.4 - i * 0.6, 0.9 - i * 0.2, 0x8af0ff, S({ mat = M.Glass, tr = 0.1, refl = 0.2 }), A(0.15 * i, i, 0.2 * i)) end end
	else local s = 0.9 + rnd() * 2; p("box", x, s / 2 + rnd() * 2.2, z, s, s, s, ({ 0xff3af0, 0x3affff, 0x7a3aff })[rng:NextInteger(1, 3)], S({ mat = M.Neon, tr = 0.15 }), A(rnd(), rnd(), 0)); r = s * 0.8 end
	if r > 0 then table.insert(obs, { x * U, z * U, r * U * 0.8 }) end
end
function W.zone(map, xm, zi, obsOut)
	local Z = D.ZONES[zi + 1]
	local kind = Z.props
	local f = folder(map, "Z" .. zi)
	local P = pen(f, CF(W.zonePos(zi)))
	local p = P.p
	local g = GROUND[kind]
	p("box", 0, -0.5, 0, 118, 1, 118, g[2], S({ mat = g[1] })).Name = "Ground"
	if kind == "glitch" then for i = -12, 12 do p("box", i * 4.6, 0.01, 0, 0.1, 0.06, 116, 0xff3af0, NEON); p("box", 0, 0.01, i * 4.6, 116, 0.06, 0.1, 0xff3af0, NEON) end; for i = 1, 26 do p("box", (rng:NextInteger(-6, 5) + 0.5) * 4.6, 0.0, (rng:NextInteger(-6, 5) + 0.5) * 4.6, 4.2, 0.06, 4.2, ({ 0x3affff, 0xff3af0, 0x7a3aff })[i % 3 + 1], { mat = M.Neon, tr = 0.45, shadow = false }) end
	else for i = 1, 26 do local a, r = rnd() * 2 * pi, rnd() * 34; p("cyl", cos(a) * r, 0.005, sin(a) * r, 3 + rnd() * 5, 0.05 + i * 0.0006, 0, K.col(Z.ground2):Lerp(K.col(g[2]), 0.45), { mat = g[1], shadow = false }) end end
	if kind == "city" then for i = 0, 1 do p("box", 0, 0.012 + i * 0.004, 0, i == 0 and 5 or 54, 0.05, i == 0 and 54 or 5, 0x3a3a44, { mat = M.Asphalt, shadow = false }) end; for i = -8, 8 do if math.abs(i) > 1 then p("box", 0, 0.03, i * 3, 0.24, 0.05, 1.5, 0xffe23b, { shadow = false }); p("box", i * 3, 0.03, 0, 1.5, 0.05, 0.24, 0xffe23b, { shadow = false }) end end end
	if kind == "beach" then for i = 0, 19 do local a = i / 20 * 2 * pi; p("ball", cos(a) * 52, -0.15, sin(a) * 52, 26, 0.7, 22, 0x3ac0f0, { mat = M.Glass, tr = 0.1, refl = 0.15, shadow = false }) end end
	local R, n = 26, 48
	for i = 0, n - 1 do local a = i / n * 2 * pi; local b = a + pi / n; local s = 2 * pi * R / n
		p("box", cos(a) * R, 0.65, sin(a) * R, 0.32, 1.35, 0.32, FENCE[kind], kind == "glitch" and S(NEON) or S(kind == "farm" and WOOD or nil))
		for _, y in { 0.45, 0.95 } do p("box", cos(b) * R, y, sin(b) * R, 0.13, 0.17, s, FENCE[kind], kind == "glitch" and NEON or nil, A(0, -b, 0)) end
		p("box", cos(b) * R, 9, sin(b) * R, 0.4, 18, s, 0xffffff, S({ tr = 1, shadow = false }))
	end
	local obs = {}
	for i = 1, 44 do local a, r = rnd() * 2 * pi, i <= 14 and 14 + rnd() * 9 or 29.5 + rnd() * 17; local x, z = cos(a) * r, sin(a) * r; if not (z > 11 and math.abs(x) < 6) and not (kind == "city" and r < 24 and (math.abs(x) < 5.5 or math.abs(z) < 5.5)) then prop(P, kind, x, z, r < 26 and obs or {}) end end
	for i = 1, 24 do local a, r = rnd() * 2 * pi, 5 + rnd() * 18; local x, z = cos(a) * r, sin(a) * r
		if not (z > 12 and math.abs(x) < 5) then
			if kind == "farm" then if rnd() < 0.5 then bush(P, x, z) else rock(P, x, z, 0.35, 0xa8a8b0); table.insert(obs, { x * U, z * U, 1.2 }) end; for _ = 1, 3 do flower(P, x + rnd() * 3, z + rnd() * 3) end; tuft(P, x - 1, z + 1, 0x58c03a)
			elseif kind == "city" then p("cyl", x, 0.32, z, 0.44, 0.64, 0, 0xe0263f, S()); p("ball", x, 0.66, z, 0.44, 0.36, 0.44, 0xe0263f); p("cyl", x, 0.45, z, 0.62, 0.16, 0, 0xc01a30, nil, A(0, 0, pi / 2)); table.insert(obs, { x * U, z * U, 1 })
			elseif kind == "beach" then p("ball", x, 0.06, z, 0.6, 0.35, 0.5, 0xffb0c0); tuft(P, x + 1, z, 0x9ac85a)
			elseif kind == "volcano" then rock(P, x, z, 0.4, 0x4a2a2a); tuft(P, x + 1, z, 0xff7a1a); table.insert(obs, { x * U, z * U, 1.2 })
			elseif kind == "snow" then rock(P, x, z, 0.45, 0xffffff); tuft(P, x + 1, z, 0xe0f0ff); table.insert(obs, { x * U, z * U, 1.2 })
			elseif kind == "space" then rock(P, x, z, 0.35, 0xa8a8c0); table.insert(obs, { x * U, z * U, 1 })
			else p("box", x, 0.2, z, 0.4, 0.4, 0.4, 0x3affff, NEON) end
		end
	end
	if kind == "space" then for i = 0, 3 do p("ball", cos(i * 1.7) * 70, 26 + i * 6, sin(i * 1.7) * 70, 9 + i * 4, 9 + i * 4, 9 + i * 4, ({ 0xff8a3a, 0x6ab0ff, 0xd8b070, 0xb06aff })[i + 1], { shadow = false }); if i == 2 then p("ring", cos(3.4) * 70, 38, sin(3.4) * 70, 32, 1.6, 32, 0xf0dca0, { shadow = false }, A(0.4, 0, 0.2)) end end end
	-- way home
	for k = 0, 11 do local a = k / 12 * 2 * pi; p("box", cos(a) * 1.9, 0.18, 19 + sin(a) * 1.9, 0.5, 0.36, 0.95, k % 2 == 0 and 0x9aa0b0 or 0x8a90a0, { mat = M.Slate }, A(0, -a, 0)) end
	p("cyl", 0, 0.1, 19, 3.4, 0.14, 0, 0xffc81f, NEON).Name = "Portal"; p("cyl", 0, 0.12, 19, 2.2, 0.14, 0, 0xff9a1a, NEON); p("cyl", 0, 0.14, 19, 1.1, 0.14, 0, 0xfff2a0, NEON)
	sign(P, 0, 3.6, 21.6, 4, "HOME", 0xffe23b, true); sign(P, 0, 3.9, -25, 7, string.upper(Z.n), 0xffffff, true)
	local X = pen(xm, P.cf); sign(X, -9, 3.6, -23, 6.4, "MERRY CHRISTMAS", 0xff4a5a, true); lights(X, V(-24, 1.5, -10), V(-9, 5, -23.4), 14, 0.5)
	obsOut[zi + 1] = obs
end
function W.arena(map, i)
	local f = folder(map, "A" .. i)
	local P = pen(f, CF(W.arenaPos(i)))
	local p = P.p
	p("box", 0, -0.5, 0, 95, 1, 80, 0x5ab84a, S({ mat = M.Grass })); p("box", 0, 0.0, 0, 38, 0.1, 22, 0x7ad850, S({ mat = M.Grass }))
	for k = 0, 8 do p("box", -16.9 + k * 4.22, 0.015, 0, 2.11, 0.1, 22, 0x6cca46, { mat = M.Grass, shadow = false }) end
	for _, s in { -1, 1 } do p("box", 0, 0.05, s * 10.9, 38, 0.08, 0.2, 0xffffff, { shadow = false }); p("box", s * 18.9, 0.05, 0, 0.2, 0.08, 22, 0xffffff, { shadow = false }) end
	p("box", 0, 0.05, 0, 0.2, 0.08, 22, 0xffffff, { shadow = false }); p("ring", 0, 0.05, 0, 6, 0.2, 6, 0xffffff, { shadow = false })
	for _, s in { -1, 1 } do
		local c = s < 0 and 0x2a6ad0 or 0xe0263f
		p("cyl", s * 14, 0.14, 0, 5.2, 0.24, 0, c, S()); p("cyl", s * 14, 0.2, 0, 4.4, 0.24, 0, K.col(c):Lerp(Color3.new(1, 1, 1), 0.35), S())
		p("cyl", s * 14, 0.8, 0, 1.1, 1.1, 0, 0xb8b8c4, { mat = M.Slate }); p("cyl", s * 14, 1.38, 0, 1.5, 0.12, 0, 0xffffff)
		p("cyl", s * 17.4, 2.4, 0, 0.18, 4.8, 0, 0xc8d0d8, S(GOLD)); p("box", s * 17.4 - s * 0.95, 4.1, 0, 1.8, 1.1, 0.08, c, { mat = M.Fabric })
		for k = 0, 3 do p("box", 0, 0.4 + k * 0.6, s * (13 + k * 1.15), 30, 0.8 + k * 0.0, 1.15, k % 2 == 0 and 0xc8884a or 0xb8783a, S(PLANK)) end
		for k = 0, 21 do local x = -14 + k * 1.33; local r = k % 4; local cc = ({ 0xe0263f, 0x2a6ad0, 0xffd21f, 0x3ac06a, 0xff6af0, 0xffffff })[(k * 5 + i) % 6 + 1]; local z = s * (13 + r * 1.15); local y = 0.8 + r * 0.6; local b = p("ball", x, y + 0.42, z, 0.62, 0.85, 0.5, cc); b.Name = "Crowd"; b = p("ball", x, y + 1.08, z, 0.62, 0.62, 0.62, ({ 0xffd2a8, 0xd89a6a, 0x7a4a2a })[k % 3 + 1]); b.Name = "Crowd" end
		p("box", 0, 6, s * 11.6, 39.5, 12, 0.4, 0xffffff, S({ tr = 1, shadow = false })); p("box", s * 19.6, 6, 0, 0.4, 12, 23.4, 0xffffff, S({ tr = 1, shadow = false }))
		p("box", 0, 0.55, s * 11.7, 39, 1.1, 0.25, 0xfff6e6, S()); for k = 0, 9 do p("box", -17.5 + k * 3.9, 0.55, s * 11.55, 1.95, 1.1, 0.06, c) end
	end
	sign(P, 0, 4.2, -17.4, 8, "BURGER DUEL", 0xff5a6a, true)
	for k = 0, 21 do local a = k / 22 * 2 * pi; W.tree(P, cos(a) * 33, sin(a) * 26, k % 3 == 0 and 1 or 0) end
	for _, x in { -12, 0, 12 } do for _, s in { -1, 1 } do lamp(P, x, s * 18.2, true) end end
end
function W.build(ws)
	local map = folder(ws, "Map")
	local xm = folder(map, "Xmas")
	W.plaza(map, xm)
	local ks = folder(map, "Kitchens")
	for i = 1, W.KITCHENS do W.kitchen(ks, i) end
	local zs, obs = folder(map, "Zones"), {}
	for z = 0, 6 do W.zone(zs, xm, z, obs) end
	local as = folder(map, "Arenas")
	for i = 1, W.ARENAS do W.arena(as, i) end
	return map, obs
end
return W
