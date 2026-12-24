--!nocheck
-- The burger guy: body, clothes, pets, nets, and every move he can do (all made in code)
local D = require(script.Parent.Data)
local K = require(script.Parent.Build)
local V, CF, A = Vector3.new, CFrame.new, CFrame.Angles
local M = Enum.Material
local GOLD, NEON = { mat = M.Metal, refl = 0.25 }, { mat = M.Neon, shadow = false }
local pi, sin, cos, abs = math.pi, math.sin, math.cos, math.abs
local C = {}
C.S = 2.36 -- studs for 1 unit of the phone game
C.BODIES = { { id = "casual", n = "Classic" }, { id = "spiky", n = "Spiky Hair" }, { id = "long", n = "Long Hair" }, { id = "chef", n = "Chef" } }
C.SKINS = { 0xffd2a8, 0xf0b888, 0xd89a6a, 0xa86a42, 0x7a4a2a, 0x4a2a1a }
C.HAIRS = { 0x1a1210, 0x4a2a1a, 0x8a5a2a, 0xe8c060, 0xd8481a, 0xf4f4f8, 0xff6af0, 0x3a8aff }
C.COLS = { 0xe0263f, 0xff8a1a, 0xffd21f, 0x3ac06a, 0x2a6ad0, 0x7a3aff, 0xff6af0, 0xffffff, 0x2a2a30, 0x8a5a3a, 0x3affff, 0xff5a8a }
C.DEFAULT = { body = "casual", skin = 0xffd2a8, shirt = 0x2a6ad0, pants = 0x3a2a5a, hat = 0xe8c020, hatType = "cap", hair = 0x4a2a1a, face = "none", back = "none", pet = "none", eyes = "dark" }
C.HIP = 2

-- name, size, joint parent, joint spot in parent, joint spot in this part
local RIG = {
	{ "LowerTorso", V(1.3, 0.6, 0.9), "HumanoidRootPart", V(0, -1.15, 0), V(0, 0, 0), "Root" },
	{ "UpperTorso", V(1.45, 1.4, 1), "LowerTorso", V(0, 0.15, 0), V(0, -0.65, 0), "Waist" },
	{ "Head", V(2, 2, 1.9), "UpperTorso", V(0, 0.62, 0), V(0, -0.95, 0), "Neck" },
	{ "RightUpperArm", V(0.45, 0.8, 0.45), "UpperTorso", V(0.78, 0.38, 0), V(0, 0.35, 0), "RightShoulder" },
	{ "RightLowerArm", V(0.4, 0.8, 0.4), "RightUpperArm", V(0, -0.35, 0), V(0, 0.35, 0), "RightElbow" },
	{ "LeftUpperArm", V(0.45, 0.8, 0.45), "UpperTorso", V(-0.78, 0.38, 0), V(0, 0.35, 0), "LeftShoulder" },
	{ "LeftLowerArm", V(0.4, 0.8, 0.4), "LeftUpperArm", V(0, -0.35, 0), V(0, 0.35, 0), "LeftElbow" },
	{ "RightUpperLeg", V(0.6, 0.85, 0.6), "LowerTorso", V(0.36, -0.15, 0), V(0, 0.36, 0), "RightHip" },
	{ "RightLowerLeg", V(0.5, 0.95, 0.5), "RightUpperLeg", V(0, -0.36, 0), V(0, 0.42, 0), "RightKnee" },
	{ "LeftUpperLeg", V(0.6, 0.85, 0.6), "LowerTorso", V(-0.36, -0.15, 0), V(0, 0.36, 0), "LeftHip" },
	{ "LeftLowerLeg", V(0.5, 0.95, 0.5), "LeftUpperLeg", V(0, -0.36, 0), V(0, 0.42, 0), "LeftKnee" },
}
local function deco(folder, bone, kind, pos, size, color, opt, rot)
	local o = { loose = true }
	for k, v in opt or {} do o[k] = v end
	local p = K.part(folder, kind, size, bone.CFrame * CF(pos) * (rot or CF()), color, o)
	return K.weld(p, bone)
end
local function mk(folder, bone) return function(kind, x, y, z, sx, sy, sz, c, opt, rot) return deco(folder, bone, kind, V(x, y, z), V(sx, sy, sz), c, opt, rot) end end

function C.skeleton(anchored)
	local m = Instance.new("Model")
	m.Name = "BurgerGuy"
	local root = Instance.new("Part")
	root.Name = "HumanoidRootPart"
	root.Size = V(1.8, 2, 1.2)
	root.Transparency = 1
	root.CanCollide = true
	root.CFrame = CF(0, 3, 0)
	root.Anchored = anchored == true
	root.CustomPhysicalProperties = PhysicalProperties.new(1.5, 0.3, 0)
	root.Parent = m
	for _, r in RIG do
		local p = Instance.new("Part")
		p.Name = r[1]
		p.Size = r[2]
		p.Transparency = 1
		p.CanCollide = false
		p.CanTouch = false
		p.Massless = true
		local par = m:FindFirstChild(r[3])
		p.CFrame = par.CFrame * CF(r[4]) * CF(r[5]):Inverse()
		p.Parent = m
		local j = Instance.new("Motor6D")
		j.Name = r[6]
		j.Part0, j.Part1 = par, p
		j.C0, j.C1 = CF(r[4]), CF(r[5])
		j.Parent = p
	end
	m.PrimaryPart = root
	return m
end

local HAT = {}
local F = -1 -- his face looks this way (-Z)
function HAT.cap(h, c) h("ball", 0, 0.52, 0.02, 2.22, 1.25, 2.14, c); h("ball", 0, 0.52, -1.1, 1.5, 0.16, 1.3, c); h("ball", 0, 1.13, 0, 0.24, 0.14, 0.24, 0xffffff) end
function HAT.beanie(h, c) h("ball", 0, 0.5, 0.02, 2.26, 1.5, 2.18, c); h("cyl", 0, 0.5, 0.02, 2.3, 0.34, 0, 0xffffff); h("ball", 0, 1.32, 0, 0.55, 0.55, 0.55, 0xffffff) end
function HAT.headband(h, c) h("cyl", 0, 0.42, 0, 2.14, 0.26, 0, c); h("box", 0.25, 0.3, 1.12, 0.2, 0.6, 0.08, c, nil, A(0.4, 0, 0.3)); h("box", -0.1, 0.24, 1.14, 0.2, 0.66, 0.08, c, nil, A(0.5, 0, -0.1)) end
function HAT.bunhat(h) h("ball", 0, 0.62, 0, 2.5, 1.5, 2.4, 0xe8a04a); h("cyl", 0, 0.55, 0, 2.52, 0.16, 0, 0xc87a2a); for i = 0, 10 do local t, r = i * 2.4, 0.25 + 0.75 * math.sqrt(i / 11); h("ball", cos(t) * r, 0.62 + 0.74 * math.sqrt(1 - (r / 1.27) ^ 2), sin(t) * r * 0.96, 0.17, 0.09, 0.12, 0xfff2d0, nil, A(0, -t, 0)) end end
function HAT.picklehat(h) h("ball", 0, 1.5, 0, 1.1, 2.1, 1.1, 0x5a8a2a, nil, A(0, 0, 0.12)); for i = 0, 8 do h("ball", cos(i * 2.3) * 0.5, 0.85 + i * 0.15, sin(i * 2.3) * 0.5, 0.18, 0.18, 0.18, 0x7ab04a) end end
function HAT.cheesehat(h) h("wedge", 0, 1.2, 0, 1.5, 0.85, 2, 0xffc21f, nil, A(0, pi, 0)); for i = 0, 2 do h("ball", 0.76, 1.0 + (i % 2) * 0.12, 0.5 - i * 0.45, 0.08, 0.28, 0.28, 0xe09a10) end end
function HAT.sodahat(h) h("cyl", 0, 1.35, 0, 1.1, 1.1, 0, 0xe0263f); h("cyl", 0, 1.35, 0, 1.13, 0.3, 0, 0xffffff); h("cyl", 0, 1.94, 0, 1.25, 0.12, 0, 0xf4f4f4); h("cyl", 0.2, 2.35, 0, 0.14, 0.9, 0, 0xff5a6a, nil, A(0, 0, -0.15)) end
function HAT.frieshat(h) h("box", 0, 1.2, 0, 1.2, 0.8, 0.7, 0xe0263f); for i = 0, 11 do h("box", -0.48 + (i % 6) * 0.19, 1.7 + ((i * 7) % 5) * 0.09, i < 6 and -0.15 or 0.15, 0.14, 0.8, 0.14, 0xffd04a, nil, A(0, 0, ((i * 5) % 7 - 3) * 0.05)) end; h("ball", 0, 1.2, -0.36, 0.5, 0.5, 0.06, 0xffd21f) end
function HAT.burgerhat(h, _, gold)
	local g = gold and GOLD or nil
	local function c(x) return gold and 0xffc81f or x end
	h("cyl", 0, 1.0, 0, 1.6, 0.24, 0, c(0xe8a04a), g); h("cyl", 0, 1.18, 0, 1.62, 0.2, 0, c(0x5a2e1a), g); h("box", 0, 1.3, 0, 1.4, 0.07, 1.4, c(0xffc21f), g, A(0, 0.6, 0)); h("cyl", 0, 1.37, 0, 1.72, 0.09, 0, c(0x5ac83a), g); h("ball", 0, 1.42, 0, 1.64, 0.95, 1.64, c(0xe8a04a), g)
end
function HAT.goldburger(h) HAT.burgerhat(h, 0, true); for i = 0, 6 do local t = i / 7 * 6.28; h("cone", cos(t) * 0.85, 1.08, sin(t) * 0.85, 0.3, 0.55, 0.3, 0xffe27a, GOLD); h("ball", cos(t) * 0.98, 0.9, sin(t) * 0.98, 0.2, 0.2, 0.2, i % 2 == 0 and 0xff3a5a or 0x3affff, NEON) end end
function HAT.chef(h) h("cyl", 0, 0.95, 0, 1.75, 0.65, 0, 0xffffff); for i = 0, 5 do local t = i * 1.047; h("ball", cos(t) * 0.55, 1.55, sin(t) * 0.55, 1.15, 1.05, 1.15, 0xffffff) end; h("ball", 0, 1.8, 0, 1.3, 1.1, 1.3, 0xffffff) end
function HAT.bunny(h) for _, s in { -1, 1 } do h("ball", s * 0.45, 1.75, 0, 0.5, 1.9, 0.3, 0xffffff, nil, A(0, 0, -s * 0.18)); h("ball", s * 0.45, 1.75, -0.1, 0.28, 1.5, 0.2, 0xff9ac0, nil, A(0, 0, -s * 0.18)) end; h("cyl", 0, 0.62, 0, 2.0, 0.14, 0, 0xffffff) end
function HAT.ducky(h) h("ball", 0, 1.25, 0.1, 1.2, 0.9, 1.5, 0xffd21f); h("ball", 0, 1.85, -0.4, 0.85, 0.85, 0.85, 0xffd21f); h("ball", 0, 1.8, -0.86, 0.46, 0.17, 0.42, 0xff8a1a); for _, s in { -1, 1 } do h("ball", s * 0.22, 1.98, -0.74, 0.15, 0.2, 0.12, 0x1a1a1a); h("ball", s * 0.6, 1.3, 0.2, 0.2, 0.5, 0.8, 0xffb81f) end end
function HAT.propeller(h) for i = 0, 5 do h("ball", 0, 0.5, 0.02, 0.42, 1.36, 2.2, ({ 0xe0263f, 0xffd21f, 0x2a6ad0 })[i % 3 + 1], nil, A(0, i * pi / 6, 0)) end; h("ball", 0, 0.48, -1.1, 1.3, 0.16, 1.1, 0x3ac06a); h("cyl", 0, 1.3, 0, 0.12, 0.4, 0, 0x6a6a74); local p = h("box", 0, 1.5, 0, 2, 0.07, 0.32, 0xffd21f, { name = "Prop" }); p.Name = "Prop" end
function HAT.tophat(h) h("cyl", 0, 0.8, 0, 2.5, 0.12, 0, 0x1a1a22); h("cyl", 0, 1.55, 0, 1.6, 1.5, 0, 0x1a1a22); h("cyl", 0, 1.0, 0, 1.64, 0.3, 0, 0xd8261a) end
function HAT.pirate(h) h("ball", 0, 0.85, 0, 2.9, 0.4, 1.9, 0x1a1a1a); h("ball", 0, 1.15, 0, 2.1, 1.3, 1.2, 0x1a1a1a); h("ball", 0, 1.3, -0.58, 0.45, 0.42, 0.14, 0xffffff); for _, s in { -1, 1 } do h("box", 0, 1.08, -0.62, 0.75, 0.11, 0.06, 0xffffff, nil, A(0, 0, s * 0.5)); h("ball", s * 0.1, 1.32, -0.66, 0.11, 0.13, 0.05, 0x1a1a1a) end end
function HAT.devil(h) for _, s in { -1, 1 } do h("cone", s * 0.62, 1.1, -0.1, 0.42, 0.75, 0.42, 0xd8101a, nil, A(0, 0, -s * 0.35)); h("cone", s * 0.8, 1.45, -0.1, 0.24, 0.5, 0.24, 0x8a0a10, nil, A(0, 0, s * 0.1)) end end
function HAT.crown(h) h("cyl", 0, 1.02, 0, 1.75, 0.5, 0, 0xffc81f, GOLD); for i = 0, 7 do local t = i / 8 * 6.28; h("cone", cos(t) * 0.76, 1.45, sin(t) * 0.76, 0.36, 0.5, 0.36, 0xffc81f, GOLD); h("ball", cos(t) * 0.86, 1.02, sin(t) * 0.86, 0.2, 0.2, 0.2, ({ 0xff3a5a, 0x3ad6ff, 0x5aff6a })[i % 3 + 1], NEON) end end
function HAT.halo(h) h("ring", 0, 1.75, 0, 1.9, 0.26, 1.9, 0xfff2a0, NEON) end
function HAT.astro(h) h("ball", 0, 0.05, 0, 3, 2.9, 2.9, 0xbfe8ff, { mat = M.Glass, tr = 0.72, shadow = false }); h("cyl", 0, -1.05, 0, 2, 0.3, 0, 0xf0f0f4); h("ring", 0, 0.1, -0.2, 2.9, 0.35, 2.9, 0xf0f0f4, nil, A(1.35, 0, 0)) end
function HAT.santa(h) h("cyl", 0, 0.62, 0, 2.2, 0.42, 0, 0xffffff); h("cone", 0, 1.45, 0.05, 1.95, 1.5, 1.95, 0xd8101a, nil, A(0.12, 0, -0.1)); h("ball", 0.16, 2.2, 0.16, 0.5, 0.5, 0.5, 0xffffff) end
local FACE = {}
function FACE.shades(h) for _, s in { -1, 1 } do h("box", s * 0.42, 0.02, -1.0, 0.68, 0.42, 0.08, 0x14141c, { refl = 0.2 }); h("box", s * 0.98, 0.1, -0.55, 0.06, 0.1, 0.9, 0x14141c) end; h("box", 0, 0.12, -1.02, 0.3, 0.1, 0.08, 0x14141c) end
function FACE.cool(h) h("box", 0, 0.05, -1.0, 1.75, 0.34, 0.1, 0xff3af0, NEON); for i = 0, 2 do h("box", 0, -0.04 + i * 0.1, -1.06, 1.6, 0.03, 0.03, 0x3affff, NEON) end; for _, s in { -1, 1 } do h("box", s * 0.95, 0.08, -0.55, 0.06, 0.12, 0.95, 0x1a0b2b) end end
function FACE.clown(h) h("ball", 0, -0.2, -1.06, 0.48, 0.48, 0.48, 0xff1a2a, { refl = 0.1 }) end
function FACE.stache(h) for _, s in { -1, 1 } do h("ball", s * 0.24, -0.38, -0.96, 0.56, 0.24, 0.2, 0x3a2010, nil, A(0, 0, s * 0.25)); h("ball", s * 0.5, -0.36, -0.88, 0.2, 0.26, 0.14, 0x3a2010, nil, A(0, 0, -s * 0.5)) end end
function FACE.ketchup(h) for _, s in { -1, 1 } do for i = 0, 1 do h("box", s * 0.62, -0.24 - i * 0.2, -0.84, 0.4, 0.09, 0.06, 0xd8101a, nil, A(0, -s * 0.5, s * 0.1)) end end end
function FACE.monocle(h) h("ring", 0.36, 0.02, -1.0, 0.62, 0.1, 0.62, 0xffc81f, GOLD, A(pi / 2, 0, 0)); h("cyl", 0.66, -0.4, -0.88, 0.04, 0.75, 0, 0xffc81f, GOLD) end
function FACE.beard(h) for i = -4, 4 do h("ball", i * 0.19, -0.58 + abs(i) * 0.07, -0.86 + abs(i) * 0.05, 0.46, 0.9 - abs(i) * 0.08, 0.4, 0xffffff) end; for _, s in { -1, 1 } do h("ball", s * 0.22, -0.32, -1.0, 0.5, 0.2, 0.2, 0xffffff, nil, A(0, 0, s * 0.25)) end end
local BACK = {}
function BACK.spatula(h) h("cyl", 0, -0.1, 0.66, 0.14, 2, 0, 0x2a2a30, nil, A(0, 0, 0.6)); h("box", -0.75, 0.95, 0.66, 0.65, 0.75, 0.08, 0xc8d0d8, GOLD, A(0, 0, 0.6)) end
function BACK.bag(h) h("cyl", 0, -0.35, 0.95, 1.3, 0.22, 0, 0xe8a04a); h("cyl", 0, -0.16, 0.95, 1.32, 0.18, 0, 0x5a2e1a); h("cyl", 0, -0.03, 0.95, 1.4, 0.09, 0, 0x5ac83a); h("ball", 0, 0.02, 0.95, 1.34, 0.9, 1.34, 0xe8a04a) end
local function cape(col) return function(h) for i = -2, 2 do h("box", i * 0.3, -0.45, 0.62 + (i % 2) * 0.05, 0.32, 2.1, 0.07, col, nil, A(-0.14, 0, i * 0.04)) end; h("box", 0, 0.55, 0.5, 1.4, 0.16, 0.16, 0xffc81f, GOLD) end end
BACK.cape, BACK.goldcape = cape(0xd8101a), cape(0xffc81f)
function BACK.wings(h) for _, s in { -1, 1 } do for i = 0, 4 do h("ball", s * (0.75 + i * 0.24), 0.55 - i * 0.02, 0.62, 0.34, 1.7 - i * 0.2, 0.12, i % 2 == 0 and 0xffffff or 0xeaf2ff, nil, A(0, 0, s * (0.35 + i * 0.16))) end end end
function BACK.dragonw(h) for _, s in { -1, 1 } do h("cyl", s * 0.95, 0.75, 0.62, 0.14, 1.7, 0, 0x7a0a1a, nil, A(0, 0, -s * 1.05)); for i = 0, 3 do h("cone", s * (0.6 + i * 0.36), 0.3 + i * 0.12, 0.62, 0.45, 1.3, 0.1, i % 2 == 0 and 0xb01a2a or 0x8a1020, nil, A(pi, 0, s * 0.12 * i)) end end end
function BACK.candycane(h) for i = 0, 6 do h("cyl", 0.5 - i * 0.16, -0.75 + i * 0.27, 0.68, 0.24, 0.29, 0, i % 2 == 0 and 0xffffff or 0xe0263f, nil, A(0, 0, 0.53)) end; for i = 0, 4 do local t = i * 0.7; h("ball", -0.72 + cos(t) * 0.28, 1.02 + sin(t) * 0.32, 0.68, 0.27, 0.27, 0.27, i % 2 == 0 and 0xe0263f or 0xffffff) end end

-- dress him (works again and again on the same body)
function C.dress(m, look)
	local old = m:FindFirstChild("Look")
	if old then old:Destroy() end
	local f = Instance.new("Folder")
	f.Name = "Look"
	local L = setmetatable({}, { __index = function(_, k) local v = look and look[k]; if v == nil then return C.DEFAULT[k] end; return v end })
	local skin, shirt, pants, hair = L.skin, L.shirt, L.pants, L.hair
	local chef = L.body == "chef"
	if chef and shirt == 0x2a6ad0 then shirt = 0xffffff end
	local function b(n) return mk(f, m:FindFirstChild(n)) end
	-- chest: a smooth rounded box
	local t = b("UpperTorso")
	for _, s in { -1, 1 } do
		t("cyl", s * 0.27, -0.08, 0, 0.94, 1.1, 0, shirt)
		t("ball", s * 0.3, 0.46, 0, 0.96, 0.5, 0.94, shirt)
	end
	t("box", 0, -0.08, 0, 0.56, 1.1, 0.94, shirt)
	t("cyl", 0, 0.62, 0, 0.62, 0.22, 0, skin)
	if chef then for i = 0, 2 do for _, s in { -1, 1 } do t("ball", s * 0.16, 0.25 - i * 0.32, -0.48, 0.12, 0.12, 0.06, 0x2a2a30) end end; t("ball", 0, 0.52, -0.36, 0.7, 0.24, 0.36, 0xd8261a) end
	local lt = b("LowerTorso")
	for _, s in { -1, 1 } do lt("cyl", s * 0.22, 0, 0, 0.9, 0.55, 0, pants); lt("ball", s * 0.24, -0.24, 0, 0.86, 0.36, 0.86, pants) end
	lt("cyl", 0, 0.24, 0, 0.98, 0.12, 0, 0x3a2416); lt("box", 0, 0, 0, 0.46, 0.55, 0.9, pants)
	lt("box", 0, 0.24, -0.5, 0.22, 0.16, 0.06, 0xffc81f, GOLD)
	for _, s in { "Right", "Left" } do
		local ua, la, ul, ll = b(s .. "UpperArm"), b(s .. "LowerArm"), b(s .. "UpperLeg"), b(s .. "LowerLeg")
		ua("ball", 0, 0.32, 0, 0.56, 0.56, 0.56, shirt); ua("cyl", 0, 0.1, 0, 0.52, 0.44, 0, shirt); ua("cyl", 0, -0.2, 0, 0.38, 0.3, 0, skin); ua("ball", 0, -0.35, 0, 0.38, 0.38, 0.38, skin)
		la("cyl", 0, 0.05, 0, 0.36, 0.6, 0, skin); la("ball", 0, -0.36, 0, 0.5, 0.5, 0.5, skin)
		ul("ball", 0, 0.3, 0, 0.62, 0.5, 0.66, pants); ul("cyl", 0, 0, 0, 0.6, 0.66, 0, pants); ul("ball", 0, -0.33, 0, 0.56, 0.5, 0.56, pants)
		ll("cyl", 0, 0.05, 0, 0.42, 0.75, 0, skin); ll("cyl", 0, -0.2, 0, 0.46, 0.16, 0, 0xffffff); ll("ball", 0, -0.35, -0.1, 0.56, 0.42, 0.86, 0x2a2a34); ll("box", 0, -0.47, -0.1, 0.5, 0.09, 0.76, 0xffffff)
	end
	-- head: big and smooth
	local h = b("Head")
	h("cyl", 0, 0, 0, 1.94, 0.95, 0, skin); h("ball", 0, 0.45, 0, 1.94, 1.05, 1.94, skin); h("ball", 0, -0.45, 0, 1.94, 1, 1.94, skin)
	local ec = L.eyes == "white" and 0xffffff or 0x1c1410
	for _, s in { -1, 1 } do
		h("ball", s * 0.36, 0, -0.9, 0.23, 0.46, 0.12, ec, nil, A(0, -s * 0.38, 0)).Name = "Eye"
		h("ball", s * 0.32, 0.12, -0.965, 0.08, 0.11, 0.05, L.eyes == "white" and 0x9ad8ff or 0xffffff, nil, A(0, -s * 0.38, 0)).Name = "Eye"
		h("box", s * 0.38, 0.4, -0.88, 0.36, 0.09, 0.08, hair, nil, A(0, -s * 0.4, -s * 0.12))
		h("ball", s * 0.98, -0.02, 0, 0.22, 0.42, 0.34, skin)
	end
	h("ball", 0, -0.18, -0.98, 0.2, 0.17, 0.17, K.col(skin):Lerp(Color3.new(0.6, 0.2, 0.1), 0.12))
	local ht = L.hatType or "none"
	local covered = ht == "cap" or ht == "beanie" or ht == "bunhat" or ht == "propeller" or ht == "santa" or ht == "chef"
	h("ball", 0, 0.26, 0.28, 2.1, 1.7, 1.78, hair); h("ball", 0, 0.62, 0.02, 2.06, 0.95, 2.0, hair)
	if not covered and L.body ~= "chef" then
		if L.body == "spiky" then for i = 0, 15 do local q, r = i * 2.4, 0.15 + 0.75 * math.sqrt(i / 16); h("cone", cos(q) * r, 1.12 - r * r * 0.5, sin(q) * r + 0.08, 0.55, 0.85, 0.55, hair, nil, A(0, -q, 0) * A(0, 0, -r * 1.05)) end
		else for i = 0, 5 do local q = -1.1 + i * 0.44; h("ball", sin(q) * 0.72, 0.62, -cos(q) * 0.78 - 0.02, 0.6, 0.42, 0.4, hair, nil, A(0, -q, 0.25)) end; h("ball", 0.1, 1.05, 0, 0.9, 0.34, 0.8, hair, nil, A(0, 0, 0.2)) end
	end
	if L.body == "long" then h("ball", 0, -0.45, 0.62, 1.95, 2.3, 0.95, hair); for _, s in { -1, 1 } do h("ball", s * 0.9, -0.35, 0.05, 0.42, 1.8, 0.7, hair) end end
	if L.body == "chef" and (ht == "none" or ht == "cap") then ht = "chef" end
	if HAT[ht] then HAT[ht](h, L.hat) end
	if FACE[L.face] then FACE[L.face](h) end
	if BACK[L.back] then BACK[L.back](t) end
	f.Parent = m
	return m
end

-- things he holds
local HELD = {}
function HELD.net(h, d)
	local col = ({ stick = 0x9a6a3a, bignet = 0x9a6a3a, fastnet = 0x2a9aff, sticky = 0x5ac83a, goldnet = 0xffc81f, vacuum = 0xb8c4d0 })[d] or 0x9a6a3a
	local op = (d == "goldnet" or d == "vacuum") and GOLD or nil
	local r = ({ stick = 1.3, bignet = 1.7, fastnet = 1.6, sticky = 1.7, goldnet = 1.8, vacuum = 1.5 })[d] or 1.3
	h("cyl", 0, 0, -1.2, 0.2, 3, 0, col, op, A(pi / 2, 0, 0))
	if d == "vacuum" then h("cone", 0, 0, -3, r, 1.3, r, 0x5a6a7a, op, A(pi / 2, 0, 0)); h("ring", 0, 0, -3.6, r, 0.3, r, 0x3affff, NEON, A(pi / 2, 0, 0)); return end
	h("ring", 0, 0, -2.7 - r / 2, r, 0.18, r, col, op)
	h("ball", 0, -0.35, -2.7 - r / 2, r * 0.9, 1.1, r * 0.9, d == "sticky" and 0xc8ff9a or 0xffffff, { tr = 0.55, shadow = false })
end
function HELD.bat(h) h("cyl", 0, 0, -0.5, 0.22, 1.4, 0, 0x8a5a2a, nil, A(pi / 2, 0, 0)); h("cyl", 0, 0, -1.8, 0.46, 1.6, 0, 0xd8a060, nil, A(pi / 2, 0, 0)); h("ball", 0, 0, -2.6, 0.46, 0.46, 0.4, 0xd8a060); h("ball", 0, 0, 0.2, 0.34, 0.34, 0.2, 0x8a5a2a) end
function HELD.mustard(h) h("cyl", 0, 0.1, -0.3, 0.7, 1.2, 0, 0xffd21f); h("cyl", 0, 0.75, -0.3, 0.74, 0.14, 0, 0xe0263f); h("cone", 0, 1.05, -0.3, 0.42, 0.6, 0.42, 0xffd21f) end
function HELD.phone(h) h("box", 0, -0.1, -0.16, 0.5, 0.85, 0.1, 0x1a1a22); h("box", 0, -0.1, -0.1, 0.42, 0.74, 0.04, 0x6a9aff, NEON) end
function C.hold(m, what, id)
	local o = m:FindFirstChild("Held")
	if o then o:Destroy() end
	if not what then return end
	local f = Instance.new("Folder")
	f.Name = "Held"
	local hand = m:FindFirstChild("RightLowerArm")
	local base = mk(f, hand)
	HELD[what](function(kind, x, y, z, ...) return base(kind, x, y - 0.38, z, ...) end, id)
	f.Parent = m
	return f
end
function C.jetpack(m, on)
	local o = m:FindFirstChild("Jet")
	if o then o:Destroy() end
	if not on then return end
	local f = Instance.new("Folder")
	f.Name = "Jet"
	local h = mk(f, m:FindFirstChild("UpperTorso"))
	for _, s in { -1, 1 } do h("cyl", s * 0.4, 0, 0.85, 0.6, 1.3, 0, 0xb8c4d0, GOLD); h("ball", s * 0.4, 0.65, 0.85, 0.6, 0.6, 0.6, 0xe0263f); h("cone", s * 0.4, -0.8, 0.85, 0.56, 0.5, 0.56, 0x5a6470, GOLD); h("cone", s * 0.4, -1.4, 0.85, 0.42, 1, 0.42, 0xff9a1a, { mat = M.Neon, name = "JetFire", tr = 1 }, A(pi, 0, 0)) end
	f.Parent = m
end

-- ================= moves =================
C.ROOTC0 = V(0, -1.15, 0)
local function limb(up, target, pole, a, b)
	-- up = joint spot, target = where the hand/foot goes, both in the parent's space
	local d = target - up
	local l = math.clamp(d.Magnitude, 0.15, a + b - 0.01)
	if d.Magnitude < 0.01 then d = V(0, -1, 0) end
	d = d.Unit
	local side = pole - d * pole:Dot(d)
	if side.Magnitude < 0.05 then side = V(0, 0, -1) - d * d:Dot(V(0, 0, -1)) end
	side = side.Magnitude > 0.01 and side.Unit or V(1, 0, 0)
	local ca = math.clamp((a * a + l * l - b * b) / (2 * a * l), -1, 1)
	local u = (d * ca + side * math.sqrt(1 - ca * ca)).Unit
	local lo = (d * l - u * a)
	lo = lo.Unit
	local hinge = u:Cross(lo)
	if hinge.Magnitude < 0.02 then hinge = side:Cross(u) end
	hinge = hinge.Unit
	local y = -u
	local rot = CFrame.fromMatrix(V(0, 0, 0), hinge, y, hinge:Cross(y))
	return rot, A(math.acos(math.clamp(u:Dot(lo), -1, 1)), 0, 0)
end
local EL = 0.7 -- upper arm length, forearm to the fist
-- pose = { Root=, Waist=, Neck=, RightShoulder= ...} ; missing ones go back to rest
-- phone game spots: x left, y up from the floor, z forward, in units
local function toStud(x, y, z) return V(-x, y, -z) * C.S end
local function arm(P, s, x, y, z, ex, ey, ez)
	local sh = V(s == "Right" and 0.78 or -0.78, 2.9, 0)
	local r, e = limb(sh, toStud(x, y, z), V(-(ex or 0), ey or -1, -(ez or 0)), EL, 0.72)
	P[s .. "Shoulder"], P[s .. "Elbow"] = r, e
end
local function leg(P, s, x, y, z, kx, ky, kz)
	local off = P.Root and P.Root.Position or V(0, 0, 0)
	local hip = V(s == "Right" and 0.36 or -0.36, 1.7, 0) + off
	local r, e = limb(hip, toStud(x, y, z) + V(0, 0.42, 0), V(-(kx or 0), ky or 0.2, -(kz or 1)), 0.72, 0.84)
	if P.Root then r = (P.Root - P.Root.Position):Inverse() * r end
	P[s .. "Hip"], P[s .. "Knee"] = r, e
end
local function body(P, x, y, rz, ry) P.Root = CF(-(x or 0) * C.S, (y or 0) * C.S, 0) * A(0, ry or 0, rz or 0) end

local MOVE = {}
local function keys(P, K2, ph)
	local i = 1
	while i < #K2 - 1 and ph > K2[i + 1][1] do i += 1 end
	local a, b = K2[i][2], K2[i + 1][2]
	local q = math.clamp((ph - K2[i][1]) / (K2[i + 1][1] - K2[i][1]), 0, 1)
	q = q * q * (3 - 2 * q)
	local function L(k) return (a[k] or 0) + ((b[k] or 0) - (a[k] or 0)) * q end
	local function LV(k, d) local x, y = a[k] or b[k] or d, b[k] or a[k] or d; local o = {}; for n = 1, 6 do o[n] = x[n] + (y[n] - x[n]) * q end; return o end
	body(P, L("x"), L("y"), L("rz"), L("ry"))
	local yy = L("y")
	if a.R or b.R then local v = LV("R"); arm(P, "Right", v[1], v[2] + yy, v[3], v[4], v[5], v[6]); v = LV("L"); arm(P, "Left", v[1], v[2] + yy, v[3], v[4], v[5], v[6]) end
	local v = LV("LL", { 0.15, 0, 0.03, 0, 0.2, 1 }); leg(P, "Left", v[1], v[2], v[3], v[4], v[5], v[6])
	v = LV("LR", { -0.15, 0, 0.03, 0, 0.2, 1 }); leg(P, "Right", v[1], v[2], v[3], v[4], v[5], v[6])
end
local function mix(...) local o = {}; for _, t in { ... } do for k, v in t do o[k] = v end end; return o end
local function floss(s, f) return { x = -s * 0.09, y = -0.05, rz = s * 0.05, R = { s * 0.55, 0.98, f and 0.32 or -0.3, 0, -1, 0 }, L = { s * 0.55, 0.98, f and -0.3 or 0.32, 0, -1, 0 }, LL = { 0.17, 0, 0.02, 0, 0.2, 1 }, LR = { -0.17, 0, 0.02, 0, 0.2, 1 } } end
local dn = { LL = { 0.15, 0, 0.03, 0, 0.2, 1 }, LR = { -0.15, 0, 0.03, 0, 0.2, 1 } }
local function chest(s) return { y = -0.03, ry = s * 0.12, R = { s * 0.25, 1.12, 0.5, 0, -1, -0.4 }, L = { s * 0.25, 1.02, 0.46, 0, -1, -0.4 } } end
local function knee(s) return s > 0 and { y = 0.06, LL = { 0.13, 0.34, 0.2, 0, 0.4, 1 }, LR = { -0.15, 0, 0.03, 0, 0.2, 1 } } or { y = 0.06, LR = { -0.13, 0.34, 0.2, 0, 0.4, 1 }, LL = { 0.15, 0, 0.03, 0, 0.2, 1 } } end
local function step(s) return { x = s * 0.1, y = -0.04, rz = -s * 0.05, R = s > 0 and { -0.32, 0.85, 0.22, 0, -1, -0.3 } or { -0.3, 0.82, -0.12, 0, -1, -0.3 }, L = s > 0 and { 0.3, 0.82, -0.12, 0, -1, -0.3 } or { 0.32, 0.85, 0.22, 0, -1, -0.3 }, LL = s > 0 and { 0.36, 0.05, 0.02, 1, 0.3, 0.6 } or { 0.17, 0, 0.03, 0, 0.2, 1 }, LR = s > 0 and { -0.17, 0, 0.03, 0, 0.2, 1 } or { -0.36, 0.05, 0.02, -1, 0.3, 0.6 } } end
local function up(s) return { y = -0.03, R = { -0.72 + s * 0.05, 1.74 + s * 0.06, 0.14, -1, 0, -0.2 }, L = { 0.72 + s * 0.05, 1.74 - s * 0.06, 0.14, 1, 0, -0.2 } } end
local function pop(s) return s > 0 and { LL = { 0.15, 0.1, 0.1, 0, 0.2, 1 }, LR = { -0.15, 0, 0.03, 0, 0.2, 1 } } or { LL = { 0.15, 0, 0.03, 0, 0.2, 1 }, LR = { -0.15, 0.1, 0.1, 0, 0.2, 1 } } end
local function low(s) return { y = -0.07, R = { -0.32, 0.92 + s * 0.12, 0.22, 0, -1, -0.5 }, L = { 0.32, 0.92 - s * 0.12, 0.22, 0, -1, -0.5 } } end
local function slide(o) return o and { LL = { 0.34, 0, 0.06, 1, 0.2, 0.8 }, LR = { -0.34, 0, 0.06, -1, 0.2, 0.8 } } or { LL = { 0.1, 0, 0.03, 0, 0.2, 1 }, LR = { -0.1, 0, 0.03, 0, 0.2, 1 } } end
local KEYS = {
	floss = { 0.48, { { 0, floss(1, true) }, { 0.5, floss(-1, false) }, { 1, floss(1, true) } } },
	default = { 1.6, { { 0, mix(chest(1), dn) }, { 0.12, mix(chest(-1), knee(1)) }, { 0.25, mix(chest(1), dn) }, { 0.37, mix(chest(-1), knee(-1)) }, { 0.5, mix(chest(1), dn) }, { 0.62, step(1) }, { 0.75, step(-1) }, { 0.87, step(1) }, { 1, mix(chest(1), dn) } } },
	electro = { 2, { { 0, mix(up(1), pop(1)) }, { 0.1, mix(up(-1), pop(-1)) }, { 0.2, mix(up(1), pop(1)) }, { 0.3, mix(up(-1), pop(-1)) }, { 0.4, mix(up(1), pop(1)) }, { 0.5, mix(low(1), slide(true)) }, { 0.6, mix(low(-1), slide(false)) }, { 0.7, mix(low(1), slide(true)) }, { 0.8, mix(low(-1), slide(false)) }, { 0.9, mix(low(1), slide(true)) }, { 1, mix(up(1), pop(1)) } } },
}
local tuck = { y = 0.1, LL = { 0.12, 0.2, 0.1, 0, 0.3, 1 }, LR = { -0.12, 0.2, 0.1, 0, 0.3, 1 } }
local function kick(s) return s > 0 and { y = 0.05, rz = -0.1, LL = { 0.62, 0.32, 0.12, 0.6, 0.5, 0.6 }, LR = { -0.1, 0, 0, 0, 0.2, 1 } } or { y = 0.05, rz = 0.1, LR = { -0.62, 0.32, 0.12, -0.6, 0.5, 0.6 }, LL = { 0.1, 0, 0, 0, 0.2, 1 } } end
local LKEYS = { { 0, tuck }, { 0.14, kick(1) }, { 0.36, kick(1) }, { 0.5, tuck }, { 0.64, kick(-1) }, { 0.86, kick(-1) }, { 1, tuck } }
C.LEN = { wave = 2.4, cheer = 2.2, default = 6.4, dance = 5, floss = 5.8, electro = 6, flex = 2.6, spin = 1.6, takel = 6.3, snowball = 1.1 }
function MOVE.wave(P, t) arm(P, "Right", -0.78, 2.05 + sin(t * 9) * 0.02, 0.15, -1, -0.3, 0); P.RightElbow = P.RightElbow * A(0, 0, sin(t * 9) * 0.45); P.Neck = A(0, 0, 0.08) end
function MOVE.cheer(P, t) local k = abs(sin(t * 8)); body(P, 0, k * 0.22); arm(P, "Right", -0.6, 1.95 + k * 0.1, 0.1, -1, 0, 0); arm(P, "Left", 0.6, 1.95 + k * 0.1, 0.1, 1, 0, 0); P.Neck = A(0.15, 0, 0) end
function MOVE.dance(P, t) local k = sin(t * 7.5); body(P, k * 0.12, abs(cos(t * 7.5)) * 0.08, -k * 0.08); leg(P, "Left", 0.15, k > 0.3 and 0.1 or 0, 0.03, 0, 0.2, 1); leg(P, "Right", -0.15, k < -0.3 and 0.1 or 0, 0.03, 0, 0.2, 1); arm(P, "Right", -0.5, 1.4 + k * 0.45, 0.35, 0, -1, -1); arm(P, "Left", 0.5, 1.4 - k * 0.45, 0.35, 0, -1, -1); P.Neck = A(0, 0, k * 0.15) end
function MOVE.flex(P, t) local k = math.min(1, t * 4); body(P, 0, sin(t * 10) * 0.012); arm(P, "Right", -0.52, 1.1 + 0.65 * k, 0.12, -1, -0.25, 0); arm(P, "Left", 0.52, 1.1 + 0.65 * k, 0.12, 1, -0.25, 0); P.Neck = A(0, sin(t * 2.4) * 0.6, 0) end
function MOVE.spin(P, t) P.Root = CF(0, sin(math.min(1, t / 1.6) * pi) * 1.4, 0) * A(0, t * 14, 0); arm(P, "Right", -0.75, 1.25, 0, 0, -1, 0); arm(P, "Left", 0.75, 1.25, 0, 0, -1, 0) end
function MOVE.takel(P, t) keys(P, LKEYS, (t % 0.79) / 0.79); arm(P, "Right", -0.34, 1.74, 0.5, -1, -0.2, 0); arm(P, "Left", 0.4, 0.98, 0, 1, 0, -0.35); P.Neck = A(0.12, 0, 0.08) end
function MOVE.snowball(P, t) if t < 0.5 then arm(P, "Right", -0.4, 1.2 + t * 1.2, -0.45, 0, -1, -1) else arm(P, "Right", -0.3, 1.5, 0.6, 0, -1, 0) end end
function MOVE.dizzy(P, t) P.Root = CF(0, abs(sin(t * 3)) * 3.2, 0) * A(0, t * 30, 0); arm(P, "Right", -0.75, 1.3, 0, 0, -1, 0); arm(P, "Left", 0.75, 1.3, 0, 0, -1, 0) end
function MOVE.lose(P, t) body(P, 0, -0.02); arm(P, "Right", -0.2, 1.62, 0.42, -1, 0, 0); arm(P, "Left", 0.2, 1.62, 0.42, 1, 0, 0); P.Neck = A(-0.45, sin(t * 6) * 0.12, 0); P.Waist = A(-0.18, 0, 0) end
function MOVE.sit(P, t) P.Root = CF(0, -1.35, 0); for _, s in { "Right", "Left" } do local k = s == "Right" and 1 or -1; P[s .. "Hip"] = A(1.45, 0, k * 0.14); P[s .. "Knee"] = A(-0.15, 0, 0) end; arm(P, "Right", -0.42, 0.75, -0.3, -1, 0.2, -0.4); arm(P, "Left", 0.42, 0.75, -0.3, 1, 0.2, -0.4); P.Waist = A(-0.1, 0, 0); P.Neck = A(0, sin(t * 0.5) * 0.35, 0) end
function MOVE.sleep(P, t) local k = math.min(1, t * 1.5); P.Root = CF(0, -1.45 * k, 0) * A(k * pi / 2, 0, 0); arm(P, "Right", -0.4, 1.1, 0.25, -1, 0, 0); arm(P, "Left", 0.4, 1.1, 0.25, 1, 0, 0); P.Waist = A(sin(t * 1.6) * 0.04, 0, 0); P.Neck = A(0, 0.25, 0) end
function MOVE.phone(P, t) arm(P, "Right", -0.1, 1.12, 0.45, -1, -0.6, 0); arm(P, "Left", 0.12, 1.06, 0.42, 1, -0.6, 0); P.Neck = A(-0.38, 0, 0); if sin(t * 5) > 0.6 then P.RightElbow = P.RightElbow * A(0.06, 0, 0) end end
function MOVE.juggle(P, t) local k = sin(t * 10); arm(P, "Right", -0.32, 1.3 + k * 0.14, 0.45, -1, -0.5, 0); arm(P, "Left", 0.32, 1.3 - k * 0.14, 0.45, 1, -0.5, 0); P.Neck = A(0.2, 0, 0) end
function MOVE.meditate(P, t) P.Root = CF(0, 0.3 + sin(t * 2) * 0.2, 0); for _, s in { "Right", "Left" } do local k = s == "Right" and 1 or -1; P[s .. "Hip"] = A(1.35, -k * 0.75, 0) ; P[s .. "Knee"] = A(-1.7, 0, k * 0.5) end; arm(P, "Right", -0.42, 0.85, 0.32, -1, 0, 0); arm(P, "Left", 0.42, 0.85, 0.32, 1, 0, 0); P.Neck = A(-0.08, 0, 0) end
for n, k in KEYS do MOVE[n] = function(P, t) keys(P, k[2], (t % k[1]) / k[1]) end end
C.MOVE = MOVE

-- st: speed, air (vertical speed or nil), carry, hold, emote, emoteT, swing (0..1 or nil), run phase, jet, hit
function C.pose(st, t)
	local P = {}
	if st.emote and MOVE[st.emote] then
		MOVE[st.emote](P, st.emoteT or t)
		return P
	end
	local sp = st.speed or 0
	if st.air then
		local v = math.clamp(st.air / 40, -1, 1)
		P.Root = CF() * A(-0.12 * v, 0, 0)
		P.RightHip, P.RightKnee = A(0.75 + v * 0.25, 0, 0), A(-1.1, 0, 0)
		P.LeftHip, P.LeftKnee = A(-0.1, 0, 0), A(-0.55 - v * 0.3, 0, 0)
		P.RightShoulder, P.RightElbow = A(0.3, 0, 1.0 - v * 0.8), A(0.4, 0, 0)
		P.LeftShoulder, P.LeftElbow = A(0.3, 0, -1.0 + v * 0.8), A(0.4, 0, 0)
		if st.jet then P.RightHip, P.LeftHip, P.RightKnee, P.LeftKnee = A(-0.15, 0, 0), A(-0.05, 0, 0), A(-0.3, 0, 0), A(-0.4, 0, 0) end
	elseif sp > 1 then
		local ph = st.phase or t * 10
		local r = math.clamp(sp / 17, 0.35, 1.15)
		local s, c = sin(ph), cos(ph)
		P.Root = CF(0, abs(c) * 0.26 * r - 0.1, 0) * A(-0.14 * r, s * 0.12, 0)
		P.Waist = A(-0.06 * r, -s * 0.24, 0)
		P.Neck = A(0.16 * r, s * 0.12, sin(ph) * 0.05)
		P.RightHip, P.LeftHip = A(s * 0.95 * r + 0.12, 0, 0), A(-s * 0.95 * r + 0.12, 0, 0)
		P.RightKnee, P.LeftKnee = A(-math.max(0, -c) * 1.45 * r - 0.12, 0, 0), A(-math.max(0, c) * 1.45 * r - 0.12, 0, 0)
		P.RightShoulder, P.LeftShoulder = A(-s * 0.95 * r, 0, 0.14), A(s * 0.95 * r, 0, -0.14)
		P.RightElbow, P.LeftElbow = A(0.75 * r + 0.15, 0, 0), A(0.75 * r + 0.15, 0, 0)
	else
		local b = sin(t * 2.2)
		P.Root = CF(sin(t * 0.7) * 0.03, b * 0.025 - 0.03, 0) * A(0, 0, sin(t * 0.7) * 0.015)
		P.Waist = A(b * 0.025, 0, 0)
		P.Neck = A(b * 0.02, sin(t * 0.55) * 0.3 * (sin(t * 0.23) > 0 and 1 or 0.2), sin(t * 0.7) * 0.03)
		P.RightShoulder, P.LeftShoulder = A(0.05 + b * 0.03, 0, 0.12 + b * 0.02), A(0.05 - b * 0.03, 0, -0.12 - b * 0.02)
		P.RightElbow, P.LeftElbow = A(0.18, 0, 0), A(0.18, 0, 0)
		P.RightHip, P.LeftHip = A(0.05, 0, 0.04), A(0.05, 0, -0.04)
		P.RightKnee, P.LeftKnee = A(-0.08, 0, 0), A(-0.08, 0, 0)
	end
	if st.carry then
		P.RightShoulder, P.LeftShoulder = A(2.85, 0, 0.18), A(2.85, 0, -0.18)
		P.RightElbow, P.LeftElbow = A(0.2, 0, 0), A(0.2, 0, 0)
	elseif st.hold and not st.swing then
		P.RightShoulder = A(0.45 + sin(t * 2.2) * 0.03, 0, 0.12)
		P.RightElbow = A(0.55, 0, 0)
	end
	if st.swing then
		local k = st.swing
		local w = k < 0.3 and -k / 0.3 or -1 + 2 * math.min(1, (k - 0.3) / 0.35)
		P.Waist = A(0, -w * 0.7, 0)
		P.RightShoulder = A(1.45, 0, 0) * A(0, 0, -w * 0.2) * A(k < 0.3 and 0.5 or -0.1, 0, 0)
		P.RightElbow = A(k < 0.3 and 0.9 or 0.15, 0, 0)
		P.LeftShoulder = A(0.5 * w, 0, -0.5)
	end
	if st.stun then P.Neck = A(0, 0, sin(t * 18) * 0.3); P.Waist = A(0.15, sin(t * 14) * 0.2, 0); P.RightShoulder, P.LeftShoulder = A(0, 0, 1.4 + sin(t * 16) * 0.3), A(0, 0, -1.4 + sin(t * 16) * 0.3) end
	return P
end
C.JOINTS = {}
for _, r in RIG do C.JOINTS[r[6]] = r[1] end
local ID = CFrame.new()
-- move the real joints toward the pose
function C.apply(joints, P, k)
	for n, j in joints do
		local g = P[n] or ID
		j.Transform = k >= 1 and g or j.Transform:Lerp(g, k)
	end
end
function C.joints(m)
	local t = {}
	for n, p in C.JOINTS do local b = m:FindFirstChild(p); local j = b and b:FindFirstChild(n); if j then t[n] = j end end
	return t
end
-- same thing by hand, for pictures and statues (no physics needed)
function C.still(m, P, at)
	local root = m:FindFirstChild("HumanoidRootPart")
	local old, new = {}, {}
	for _, r in RIG do old[r[1]] = m:FindFirstChild(r[1]).CFrame end
	root.CFrame = at
	new.HumanoidRootPart = at
	for _, r in RIG do new[r[1]] = new[r[3]] * CF(r[4]) * (P[r[6]] or ID) * CF(r[5]):Inverse() end
	for _, fn in { "Look", "Held", "Jet" } do
		local f = m:FindFirstChild(fn)
		if f then for _, p in f:GetChildren() do local w = p:FindFirstChildOfClass("WeldConstraint"); local b = w.Part0.Name; p.CFrame = new[b] * (old[b]:Inverse() * p.CFrame) end end
	end
	for _, r in RIG do m:FindFirstChild(r[1]).CFrame = new[r[1]] end
end
function C.freeze(m) for _, p in m:GetDescendants() do if p:IsA("BasePart") then p.Anchored = true; p.CanCollide = false; p.CanQuery = false end end return m end
return C
