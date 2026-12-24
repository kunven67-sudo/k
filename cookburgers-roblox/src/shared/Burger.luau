--!nocheck
-- Builds every burger in the game out of parts. 1 unit = U studs.
local D = require(script.Parent.Data)
local K = require(script.Parent.Build)
local V, CF, A = Vector3.new, CFrame.new, CFrame.Angles
local M = Enum.Material
local G = {}
local pi, sin, cos = math.pi, math.sin, math.cos
local RAINBOW = { 0xff4a4a, 0xffa03a, 0xffe23b, 0x5aff6a, 0x3ad6ff, 0xb06aff }
local GOLD = { mat = M.Metal, refl = 0.25 }
local NEON = { mat = M.Neon, shadow = false }

local function make(o, U)
	local a = {}
	function a.p(kind, x, y, z, sx, sy, sz, c, opt, rot)
		local cf = CF(x * U, y * U, z * U)
		if rot then cf = cf * rot end
		return K.add(o, kind, V(sx * U, sy * U, sz * U), cf, c, opt)
	end
	function a.ring(n, r, y, f, off) for i = 0, n - 1 do local t = i / n * 2 * pi + (off or 0); f(cos(t) * r, y, sin(t) * r, t, i) end end
	-- moves one part every frame: fn(time) gives its offset
	function a.anim(i, fn) o.anims[#o.anims + 1] = { i = i, fn = fn, base = o.offs[i] } end
	return a
end

local DEC = {}
function DEC.rings(a, c) for i = 0, 2 do a.p("ring", 0.78, c.mid - 0.1 + i * 0.12, 0, 0.55, 0.1, 0.55, 0xe8a040, nil, A(0, 0, 0.3)) end end
function DEC.drip(a, c, l) a.ring(7, 0.69, c.top - 0.1, function(x, y, z, _, i) a.p("ball", x, y - (i % 3) * 0.04, z, 0.13, 0.3 + (i % 3) * 0.08, 0.13, l.sauce or 0xd81a1a) end) end
function DEC.drip2(a, c, l) a.ring(6, 0.73, c.mid - 0.05, function(x, y, z) a.p("ball", x, y, z, 0.14, 0.34, 0.14, l.sauce or 0xd81a1a) end, 0.5) end
function DEC.pickles(a, c) a.ring(6, 0.72, c.mid, function(x, y, z, t) a.p("ball", x, y, z, 0.2, 0.2, 0.5, 0x5a8a2a, nil, A(0, -t, 0.3)) end) end
function DEC.hotdog(a, c) a.p("ball", 0, c.peak + 0.08, 0, 1.25, 0.28, 0.28, 0xb0503a); for i = -3, 3 do a.p("ball", i * 0.14, c.peak + 0.22, (i % 2 == 0 and 0.05 or -0.05), 0.16, 0.06, 0.1, 0xffd21f) end end
function DEC.pepperoni(a, c) a.ring(6, 0.36, c.peak - 0.09, function(x, y, z, t) a.p("cyl", x, y, z, 0.24, 0.05, 0.24, 0xb81a1a, nil, A(sin(t) * 0.5, 0, -cos(t) * 0.5)) end) end
function DEC.meatball(a, c) a.ring(3, 0.28, c.peak + 0.04, function(x, y, z) a.p("ball", x, y, z, 0.32, 0.32, 0.32, 0x6a2a1a) end) end
function DEC.sprinkles(a, c, l, rnd)
	local cols = { 0xff4a4a, 0x3ad6ff, 0xffe23b, 0x5aff6a, 0xffffff }
	for i = 1, 14 do local t, r = rnd() * 6.28, 0.18 + math.sqrt(rnd()) * 0.36; a.p("box", cos(t) * r, c.peak - r * r * 0.55 + 0.02, sin(t) * r, 0.13, 0.04, 0.04, cols[i % 5 + 1], { shadow = false }, A(0, t * 3, 0)) end
end
function DEC.syrup(a, c) a.p("cyl", 0, c.peak + 0.01, 0, 1.05, 0.04, 1.05, 0x8a4a10, { refl = 0.1 }); a.p("box", 0, c.peak + 0.07, 0, 0.22, 0.1, 0.22, 0xfff2a0); a.p("ball", 0.5, c.peak - 0.15, 0.1, 0.14, 0.4, 0.14, 0x8a4a10) end
function DEC.tacoshell(a, c) for _, s in { -1, 1 } do for i = -2, 2 do a.p("cyl", i * 0.24, c.mid - math.abs(i) * 0.09, s * 0.42, 0.72, 0.07, 0.72, 0xf0c050, nil, A(pi / 2 + s * 0.25, 0, 0)) end end end
function DEC.lollipop(a, c) a.p("cyl", 0, c.peak + 0.25, 0, 0.05, 0.6, 0.05, 0xffffff); a.p("cyl", 0, c.peak + 0.6, 0, 0.42, 0.1, 0.42, 0xff3a8a, nil, A(pi / 2, 0, 0)); a.p("cyl", 0, c.peak + 0.6, 0, 0.22, 0.12, 0.22, 0xffffff, nil, A(pi / 2, 0, 0)) end
function DEC.nori(a, c) a.p("cyl", 0, c.mid, 0, 1.44, 0.26, 1.44, 0x1a3a2a) end
function DEC.shell(a, c) for i = -2, 2 do a.p("ball", 0.1 + i * 0.07, c.peak + 0.09, 0, 0.12, 0.3 - math.abs(i) * 0.04, 0.1, 0xffb0c0, nil, A(0, 0, -i * 0.3)) end end
function DEC.bubbles(a, c) for i = 0, 4 do local _, n = a.p("ball", 0, c.peak, 0, 0.12, 0.12, 0.12, 0xbff0ff, { tr = 0.35, shadow = false }); a.anim(n, function(t, U) local u = (t * 0.4 + i * 0.2) % 1; return CF(cos(i * 2) * 0.4 * U, (c.peak + u) * U, sin(i * 2) * 0.4 * U) end) end end
function DEC.peppers(a, c) for i = 0, 2 do a.p("cone", -0.3 + i * 0.3, c.peak + 0.08, 0, 0.17, 0.45, 0.17, 0xff2a1a, nil, A(0, 0, 1.2 + i * 0.3)) end end
function DEC.icecubes(a, c, l, rnd) a.ring(4, 0.3, c.peak + 0.04, function(x, y, z) a.p("box", x, y, z, 0.24, 0.24, 0.24, 0xd8f6ff, { mat = M.Ice, tr = 0.2 }, A(rnd(), rnd(), rnd())) end) end
function DEC.leaves(a, c) a.ring(5, 0.5, c.peak - 0.04, function(x, y, z, t) a.p("ball", x, y, z, 0.55, 0.07, 0.24, 0x3a9a2a, nil, A(0, -t, -0.4)) end) end
function DEC.cactus(a, c) a.p("ball", 0, c.peak + 0.22, 0, 0.19, 0.6, 0.19, 0x3a9a4a); for _, s in { -1, 1 } do a.p("ball", s * 0.15, c.peak + 0.24, 0, 0.12, 0.28, 0.12, 0x3a9a4a, nil, A(0, 0, -s * 0.8)) end; a.p("ball", 0, c.peak + 0.52, 0, 0.12, 0.09, 0.12, 0xff6ab0) end
function DEC.web(a, c) for i = 0, 5 do a.p("box", 0, c.topY + 0.19 - i * 0, 0, 1.46, 0.02, 0.02, 0xffffff, { shadow = false }, A(0, i * pi / 6, 0)) end; a.p("ring", 0, c.topY + 0.16, 0, 1.52, 0.03, 1.52, 0xffffff); a.p("ring", 0, c.topY + 0.33, 0, 1.12, 0.03, 1.12, 0xffffff) end
function DEC.ninjaband(a, c) a.p("cyl", 0, c.topY + 0.13, 0, 1.5, 0.13, 1.5, 0xd8261a); for _, s in { -1, 1 } do a.p("box", s * 0.1, c.topY + 0.02, -0.82, 0.08, 0.42, 0.05, 0xd8261a, nil, A(0.4, 0, s * 0.3)) end end
function DEC.stars4(a, c) for i = 0, 1 do for k = 0, 1 do a.p("box", -0.3 + i * 0.6, c.peak + 0.02, 0.12, 0.3, 0.03, 0.08, 0x9aa8b8, GOLD, A(0, k * pi / 2 + i, 0)) end end end
function DEC.piratehat(a, c) a.p("ball", 0, c.peak + 0.04, 0, 1.5, 0.16, 0.8, 0x1a1a1a); a.p("ball", 0, c.peak + 0.16, 0, 0.95, 0.55, 0.6, 0x1a1a1a); a.p("ball", 0, c.peak + 0.22, 0.3, 0.16, 0.16, 0.08, 0xffffff) end
function DEC.bolts(a, c) a.ring(6, 0.72, c.topY + 0.12, function(x, y, z, t) a.p("cyl", x, y, z, 0.14, 0.1, 0.14, 0x6a7888, GOLD, A(0, -t, pi / 2)) end) end
function DEC.antenna(a, c) a.p("cyl", 0, c.peak + 0.2, 0, 0.05, 0.4, 0.05, 0x6a7888); a.p("ball", 0, c.peak + 0.44, 0, 0.17, 0.17, 0.17, 0xff3a3a, NEON) end
function DEC.stitches(a, c) a.p("box", 0, c.peak - 0.02, 0, 0.6, 0.04, 0.03, 0x1a1a1a); for i = -2, 2 do a.p("box", i * 0.12, c.peak - 0.02, 0, 0.03, 0.05, 0.16, 0x1a1a1a) end end
function DEC.arm(a, c) a.p("ball", 0.85, c.mid, 0, 0.55, 0.16, 0.16, 0x7aa05a); a.p("ball", 1.12, c.mid + 0.03, 0, 0.2, 0.2, 0.2, 0x7aa05a) end
function DEC.ghosttail(a) a.p("cone", 0, -0.24, 0, 1, 0.6, 1, 0xf4f4ff, { tr = 0.35 }, A(pi, 0, 0)) end
function DEC.snowman(a, c) a.p("ball", 0, c.peak + 0.22, 0, 0.58, 0.58, 0.58, 0xffffff); a.p("cone", 0, c.peak + 0.22, 0.36, 0.1, 0.28, 0.1, 0xff8a1a, nil, A(pi / 2, 0, 0)); a.p("cyl", 0, c.peak + 0.5, 0, 0.56, 0.05, 0.56, 0x1a1a22); a.p("cyl", 0, c.peak + 0.66, 0, 0.36, 0.3, 0.36, 0x1a1a22) end
function DEC.smoke(a, c) for i = 0, 4 do local _, n = a.p("ball", 0, c.peak, 0, 0.3, 0.3, 0.3, 0x4a4a4a, { tr = 0.45, shadow = false }); a.anim(n, function(t, U) local u = (t * 0.5 + i / 5) % 1; return CF(sin(i + t) * 0.15 * U, (c.peak + 0.1 + u) * U, cos(i * 2) * 0.1 * U) end) end end
function DEC.crater(a, c) a.p("cyl", 0, c.peak - 0.01, 0, 0.5, 0.06, 0.5, 0xff5a1a, NEON); DEC.smoke(a, c) end
function DEC.dinospikes(a, c) for i = 0, 4 do local t = -0.9 + i * 0.45; a.p("cone", sin(t) * 0.55, c.topY + 0.2 + cos(t) * 0.26, -0.03, 0.22, 0.3, 0.22, 0xffd21f, nil, A(0, 0, -t * 0.7)) end end
function DEC.cherry(a, c) a.p("ball", 0, c.peak + 0.1, 0, 0.26, 0.26, 0.26, 0xd8001a, { refl = 0.1 }); a.p("cyl", 0.04, c.peak + 0.3, 0, 0.03, 0.22, 0.03, 0x3a7a2a, nil, A(0, 0, -0.3)) end
function DEC.glitchcubes(a, c, l, rnd) for i = 0, 6 do local s = 0.1 + rnd() * 0.09; local o = rnd() * 6; local _, n = a.p("box", 0, 0, 0, s, s, s, ({ 0xff3af0, 0x3affff, 0x7a3aff })[i % 3 + 1], NEON); a.anim(n, function(t, U) local k = math.floor(t * 4 + o) * 1.7 + i; return CF(cos(k) * 0.85 * U, (c.mid + sin(k * 1.3) * 0.4) * U, sin(k * 1.9) * 0.85 * U) end) end end
function DEC.orbitstars(a, c) for i = 0, 4 do local _, n = a.p("ball", 0, 0, 0, 0.13, 0.13, 0.13, 0xffe23b, NEON); a.anim(n, function(t, U) local k = t * 1.5 + i * 1.256; return CF(cos(k) * 0.98 * U, (c.mid + sin(k * 2) * 0.15) * U, sin(k) * 0.98 * U) end) end end
function DEC.bolts3(a, c) for i = -1, 1 do a.p("box", i * 0.35, c.peak + 0.28, 0, 0.09, 0.26, 0.06, 0xffe23b, NEON, A(0, 0, 0.5 + i * 0.3)); a.p("box", i * 0.35 + 0.03, c.peak + 0.1, 0, 0.07, 0.24, 0.05, 0xffe23b, NEON, A(0, 0, 0.5 - i * 0.1)) end end
function DEC.cloud(a, c) for i = 0, 3 do local _, n = a.p("ball", 0, 0, 0, 0.46, 0.34, 0.4, 0x8a8aa0, { shadow = false }); a.anim(n, function(t, U) return CF((-0.33 + i * 0.22 + sin(t) * 0.08) * U, (c.peak + 0.62 + sin(i * 2) * 0.05) * U, 0) end) end end
function DEC.firewings(a, c) for _, s in { -1, 1 } do for i = 0, 3 do a.p("cone", s * (0.72 + i * 0.15), c.mid + 0.18 + i * 0.09, 0, 0.26, 0.8 - i * 0.1, 0.16, ({ 0xff4a1a, 0xffa01a, 0xffe23b })[i % 3 + 1], NEON, A(0, 0, -s * (0.9 - i * 0.14))) end end end
function DEC.flames(a, c) for i = 0, 7 do local _, n = a.p("ball", 0, 0, 0, 0.18, 0.3, 0.18, ({ 0xff4a1a, 0xffa01a, 0xffe23b })[i % 3 + 1], { mat = M.Neon, shadow = false, tr = 0.15 }); a.anim(n, function(t, U) local u = (t * 1.1 + i / 8) % 1; local k = i * 0.785; return CF(cos(k) * 0.82 * (1 - u * 0.5) * U, (c.mid - 0.2 + u * 1.1) * U, sin(k) * 0.82 * (1 - u * 0.5) * U) end) end end
function DEC.tentacles(a) a.ring(6, 0.7, 0.08, function(x, _, z, t) for k = 0, 3 do a.p("ball", x * (1 + k * 0.17), 0.1 + (k == 3 and 0.12 or 0), z * (1 + k * 0.17), 0.26 - k * 0.045, 0.26 - k * 0.045, 0.26 - k * 0.045, 0x9a4ab0) end end) end
function DEC.sword(a, c) a.p("box", 0.27, c.peak + 0.42, 0, 0.09, 0.95, 0.03, 0xe8eef8, GOLD, A(0, 0, -0.25)); a.p("box", 0.15, c.peak - 0.02, 0, 0.3, 0.06, 0.08, 0xd8b04a, nil, A(0, 0, -0.25)) end
function DEC.katana(a, c) DEC.sword(a, c); a.p("box", -0.27, c.peak + 0.42, 0, 0.08, 0.95, 0.03, 0x2a2a30, GOLD, A(0, 0, 0.25)) end
function DEC.checker(a, c) for i = 0, 11 do local t = i / 12 * 2 * pi; a.p("box", cos(t) * 0.75, c.topY + 0.1, sin(t) * 0.75, 0.04, 0.16, 0.2, i % 2 == 0 and 0x1a1a1a or 0x2ab07a, nil, A(0, -t, 0)) end end
function DEC.topknot(a, c) a.p("ball", 0, c.peak + 0.12, 0, 0.26, 0.34, 0.26, 0x1a1a1a) end
function DEC.cape(a, c) for i = -3, 3 do a.p("box", i * 0.2, c.mid - 0.08, -0.82 - math.abs(i) % 2 * 0.05, 0.22, 0.95, 0.04, 0x6a0a1a, nil, A(0.12, 0, 0)) end end
function DEC.fangs(a, c) for _, s in { -1, 1 } do a.p("cone", s * 0.17, c.topY - 0.06, 0.7, 0.13, 0.2, 0.13, 0xffffff, nil, A(pi, 0, 0)) end end
local function wings(col) return function(a, c) for _, s in { -1, 1 } do for i = 0, 2 do local _, n = a.p("ball", 0, 0, 0, 0.85 - i * 0.12, 0.06, 0.26, col); a.anim(n, function(t, U) local f = sin(t * 5) * 0.25; return CF(s * 0.7 * U, c.mid * U, -0.1 * U) * A(0, s * (0.5 - i * 0.45), s * (0.45 + f)) * CF(s * 0.4 * U, 0, 0) end) end end end end
DEC.dragonwings = wings(0x1a6a3a)
DEC.batwings = wings(0x3a1a4a)
function DEC.tornado(a, c) for i = 0, 3 do local _, n = a.p("ring", 0, 0, 0, 0.5 + i * 0.26, 0.07, 0.5 + i * 0.26, 0xc8d0e0, { tr = 0.25 }); a.anim(n, function(t, U) return CF(sin(t * 4 + i) * 0.06 * U, (c.peak + 0.1 + i * 0.18) * U, cos(t * 4 + i) * 0.06 * U) * A(0.12 * sin(t * 6 + i), 0, 0) end) end end
function DEC.craters(a, c, l, rnd) for i = 1, 6 do local t, r = rnd() * 6.28, rnd() * 0.42; a.p("cyl", cos(t) * r, c.peak - r * r * 0.6 + 0.01, sin(t) * r, 0.18, 0.03, 0.18, 0x8a8a9a, nil, A(sin(t) * r, 0, -cos(t) * r)) end end
function DEC.sunrays(a, c) for i = 0, 11 do local _, n = a.p("cone", 0, 0, 0, 0.17, 0.35, 0.17, 0xffd21f, NEON); a.anim(n, function(t, U) return CF(0, c.mid * U, 0) * A(0, t * 0.6 + i * pi / 6, 0) * CF(0.98 * U, 0, 0) * A(0, 0, -pi / 2) end) end end
function DEC.crown(a, c) a.p("cyl", 0, c.peak + 0.08, 0, 0.68, 0.2, 0.68, 0xffc81f, GOLD); a.ring(8, 0.31, c.peak + 0.27, function(x, y, z, _, i) a.p("cone", x, y, z, 0.15, 0.22, 0.15, 0xffc81f, GOLD); a.p("ball", x * 1.08, c.peak + 0.08, z * 1.08, 0.1, 0.1, 0.1, i % 2 == 0 and 0xe0263f or 0x3a8aff, NEON) end) end
function DEC.diacrown(a, c) DEC.crown(a, c); for _, s in { 0, pi } do local _, n = a.p("cone", 0, 0, 0, 0.32, 0.22, 0.32, 0x8af0ff, { mat = M.Glass, refl = 0.3 }); a.anim(n, function(t, U) return CF(0, (c.peak + 0.52 + (s == 0 and 0.11 or -0.11)) * U, 0) * A(s, t * 2, 0) end) end end
function DEC.errorx(a, c) for _, s in { -1, 1 } do a.p("box", 0, c.peak + 0.03, 0, 0.62, 0.1, 0.12, 0xffffff, NEON, A(0, s * 0.78, 0)) end end
function DEC.blackhole(a, c) a.p("ring", 0, c.mid, 0, 2.3, 0.05, 2.3, 0xff9a3a, { mat = M.Neon, tr = 0.1, shadow = false }, A(0.25, 0, 0)); a.p("ring", 0, c.mid, 0, 2.75, 0.04, 2.75, 0xb03aff, { mat = M.Neon, tr = 0.3, shadow = false }, A(0.25, 0, 0)) end
function DEC.antennae(a, c) for _, s in { -1, 1 } do a.p("cyl", s * 0.18, c.peak + 0.18, 0, 0.05, 0.42, 0.05, 0x3aff6a, nil, A(0, 0, -s * 0.3)); a.p("ball", s * 0.25, c.peak + 0.42, 0, 0.17, 0.17, 0.17, 0x3aff6a, NEON) end end
function DEC.ufo(a, c) for k, q in { { "cyl", 0.8, 0.1, 0xb8c4d0, GOLD, 0 }, { "ball", 0.36, 0.34, 0x8af0ff, { mat = M.Glass, tr = 0.3 }, 0.1 } } do local _, n = a.p(q[1], 0, 0, 0, q[2], q[3], q[2], q[4], q[5]); a.anim(n, function(t, U) return CF(cos(t) * 0.95 * U, (c.peak + 0.55 + q[6] + sin(t * 3) * 0.06) * U, sin(t) * 0.95 * U) end) end end
function DEC.crystals(a, c) a.ring(7, 0.46, c.peak + 0.05, function(x, y, z, t) a.p("cone", x, y, z, 0.24, 0.5, 0.24, 0x8ae8ff, { mat = M.Glass, refl = 0.2, tr = 0.1 }, A(sin(t) * 0.5, 0, -cos(t) * 0.5)) end) end
function DEC.voidedge(a, c) a.p("ring", 0, c.topY + 0.05, 0, 1.6, 0.09, 1.6, 0xb06aff, NEON) end
function DEC.clock(a, c) a.p("cyl", 0, c.peak + 0.03, 0, 0.66, 0.06, 0.66, 0xfff6e0); for i, w in { 0.24, 0.17 } do local _, n = a.p("box", 0, 0, 0, 0.04, 0.03, w, 0x1a1a1a); a.anim(n, function(t, U) return CF(0, (c.peak + 0.075) * U, 0) * A(0, -t * (i == 1 and 3 or 0.5), 0) * CF(0, 0, w / 2 * U) end) end end
function DEC.cloudpuffs(a) a.ring(6, 0.8, 0.08, function(x, y, z) a.p("ball", x, y, z, 0.36, 0.3, 0.36, 0xffffff) end) end
function DEC.minis(a, c) a.ring(3, 0.24, c.peak + 0.02, function(x, y, z) a.p("ball", x, y + 0.2, z, 0.44, 0.22, 0.44, 0xe8a04a); a.p("cyl", x, y + 0.12, z, 0.46, 0.05, 0.46, 0x5ac83a); a.p("cyl", x, y + 0.06, z, 0.44, 0.08, 0.44, 0x5a2e1a); a.p("cyl", x, y, z, 0.42, 0.07, 0.42, 0xe8a04a) end) end
function DEC.gojohair(a, c) for _, q in { { 0, 1, 0 }, { 0.2, 6, 0.4 }, { 0.38, 9, 0.8 }, { 0.55, 11, 1.15 } } do a.ring(q[2], q[1], c.peak + 0.12 - q[1] * q[1] * 0.75, function(x, y, z, t, i) a.p("cone", x, y, z, 0.24, 0.55, 0.24, i % 2 == 0 and 0xf4f6ff or 0xdfe5f5, nil, A(0, -t, 0) * A(0, 0, -q[3])) end, q[1] * 3) end end
function DEC.blindfold(a, c) a.p("cyl", 0, c.topY + 0.1, 0, 1.53, 0.16, 1.53, 0x14141c) end
function DEC.cursemarks(a, c) for _, s in { -1, 1 } do for i = 0, 1 do a.p("box", s * (0.22 + i * 0.16), c.topY + 0.17, 0.66 - i * 0.07, 0.06, 0.2, 0.05, 0x1a1a1a, nil, A(-0.5, 0, s * 0.3)) end end end
function DEC.pinkhair(a, c) a.ring(9, 0.3, c.peak + 0.08, function(x, y, z, t) a.p("cone", x, y, z, 0.24, 0.42, 0.24, 0xff8ab8, nil, A(0, -t, 0) * A(0, 0, -0.55)) end); a.p("cone", 0, c.peak + 0.2, 0, 0.26, 0.44, 0.26, 0xff8ab8) end
function DEC.sparkles(a, c) for i = 0, 6 do local _, n = a.p("ball", 0, 0, 0, 0.1, 0.1, 0.1, RAINBOW[i % 6 + 1], NEON); a.anim(n, function(t, U) local k = i * 0.9 + t * 0.4; local u = (t * 0.35 + i / 7) % 1; return CF(cos(k) * 0.95 * U, (u * (c.peak + 0.4)) * U, sin(k) * 0.95 * U) end) end end
function DEC.planets(a, c) for i, q in { { 0.24, 0xffb06a }, { 0.18, 0x6ab0ff }, { 0.15, 0xd86aff } } do local _, n = a.p("ball", 0, 0, 0, q[1], q[1], q[1], q[2]); a.anim(n, function(t, U) local k = t * (1.4 - i * 0.25) + i * 2; return CF(cos(k) * (0.9 + i * 0.12) * U, (c.mid + 0.1 * i) * U, sin(k) * (0.9 + i * 0.12) * U) end) end end
function DEC.gingerman(a, c) a.p("ball", 0, c.peak + 0.5, 0, 0.3, 0.3, 0.12, 0xb0682e); a.p("ball", 0, c.peak + 0.2, 0, 0.32, 0.42, 0.13, 0xb0682e); for _, s in { -1, 1 } do a.p("ball", s * 0.2, c.peak + 0.28, 0, 0.26, 0.11, 0.1, 0xb0682e, nil, A(0, 0, s * 0.3)); a.p("ball", s * 0.06, c.peak + 0.53, 0.06, 0.05, 0.05, 0.04, 0xffffff) end; for i = 0, 1 do a.p("ball", 0, c.peak + 0.15 + i * 0.12, 0.07, 0.06, 0.06, 0.04, 0xff2a3a) end end
function DEC.icing(a, c) a.ring(12, 0.73, c.topY + 0.08, function(x, y, z, _, i) a.p("ball", x, y + (i % 2) * 0.07, z, 0.14, 0.12, 0.14, 0xffffff) end) end
function DEC.canes(a, c) for _, s in { -1, 1 } do for i = 0, 5 do a.p("cyl", s * 0.22, c.peak - 0.04 + i * 0.09, 0, 0.1, 0.095, 0.1, i % 2 == 0 and 0xffffff or 0xff2a3a) end; for i = 0, 3 do local t = i * 0.9; a.p("ball", s * (0.31 - cos(t) * 0.09), c.peak + 0.5 + sin(t) * 0.09, 0, 0.12, 0.12, 0.12, i % 2 == 0 and 0xff2a3a or 0xffffff) end end end
function DEC.scarf(a, c) a.p("cyl", 0, c.peak + 0.02, 0, 0.55, 0.12, 0.55, 0xe0263f); a.p("box", 0.2, c.peak - 0.1, 0.26, 0.13, 0.32, 0.06, 0xe0263f) end
function DEC.xmastree(a, c) a.p("cyl", 0, c.peak + 0.05, 0, 0.14, 0.2, 0.14, 0x6a3a1a); for i = 0, 2 do a.p("cone", 0, c.peak + 0.25 + i * 0.22, 0, 0.75 - i * 0.18, 0.36, 0.75 - i * 0.18, 0x1f8a3c); a.ring(5, 0.27 - i * 0.07, c.peak + 0.16 + i * 0.22, function(x, y, z, _, k) a.p("ball", x, y, z, 0.08, 0.08, 0.08, RAINBOW[(k + i) % 6 + 1], NEON) end, i) end; a.p("ball", 0, c.peak + 0.9, 0, 0.15, 0.15, 0.15, 0xffe23b, NEON) end
function DEC.santahat(a, c) a.p("cyl", 0, c.peak + 0.02, 0, 0.88, 0.16, 0.88, 0xffffff); a.p("cone", 0, c.peak + 0.42, 0, 0.74, 0.7, 0.74, 0xd8101a, nil, A(0, 0, -0.15)); a.p("ball", 0.12, c.peak + 0.78, 0, 0.22, 0.22, 0.22, 0xffffff) end
function DEC.beard(a, c) for i = -3, 3 do a.p("ball", i * 0.13, c.topY - 0.12 - (3 - math.abs(i)) * 0.05, 0.72 - math.abs(i) * 0.03, 0.26, 0.42, 0.18, 0xffffff) end end

local THICK = { P = 0.2, V = 0.2, H = 0.24, F = 0.2, C = 0.06, L = 0.1, T = 0.09, O = 0.09, K = 0.08, B = 0.1, E = 0.1, S = 0.06, M = 0.12, N = 0.16, Z = 0.08, W = 0.34 }
local function layer(a, ch, y, l, rnd)
	if ch == "P" then
		a.p("cyl", 0, y + 0.1, 0, 1.44, 0.2, 1.44, 0x5a2e1a, { mat = M.Slate }); a.p("cyl", 0, y + 0.1, 0, 1.5, 0.11, 1.5, 0x4c2514)
	elseif ch == "V" then a.p("cyl", 0, y + 0.1, 0, 1.46, 0.2, 1.46, 0x6a9a3a, { mat = M.Slate })
	elseif ch == "H" then a.p("ball", 0, y + 0.12, 0, 1.72, 0.34, 1.46, 0xd8902a); for i = 0, 6 do local t = i * 0.9; a.p("ball", cos(t) * 0.72, y + 0.12, sin(t) * 0.6, 0.24, 0.2, 0.24, 0xc87a1e) end
	elseif ch == "F" then a.p("ball", 0, y + 0.1, 0, 1.8, 0.28, 1.34, 0xe8b070)
	elseif ch == "C" then local c = l.cheese or 0xffc21f; a.p("box", 0, y + 0.03, 0, 1.24, 0.06, 1.24, c, nil, A(0, 0.5 + rnd(), 0)); for i = 0, 3 do local t = i * pi / 2 + 0.3; a.p("ball", cos(t) * 0.72, y - 0.05, sin(t) * 0.72, 0.2, 0.26, 0.2, c) end
	elseif ch == "L" then a.p("cyl", 0, y + 0.05, 0, 1.5, 0.05, 1.5, 0x5ac83a); a.ring(11, 0.75, y + 0.05, function(x, yy, z, t, i) a.p("ball", x, yy + (i % 2 == 0 and 0.03 or -0.03), z, 0.32, 0.1, 0.42, i % 2 == 0 and 0x66d644 or 0x4eb832, nil, A(0, -t, i % 2 == 0 and 0.35 or -0.35)) end)
	elseif ch == "T" then a.ring(3, 0.34, y + 0.045, function(x, yy, z) a.p("cyl", x, yy, z, 0.86, 0.08, 0.86, 0xe8302a); a.p("cyl", x, yy, z, 0.62, 0.1, 0.62, 0xff6a5a) end)
	elseif ch == "O" then a.ring(4, 0.38, y + 0.045, function(x, yy, z) a.p("ring", x, yy, z, 0.72, 0.1, 0.72, 0xf0e6f8) end)
	elseif ch == "K" then a.ring(6, 0.5, y + 0.04, function(x, yy, z) a.p("cyl", x, yy, z, 0.42, 0.08, 0.42, 0x6a9a2a); a.p("cyl", x, yy, z, 0.28, 0.095, 0.28, 0xa8c85a) end)
	elseif ch == "B" then for i = -1, 1 do for k = -3, 3 do a.p("box", k * 0.25, y + 0.05 + (k % 2) * 0.04, i * 0.36, 0.28, 0.06, 0.24, k % 2 == 0 and 0xc84a3a or 0xe8948a, nil, A(0, 0, k % 2 == 0 and 0.25 or -0.25)) end end
	elseif ch == "E" then a.p("ball", 0, y + 0.05, 0, 1.55, 0.12, 1.4, 0xffffff); a.p("ball", 0, y + 0.1, 0, 0.5, 0.24, 0.5, 0xffb81f)
	elseif ch == "S" then local c = l.sauce or 0xd81a1a; a.p("cyl", 0, y + 0.03, 0, 1.46, 0.06, 1.46, c); a.ring(4, 0.72, y - 0.03, function(x, yy, z) a.p("ball", x, yy, z, 0.17, 0.26, 0.17, c) end, 0.7)
	elseif ch == "M" then a.ring(7, 0.52, y + 0.06, function(x, yy, z) a.p("ball", x, yy, z, 0.4, 0.2, 0.4, 0xc8a080) end)
	elseif ch == "N" then for i = 0, 4 do a.p("ring", (rnd() - 0.5) * 0.12, y + 0.06 + i * 0.015, (rnd() - 0.5) * 0.12, 1.5 - i * 0.18, 0.08, 1.5 - i * 0.18, i % 2 == 0 and 0xf0d070 or 0xe6c25a, nil, A(rnd() * 0.2, 0, rnd() * 0.2)) end
	elseif ch == "Z" then a.p("cyl", 0, y + 0.03, 0, 1.52, 0.07, 1.52, 0xffd060); a.ring(6, 0.56, y + 0.06, function(x, yy, z) a.p("cyl", x, yy, z, 0.28, 0.05, 0.28, 0xc8261a) end)
	elseif ch == "W" then a.p("ball", 0, y + 0.16, 0, 1.44, 0.48, 1.44, 0xffc0e0) end
end
local function bunCol(b)
	if b == "gold" then return 0xffc81f, { mat = M.Metal, refl = 0.3 } end
	if b == "diamond" then return 0x9af2ff, { mat = M.Glass, refl = 0.35, tr = 0.08 } end
	if b == "galaxy" then return 0x2a1a5a, { refl = 0.08 } end
	if b == "rainbow" then return 0xff6a6a end
	if b == "candy" then return 0xffffff end
	return b or 0xe8a04a
end

-- opt: mut, level, stage, layers, mini (fewer parts), U
function G.build(id, opt)
	opt = opt or {}
	local b = D.BID[id] or D.BID.classic
	local l = b.look
	local U = (opt.U or 2) * (l.scale or 1)
	local o = K.obj(id)
	o.U = U
	local a = make(o, U)
	local seed = 7
	for i = 1, #id do seed = (seed * 31 + string.byte(id, i)) % 100003 end
	local R = Random.new(seed)
	local function rnd() return R:NextNumber() end
	local c = {}
	if l.eternal then
		local stage, n = opt.stage or 0, opt.layers or 1
		local cols = ({ { 0xffd86a, 0xff9a3a }, { 0x8af0ff, 0x6a8aff }, { 0xff6af0, 0xfff2a0 } })[stage + 1]
		a.p("cyl", 0, 0.09, 0, 1.5, 0.18, 1.5, cols[1], { mat = M.Metal, refl = 0.2 })
		local y = 0.18
		for i = 1, n do a.p("cyl", 0, y + 0.07, 0, 1.44, 0.14, 1.44, 0x5a2e1a, { mat = M.Slate }); a.p("cyl", 0, y + 0.17, 0, 1.56, 0.06, 1.56, cols[i % 2 + 1], NEON); y += 0.21 end
		a.p("ball", 0, y + 0.05, 0, 1.52, 0.9, 1.52, cols[1], { mat = M.Metal, refl = 0.25 })
		c.topY, c.mid, c.top, c.peak, c.h = y, y / 2, y, y + 0.48, y + 0.5
		DEC.diacrown(a, c); DEC.orbitstars(a, c); DEC.sparkles(a, c)
	else
		local bc, bo = bunCol(l.bun)
		local bb, bbo = bc, bo
		if l.botbun then bb, bbo = l.botbun, nil end
		if l.metal then bo = { mat = M.Metal, refl = 0.15 }; bbo = bo end
		if l.ghost then bo = { tr = 0.3 }; bbo = bo end
		local y = 0
		local sh = l.shape
		local kind = l.blocky and "box" or "cyl"
		if sh == "donut" then a.p("ring", 0, 0.13, 0, 1.6, 0.55, 1.6, 0xd8a05a); y = 0.24
		elseif sh == "pancake" or sh == "cookie" then a.p("cyl", 0, 0.07, 0, 1.56, 0.14, 1.56, bc); y = 0.14
		elseif sh == "rice" then a.p("cyl", 0, 0.14, 0, 1.4, 0.28, 1.4, bc, { mat = M.Pebble }); y = 0.28
		elseif sh == "cone" then a.p("cone", 0, -0.3, 0, 1.5, 1.1, 1.5, 0xd8a050, nil, A(pi, 0, 0)); a.p("cyl", 0, 0.24, 0, 1.56, 0.12, 1.56, 0xe0ac60); y = 0.28
		else a.p(kind, 0, 0.12, 0, kind == "box" and 1.34 or 1.5, 0.16, kind == "box" and 1.34 or 1.5, bb, bbo); if kind == "cyl" then a.p("ball", 0, 0.09, 0, 1.42, 0.2, 1.42, bb, bbo) end; y = 0.2 end
		local base = y
		local lay = l.lay or "PCL"
		for i = 1, #lay do
			local ch = string.sub(lay, i, i)
			if kind == "box" then a.p("box", 0, y + 0.08, 0, 1.4, 0.15, 1.4, ({ P = 0x5a2e1a, C = 0xffc21f, L = 0x5ac83a, T = 0xe8302a })[ch] or 0xffffff); y += 0.15
			else layer(a, ch, y, l, rnd); y += THICK[ch] or 0.1 end
		end
		c.topY, c.mid, c.top = y, (base + y) / 2, y + 0.06
		-- top bun
		if sh == "donut" then a.p("ring", 0, y + 0.13, 0, 1.6, 0.55, 1.6, bc, { refl = 0.05 }); c.peak = y + 0.32
		elseif sh == "pancake" then a.p("cyl", 0, y + 0.08, 0, 1.56, 0.14, 1.56, 0xe8b060); a.p("cyl", 0, y + 0.2, 0, 1.48, 0.12, 1.48, 0xf0c070); c.peak = y + 0.27
		elseif sh == "cookie" then a.p("cyl", 0, y + 0.08, 0, 1.56, 0.16, 1.56, bc); for i = 1, 8 do local t, r = rnd() * 6.28, rnd() * 0.6; a.p("ball", cos(t) * r, y + 0.16, sin(t) * r, 0.16, 0.12, 0.16, 0x3a1f10) end; c.peak = y + 0.17
		elseif sh == "rice" then a.p("cyl", 0, y + 0.14, 0, 1.4, 0.28, 1.4, bc, { mat = M.Pebble }); c.peak = y + 0.3
		elseif sh == "cone" then a.p("ball", 0, y + 0.1, 0, 1.2, 0.8, 1.2, 0xfff2d8); c.peak = y + 0.5
		elseif kind == "box" then a.p("box", 0, y + 0.13, 0, 1.4, 0.26, 1.4, bc); a.p("box", 0, y + 0.32, 0, 1.05, 0.14, 1.05, bc); c.peak = y + 0.4
		else
			a.p("cyl", 0, y + 0.08, 0, 1.52, 0.12, 1.52, bc, bo)
			a.p("ball", 0, y + 0.12, 0, 1.52, 0.82, 1.52, bc, bo)
			c.peak = y + 0.53
			if l.bun == "rainbow" then for i = 0, 5 do local h = 0.05 + i * 0.075; a.p("cyl", 0, y + 0.1 + h, 0, 1.55 * math.sqrt(math.max(0.05, 1 - (h / 0.42) ^ 2)) + 0.01, 0.075, 0, RAINBOW[i + 1]) end end
			if l.bun == "candy" then for i = 0, 7 do a.p("ball", 0, y + 0.13, 0, 0.12, 0.84, 1.54, 0xff2a3a, nil, A(0, i * pi / 8 * 1, 0)) end end
			if l.bun == "galaxy" then for i = 1, 14 do local t, r = rnd() * 6.28, 0.1 + rnd() * 0.55; a.p("ball", cos(t) * r, y + 0.13 + 0.41 * math.sqrt(1 - (r / 0.76) ^ 2), sin(t) * r, 0.06, 0.06, 0.06, i % 3 == 0 and 0xff8af0 or 0xffffff, NEON) end end
			if l.seeds ~= 0 and type(l.bun) ~= "string" and not opt.mini then
				for i = 0, 15 do local t, r = i * 2.4, 0.1 + math.sqrt(i / 16) * 0.5; a.p("ball", cos(t) * r, y + 0.13 + 0.41 * math.sqrt(1 - (r / 0.76) ^ 2), sin(t) * r, 0.1, 0.05, 0.065, 0xfff2d0, { shadow = false }, A(0, -t, -r * 0.8)) end
			end
		end
		c.h = c.peak
		if not opt.plain then for _, d in l.d or {} do if DEC[d] then DEC[d](a, c, l, rnd) end end end
	end
	-- colors that glow around Aura burgers
	if l.aura and not opt.mini then
		local cols = l.aura == "rainbow" and { RAINBOW[1], RAINBOW[3], RAINBOW[5] } or l.aura
		for i, q in cols do local _, n = a.p("ring", 0, 0, 0, 2 + i * 0.2, 0.05, 2 + i * 0.2, q, { mat = M.Neon, tr = 0.25, shadow = false }); a.anim(n, function(t, UU) return CF(0, (c.mid + sin(t * 1.5 + i * 2) * 0.35) * UU, 0) * A(sin(t + i) * 0.35, t * 2, 0) end) end
	end
	-- mutations change how the whole burger looks
	local m = opt.mut
	if m == "gold" or m == "diamond" then
		local mc = K.col(m == "gold" and 0xffc81f or 0x8af0ff)
		for _, p in o.parts do p.Color = p.Color:Lerp(mc, 0.78); p.Material = m == "gold" and M.Metal or M.Glass; p.Reflectance = 0.28 end
	elseif m == "frozen" or m == "frosted" then
		for _, p in o.parts do p.Color = p.Color:Lerp(K.col(m == "frozen" and 0x9ae8ff or 0xffffff), 0.45) end
		if m == "frosted" then a.p("ball", 0, c.peak - 0.12, 0, 1.2, 0.36, 1.2, 0xffffff, { mat = M.Snow }) end
		a.ring(8, 0.76, c.topY - 0.02, function(x, y, z, _, i) a.p("cone", x, y, z, 0.13, 0.26 + (i % 3) * 0.1, 0.13, 0xd8f8ff, { mat = M.Ice, tr = 0.15 }, A(pi, 0, 0)) end)
	elseif m == "wet" then
		for _, p in o.parts do p.Reflectance = math.max(p.Reflectance, 0.12); p.Color = p.Color:Lerp(K.col(0x6ac8ff), 0.15) end
		for i = 0, 6 do local _, n = a.p("ball", 0, 0, 0, 0.11, 0.18, 0.11, 0x6ac8ff, { tr = 0.2, shadow = false }); a.anim(n, function(t, UU) local u = (t * 0.6 + i / 7) % 1; return CF(cos(i * 0.9) * 0.8 * UU, (c.topY + 0.15 - u * (c.topY + 0.1)) * UU, sin(i * 0.9) * 0.8 * UU) end) end
	elseif m == "fire" then DEC.flames(a, c)
	elseif m == "electric" then for i = 0, 5 do local _, n = a.p("box", 0, 0, 0, 0.06, 0.5, 0.06, 0xffe23b, NEON); a.anim(n, function(t, UU) local k = math.floor(t * 9 + i * 1.7) * 2.4 + i; return CF(cos(k) * 0.88 * UU, (c.mid + sin(k * 3) * 0.3) * UU, sin(k) * 0.88 * UU) * A(k, 0, k * 2) end) end
	elseif m == "galaxy" then for _, p in o.parts do p.Color = p.Color:Lerp(K.col(0x4a2a9a), 0.6) end; DEC.orbitstars(a, c)
	elseif m == "glitch" then DEC.glitchcubes(a, c, l, rnd); o.glitch = true
	elseif m == "rainbow" then for i, p in o.parts do p.Color = p.Color:Lerp(K.col(RAINBOW[(i - 1) % 6 + 1]), 0.6) end; o.rainbow = true end
	if l.glitch then o.glitch = true end
	o.h = (c.h or 1) * U
	o.r = 0.8 * U
	return o
end
-- run the little moving bits, then put the burger at cf
function G.animate(o, t, cf, sx, sy)
	for _, x in o.anims do o.offs[x.i] = x.fn(t, o.U) * (x.base - x.base.Position) end
	if o.glitch and math.floor(t * 8) % 11 == 0 then cf = cf * CF((math.random() - 0.5) * 0.35, 0, (math.random() - 0.5) * 0.35) end
	if o.rainbow and math.floor(t * 10) ~= o.rk then
		o.rk = math.floor(t * 10)
		for i = 1, o.n, 3 do o.parts[i].Color = Color3.fromHSV((t * 0.15 + i * 0.03) % 1, 0.6, 1) end
	end
	K.place(o, cf, sx, sy)
end

-- small ingredient shape that floats over a runner, sits in the bag and on recipe cards
function G.ingredient(i, U)
	local d = D.ING[i]
	local o = K.obj(i)
	U = U or 2
	o.U = U
	local a = make(o, U)
	local c, s = d.c, d.s
	if s == "disc" then a.p("cyl", 0, 0, 0, 0.6, 0.16, 0.6, c, nil, A(1.1, 0, 0)); a.p("cyl", 0, 0, 0, 0.42, 0.18, 0.42, K.col(c):Lerp(Color3.new(1, 1, 1), 0.25), nil, A(1.1, 0, 0))
	elseif s == "square" then a.p("box", 0, 0, 0, 0.55, 0.09, 0.55, c, i == "gold" and GOLD or nil, A(1, 0.6, 0))
	elseif s == "ruffle" then a.ring(7, 0.2, 0, function(x, y, z, t) a.p("ball", x, z, 0, 0.34, 0.34, 0.12, x > 0 and 0x66d644 or 0x4eb832, nil, A(0.3, 0, t)) end); a.p("ball", 0, 0, 0.05, 0.3, 0.34, 0.14, 0x9aea6a)
	elseif s == "ring" then a.p("ring", 0, 0, 0, 0.62, 0.26, 0.62, c, nil, A(1.1, 0, 0))
	elseif s == "egg" then a.p("ball", 0, 0, 0, 0.44, 0.54, 0.44, c, { mesh = 1 })
	elseif s == "mush" then a.p("ball", 0, 0.1, 0, 0.56, 0.36, 0.56, c); a.p("cyl", 0, -0.12, 0, 0.2, 0.3, 0.2, 0xf4e6d4)
	elseif s == "nug" then a.p("ball", 0, 0, 0, 0.62, 0.28, 0.28, c, nil, A(0, 0, 0.7)); if i == "pepper" then a.p("ball", 0.22, 0.24, 0, 0.12, 0.16, 0.12, 0x3a9a2a) end; if i == "fish" then a.p("cone", -0.26, -0.24, 0, 0.3, 0.26, 0.1, c, nil, A(0, 0, -0.9)) end
	elseif s == "strip" then for k = -1, 1 do a.p("box", k * 0.2, k * 0.09 + (k == 0 and 0.04 or 0), 0, 0.24, 0.1, 0.2, k == 0 and K.col(c):Lerp(Color3.new(1, 1, 1), 0.3) or c, nil, A(0, 0, 0.4)) end
	elseif s == "drop" then a.p("ball", 0, -0.06, 0, 0.4, 0.42, 0.4, c, { refl = 0.1, mesh = 1 }); a.p("cone", 0, 0.18, 0, 0.3, 0.32, 0.3, c, { refl = 0.1 })
	elseif s == "star" then for k = 0, 4 do a.p("cone", -sin(k * 1.2566) * 0.18, cos(k * 1.2566) * 0.18, 0, 0.24, 0.3, 0.12, c, NEON, A(0, 0, k * 1.2566)) end; a.p("ball", 0, 0, 0, 0.26, 0.26, 0.14, c, NEON)
	elseif s == "cube" then a.p("box", 0, 0, 0, 0.38, 0.38, 0.38, c, i == "ice" and { mat = M.Ice, tr = 0.1 } or i == "glitch" and NEON or nil, A(0.5, 0.5, 0))
	elseif s == "crystal" then local op = i == "core" and NEON or { mat = M.Glass, refl = 0.15 }; a.p("cone", 0, 0.16, 0, 0.42, 0.34, 0.42, c, op); a.p("cone", 0, -0.16, 0, 0.42, 0.34, 0.42, c, op, A(pi, 0, 0))
	elseif s == "tri" then a.p("wedge", -0.12, 0, 0, 0.1, 0.5, 0.26, c, nil, A(0, pi / 2, 0)); a.p("wedge", 0.12, 0, 0, 0.1, 0.5, 0.26, c, nil, A(0, -pi / 2, 0)); if i == "pizza" then a.p("cyl", 0, -0.08, 0.06, 0.15, 0.05, 0.15, 0xc8261a, nil, A(pi / 2, 0, 0)) end
	elseif s == "ginger" then DEC.gingerman(a, { peak = -0.35 })
	elseif s == "cane" then DEC.canes(a, { peak = -0.3 })
	elseif s == "orn" then a.p("ball", 0, 0, 0, 0.5, 0.5, 0.5, c, { refl = 0.25 }); a.p("cyl", 0, 0.27, 0, 0.14, 0.1, 0.14, 0xffd21f) end
	return o
end
return G
