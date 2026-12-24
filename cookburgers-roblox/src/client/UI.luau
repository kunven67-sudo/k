--!nocheck
-- The look of every screen: chunky dark purple outlines, orange headers, real 3D pictures instead of flat icons
local RS = game:GetService("ReplicatedStorage")
local TS = game:GetService("TweenService")
local Sh = RS:WaitForChild("Shared")
local K, G, D, Char = require(Sh.Build), require(Sh.Burger), require(Sh.Data), require(Sh.Char)
local Snd = require(script.Parent.Sound)
local UI = {}
local INK, CREAM = Color3.fromRGB(26, 11, 43), Color3.fromRGB(255, 246, 224)
UI.INK, UI.CREAM = INK, CREAM
UI.PURPLE = Color3.fromRGB(58, 31, 94)
UI.BIG, UI.FONT = Enum.Font.LuckiestGuy, Enum.Font.FredokaOne
local col = K.col
function UI.new(cls, parent, props)
	local o = Instance.new(cls)
	if o:IsA("GuiObject") then o.BorderSizePixel = 0; o.BackgroundTransparency = 1 end
	for k, v in props or {} do if k == "bg" then o.BackgroundColor3 = col(v); o.BackgroundTransparency = 0 else o[k] = v end end
	o.Parent = parent
	return o
end
local N = UI.new
function UI.round(o, r) N("UICorner", o, { CornerRadius = r == 1 and UDim.new(0.5, 0) or UDim.new(0, r or 12) }) return o end
function UI.line(o, t, c) N("UIStroke", o, { Thickness = t or 3, Color = c and col(c) or INK, ApplyStrokeMode = Enum.ApplyStrokeMode.Border }) return o end
function UI.pad(o, p) N("UIPadding", o, { PaddingLeft = UDim.new(0, p), PaddingRight = UDim.new(0, p), PaddingTop = UDim.new(0, p), PaddingBottom = UDim.new(0, p) }) return o end
function UI.text(parent, txt, size, props)
	local t = N("TextLabel", parent, { Text = txt, TextSize = size or 20, Font = UI.FONT, TextColor3 = INK, Size = UDim2.new(1, 0, 0, (size or 20) + 6), TextWrapped = true, RichText = true })
	for k, v in props or {} do if k == "col" then t.TextColor3 = col(v) elseif k == "out" then N("UIStroke", t, { Thickness = v == true and 2.5 or v, Color = INK }) else t[k] = v end end
	return t
end
local function squish(b)
	local s = N("UIScale", b, {})
	b.MouseButton1Down:Connect(function() TS:Create(s, TweenInfo.new(0.07), { Scale = 0.92 }):Play() end)
	local function up() TS:Create(s, TweenInfo.new(0.25, Enum.EasingStyle.Back), { Scale = 1 }):Play() end
	b.MouseButton1Up:Connect(up); b.MouseLeave:Connect(up)
	b.MouseEnter:Connect(function() TS:Create(s, TweenInfo.new(0.1), { Scale = 1.04 }):Play() end)
	return s
end
UI.squish = squish
local TONE = { go = { 0x5ad84a, 0x2f9a2a }, gold = { 0xffc23a, 0xe08a14 }, red = { 0xff5a6a, 0xc8223a }, blue = { 0x4ab0ff, 0x1f6ad0 }, purple = { 0xb07aff, 0x6a34d8 }, off = { 0xb8b0c4, 0x847c94 }, pink = { 0xff7ac8, 0xd83a8a }, teal = { 0x4ae0c8, 0x189a88 }, white = { 0xffffff, 0xe8dcf4 }, dark = { 0x5a3a8a, 0x2f1a52 } }
UI.TONE = TONE
function UI.grad(o, tone) local t = TONE[tone] or TONE.go; o.BackgroundColor3 = Color3.new(1, 1, 1); o.BackgroundTransparency = 0; local g = o:FindFirstChildOfClass("UIGradient") or N("UIGradient", o, { Rotation = 90 }); g.Color = ColorSequence.new(col(t[1]), col(t[2])); return o end
function UI.button(parent, txt, tone, fn, props)
	local b = N("TextButton", parent, { Text = "", AutoButtonColor = false, Size = UDim2.new(0, 130, 0, 42) })
	UI.grad(b, tone); UI.round(b, 13); UI.line(b, 3)
	local size = 20
	for k, v in props or {} do if k == "ts" then size = v else b[k] = v end end
	local t = UI.text(b, txt, size, { Name = "T", Size = UDim2.new(1, -10, 1, -4), Position = UDim2.fromOffset(5, 2), Font = UI.BIG, col = 0xffffff, out = 2, TextScaled = true })
	N("UITextSizeConstraint", t, { MaxTextSize = size, MinTextSize = 8 })
	squish(b)
	if fn then b.Activated:Connect(function() Snd.play(tone == "off" and "no" or "click"); fn(b) end) end
	return b
end
function UI.box(parent, h, props) local f = N("Frame", parent, { Size = UDim2.new(1, 0, 0, h), bg = 0xffffff }); UI.round(f, 13); UI.line(f, 2.5); for k, v in props or {} do if k == "bg" then f.BackgroundColor3 = col(v) else f[k] = v end end; return f end
function UI.list(parent, gap, props) return N("UIListLayout", parent, (function() local p = { Padding = UDim.new(0, gap or 8), SortOrder = Enum.SortOrder.LayoutOrder, HorizontalAlignment = Enum.HorizontalAlignment.Center }; for k, v in props or {} do p[k] = v end; return p end)()) end
function UI.grid(parent, w, h, gap) return N("UIGridLayout", parent, { CellSize = UDim2.fromOffset(w, h), CellPadding = UDim2.fromOffset(gap or 8, gap or 8), SortOrder = Enum.SortOrder.LayoutOrder, HorizontalAlignment = Enum.HorizontalAlignment.Center }) end
-- a strip that grows with what is inside
function UI.auto(parent, cls) return N(cls or "Frame", parent, { Size = UDim2.new(1, 0, 0, 0), AutomaticSize = Enum.AutomaticSize.Y }) end

-- ===== 3D pictures =====
function UI.view(parent, o, cf, dist, fov, props)
	local v = N("ViewportFrame", parent, { Size = UDim2.fromScale(1, 1), Ambient = Color3.fromRGB(190, 180, 200), LightColor = Color3.fromRGB(255, 246, 232), LightDirection = Vector3.new(-0.6, -1, -0.8) })
	for k, q in props or {} do v[k] = q end
	local cam = N("Camera", v, { FieldOfView = fov or 30 }); v.CurrentCamera = cam
	cam.CFrame = cf or CFrame.new(0, 0, dist or 10)
	if o then (typeof(o) == "Instance" and o or o.model).Parent = v end
	return v, cam
end
function UI.burger(parent, id, mut, props, opt)
	opt = opt or {}
	local o = G.build(id, { mut = mut, U = 1, mini = not opt.full, layers = opt.layers, stage = opt.stage })
	local h = math.max(o.h, 1)
	local b = CFrame.Angles(0, 0.4, 0)
	G.animate(o, 1.3, b)
	local v, cam = UI.view(parent, o, CFrame.lookAt(Vector3.new(0, h * 0.5 + 1.6, 5.2 + h * 0.75), Vector3.new(0, h * 0.52, 0)), nil, 27, props)
	return v, o, cam
end
function UI.ing(parent, i, props) local o = G.ingredient(i, 1); return (UI.view(parent, o, CFrame.new(0, 0.05, 2.7), nil, 26, props)) end
function UI.guy(parent, look, pose, props) local m = Char.dress(Char.skeleton(true), look); Char.still(m, pose or Char.pose({}, 1), CFrame.new(0, 3, 0) * CFrame.Angles(0, math.pi - 0.3, 0)); return (UI.view(parent, m, CFrame.lookAt(Vector3.new(0, 4, 13), Vector3.new(0, 2.85, 0)), nil, 28, props)) end
local V, CF, A = Vector3.new, CFrame.new, CFrame.Angles
local MET, NEO = { mat = Enum.Material.Metal, refl = 0.2 }, { mat = Enum.Material.Neon }
local function bk(p, x, y, z, s) p("ball", x, y + 0.24 * s, z, 0.9 * s, 0.5 * s, 0.9 * s, 0xe8a04a); p("cyl", x, y + 0.18 * s, z, 0.95 * s, 0.09 * s, 0, 0x5ac83a); p("cyl", x, y + 0.08 * s, z, 0.88 * s, 0.14 * s, 0, 0x5a2e1a); p("cyl", x, y - 0.04 * s, z, 0.86 * s, 0.12 * s, 0, 0xe8a04a) end
local ICON = {}
function ICON.shelf(p) for i = 0, 1 do p("box", 0, -0.75 + i * 1.05, 0, 2.3, 0.16, 0.9, 0xe0263f); for _, s in { -1, 1 } do bk(p, s * 0.55, -0.55 + i * 1.05, 0, 0.95) end end; for _, s in { -1, 1 } do p("box", s * 1.15, -0.05, 0, 0.14, 2, 0.9, 0x9a6234) end end
function ICON.shop(p) p("box", 0, -0.25, 0, 1.7, 1.1, 0.9, 0xc8884a); for i = 0, 4 do p("box", -0.92 + i * 0.46, 0.7, 0.25, 0.46, 0.12, 1.2, i % 2 == 0 and 0xe0263f or 0xffffff, nil, A(0.4, 0, 0)); p("cyl", -0.92 + i * 0.46, 0.4, 0.8, 0.46, 0.08, 0, i % 2 == 0 and 0xe0263f or 0xffffff, nil, A(math.pi / 2, 0, 0)) end; p("box", 0, -0.35, 0.46, 0.7, 0.85, 0.06, 0x5a3218); p("ball", 0.22, -0.35, 0.5, 0.1, 0.1, 0.1, 0xffd21f) end
function ICON.zones(p) p("ring", 0, 0, 0, 2.3, 0.6, 2.3, 0x9aa0b0, nil, A(math.pi / 2, 0, 0)); p("cyl", 0, 0, 0, 1.8, 0.1, 0, 0x2a8aff, NEO, A(math.pi / 2, 0, 0)); p("cyl", 0, 0, 0.06, 1.25, 0.1, 0, 0x5ad8ff, NEO, A(math.pi / 2, 0, 0)); p("cyl", 0, 0, 0.12, 0.65, 0.1, 0, 0xc8f4ff, NEO, A(math.pi / 2, 0, 0)) end
function ICON.players(p) for i, q in { { -0.62, -0.1, -0.3, 0xe0263f, 0x7a4a2a }, { 0.62, -0.1, -0.3, 0x3ac06a, 0xd89a6a }, { 0, -0.15, 0.3, 0x2a6ad0, 0xffd2a8 } } do p("ball", q[1], q[2] + 0.45, q[3], 0.85, 0.85, 0.85, q[5]); p("ball", q[1], q[2] - 0.5, q[3], 1, 1.1, 0.7, q[4]); p("ball", q[1], q[2] + 0.68, q[3] - 0.04, 0.9, 0.55, 0.88, i == 3 and 0xe8c020 or 0x3a2010); for _, s in { -1, 1 } do p("ball", q[1] + s * 0.16, q[2] + 0.42, q[3] + 0.4, 0.09, 0.18, 0.06, 0x1a1a1a) end end end
function ICON.index(p) p("box", 0, 0, -0.1, 1.75, 2.1, 0.45, 0xd83a6a); p("box", 0.05, 0, -0.1, 1.72, 1.95, 0.34, 0xfff6e0); p("box", 0, 0, 0.12, 1.75, 2.1, 0.08, 0xff5a8a); p("box", -0.8, 0, 0.13, 0.16, 2.1, 0.1, 0xb8265a); p("ball", 0.05, 0.28, 0.2, 1, 0.5, 0.16, 0xe8a04a); p("box", 0.05, 0.04, 0.2, 1, 0.12, 0.12, 0x5ac83a); p("box", 0.05, -0.08, 0.2, 0.95, 0.13, 0.12, 0x5a2e1a); p("box", 0.05, -0.22, 0.2, 0.95, 0.15, 0.12, 0xe8a04a) end
function ICON.daily(p) p("box", 0, -0.3, 0, 1.7, 1.3, 1.7, 0x3ac06a); p("box", 0, 0.45, 0, 1.9, 0.35, 1.9, 0x4ad87a); p("box", 0, -0.1, 0, 0.36, 1.5, 1.92, 0xffd21f); p("box", 0, -0.1, 0, 1.92, 1.5, 0.36, 0xffd21f); for _, s in { -1, 1 } do p("ring", s * 0.36, 0.85, 0, 0.8, 0.5, 0.55, 0xffd21f, nil, A(math.pi / 2, 0, s * 0.4)) end end
local function die(p, x, y, z, s, c, rot) local r = rot or A(0.35, 0.6, 0); p("box", x, y, z, s, s, s, c, nil, r); local pc = 0xffffff; local function pip(v) local q = CF(x, y, z) * r * CF(v * s); p("ball", q.X, q.Y, q.Z, s * 0.2, s * 0.2, s * 0.2, pc) end; pip(V(0, 0, 0.5)); for _, a in { -0.25, 0.25 } do pip(V(a, a, 0.5)); pip(V(0.5, a, -a)); pip(V(a, 0.5, a)); pip(V(-a, 0.5, a)) end end
UI.die = die
function ICON.luck(p) die(p, -0.4, -0.3, 0, 1.15, 0xe0263f); die(p, 0.62, 0.35, 0.2, 0.95, 0x7a3aff, A(0.2, -0.5, 0.3)) end
function ICON.look(p) p("ball", 0, 0.1, 0, 2, 1.5, 1.9, 0xffd21f); p("box", 0, -0.4, 0, 2.1, 0.6, 2, 0xffd21f); p("ball", 0, -0.42, 0.85, 1.5, 0.2, 1.4, 0xe0a010); p("ball", 0, 0.88, 0, 0.26, 0.2, 0.26, 0xffffff); p("ball", 0, 0.12, 0.93, 0.6, 0.6, 0.14, 0xffffff) end
function ICON.top(p) p("cone", 0, 0.35, 0, 1.5, 1.5, 1.5, 0xffc81f, MET, A(math.pi, 0, 0)); p("cyl", 0, 0.95, 0, 1.6, 0.3, 0, 0xffd84a, MET); p("cyl", 0, -0.55, 0, 0.26, 0.6, 0, 0xffc81f, MET); p("cyl", 0, -0.95, 0, 1.1, 0.3, 0, 0x7a4a22); for _, s in { -1, 1 } do p("ring", s * 0.8, 0.5, 0, 0.8, 0.3, 0.8, 0xffc81f, MET, A(math.pi / 2, 0, 0)) end end
function ICON.new(p) for i = 0, 4 do local a = i * 1.2566 + math.pi / 2; p("cone", math.cos(a) * 0.62, math.sin(a) * 0.62, 0, 0.8, 0.95, 0.5, 0xffd21f, nil, A(0, 0, a - math.pi / 2)) end; p("ball", 0, 0, 0, 1.15, 1.15, 0.62, 0xffd21f); for _, s in { -1, 1 } do p("ball", s * 0.2, 0.05, 0.3, 0.13, 0.24, 0.08, 0x3a2010) end end
function ICON.more(p) for i = 0, 7 do p("box", 0, 0, 0, 2.2, 0.42, 0.5, 0xb8b0c4, nil, A(0, 0, i * math.pi / 8 * 1)) end; p("cyl", 0, 0, 0, 1.6, 0.56, 0, 0xcfc8da, nil, A(math.pi / 2, 0, 0)); p("cyl", 0, 0, 0.04, 0.7, 0.58, 0, 0x4a3a6a, nil, A(math.pi / 2, 0, 0)) end
function ICON.recipes(p) p("cyl", 0, -0.35, 0, 1.8, 1.15, 0, 0x5a6478); p("ring", 0, 0.25, 0, 2, 0.4, 2, 0x7a8498); p("cyl", 0, 0.2, 0, 1.6, 0.1, 0, 0xffb84a); for i = 0, 3 do p("ball", math.cos(i * 1.7) * 0.4, 0.32 + (i % 2) * 0.12, math.sin(i * 1.7) * 0.4, 0.35, 0.35, 0.35, 0xffd88a) end; for _, s in { -1, 1 } do p("ring", s * 1, -0.2, 0, 0.6, 0.3, 0.6, 0x3a4458, nil, A(math.pi / 2, 0, 0)) end; for i = 0, 2 do p("ball", -0.3 + i * 0.3, 0.8 + (i % 2) * 0.2, 0, 0.26, 0.4, 0.26, 0xffffff, { tr = 0.35 }) end end
function ICON.admin(p) p("cyl", 0, -0.3, 0, 1.8, 0.7, 0, 0xffc81f, MET); for i = 0, 7 do local a = i / 8 * 6.283; p("cone", math.cos(a) * 0.78, 0.4, math.sin(a) * 0.78, 0.45, 0.85, 0.45, 0xffc81f, MET); p("ball", math.cos(a) * 0.9, -0.3, math.sin(a) * 0.9, 0.24, 0.24, 0.24, i % 2 == 0 and 0xff3a5a or 0x3ad6ff) end end
function ICON.coin(p) p("cyl", 0, 0, 0, 2, 0.4, 0, 0xffb81f, nil, A(math.pi / 2, 0, 0)); p("cyl", 0, 0, 0.03, 1.55, 0.44, 0, 0xffd84a, nil, A(math.pi / 2, 0, 0)); p("ball", 0, 0.16, 0.24, 0.95, 0.5, 0.14, 0xe8901a); p("box", 0, -0.1, 0.24, 0.95, 0.14, 0.12, 0xe8901a); p("box", 0, -0.32, 0.24, 0.9, 0.18, 0.12, 0xe8901a) end
function ICON.bag(p) p("ball", 0, -0.25, 0, 1.8, 1.7, 1.4, 0xb8783a); p("ball", 0, 0.7, 0, 0.9, 0.5, 0.8, 0xa0642c); p("cyl", 0, 0.5, 0, 0.75, 0.18, 0, 0xffd21f); p("ball", 0, -0.2, 0.66, 0.7, 0.4, 0.14, 0xe8a04a) end
function ICON.boots(p) for _, s in { -1, 1 } do local z = s * 0.45; p("cyl", -0.35 + s * 0.15, 0.35, z, 0.75, 1.3, 0, 0xe0263f); p("cyl", -0.35 + s * 0.15, 0.95, z, 0.85, 0.25, 0, 0xffffff); p("ball", 0.05 + s * 0.15, -0.4, z, 1.6, 0.8, 0.8, 0xe0263f); p("box", 0 + s * 0.15, -0.75, z, 1.6, 0.2, 0.75, 0x2a2a30) end; for i = 0, 2 do p("box", -1.35, 0.3 - i * 0.4, 0, 0.6 - i * 0.1, 0.1, 0.1, 0xffe23b) end end
function ICON.face(p) p("ball", 0, 0, 0, 2.1, 2.1, 1.2, 0xffd23a); for _, s in { -1, 1 } do p("ball", s * 0.36, 0.25, 0.55, 0.26, 0.46, 0.14, 0x2a1a10) end; for i = -3, 3 do p("ball", i * 0.16, -0.42 + math.abs(i) * math.abs(i) * 0.03, 0.55, 0.2, 0.15, 0.12, 0x2a1a10) end end
function ICON.robux(p) for i = 0, 5 do local a = i / 6 * 6.283; p("box", math.cos(a) * 0.85, math.sin(a) * 0.85, 0, 0.35, 1.05, 0.4, 0x3ac06a, nil, A(0, 0, a)) end; p("box", 0, 0, 0, 0.6, 0.6, 0.4, 0x3ac06a) end
function UI.icon(parent, name, props)
	local o = K.obj(name)
	local function p(kind, x, y, z, a, b, c, cl, opt, rot) K.add(o, kind, V(a, b, c), CF(x, y, z) * (rot or CF()), cl, opt) end
	ICON[name](p)
	return (UI.view(parent, o, CFrame.lookAt(V(0, 1.1, 6), V(0, 0, 0)), nil, 26, props))
end
-- little emoji faces, built the same way
local E = {}
local function base(p, c) p("ball", 0, 0, 0, 2.1, 2.1, 1.2, c or 0xffd23a) end
local function eyes(p, h, y) for _, s in { -1, 1 } do p("ball", s * 0.38, y or 0.25, 0.56, 0.26, h or 0.44, 0.14, 0x2a1a10) end end
local function curve(p, d, w, y, c) for i = -3, 3 do p("ball", i * (w or 0.16), (y or -0.4) + i * i * 0.032 * d, 0.56, 0.22, 0.17, 0.12, c or 0x2a1a10) end end
function E.happy(p) base(p); eyes(p); curve(p, 1) end
function E.sad(p) base(p); eyes(p); curve(p, -1, 0.14, -0.3); p("ball", 0.5, -0.12, 0.6, 0.18, 0.36, 0.14, 0x5ab8ff) end
function E.angry(p) base(p, 0xff5a4a); eyes(p, 0.36, 0.12); for _, s in { -1, 1 } do p("box", s * 0.4, 0.5, 0.56, 0.62, 0.14, 0.12, 0x2a1a10, nil, A(0, 0, s * 0.4)) end; curve(p, -0.9, 0.14, -0.35) end
function E.laugh(p) base(p); for _, s in { -1, 1 } do for k = -1, 1, 2 do p("box", s * 0.42, 0.3 + k * 0.09, 0.56, 0.42, 0.12, 0.12, 0x2a1a10, nil, A(0, 0, -s * k * 0.45)) end; p("ball", s * 0.8, 0.02, 0.45, 0.24, 0.36, 0.16, 0x5ab8ff) end; p("ball", 0, -0.42, 0.5, 0.95, 0.72, 0.24, 0x5a1a1a); p("ball", 0, -0.6, 0.58, 0.6, 0.3, 0.16, 0xff7a8a) end
function E.zzz(p) for i = 0, 2 do local x, y, s = -0.5 + i * 0.5, -0.5 + i * 0.5, 0.6 + i * 0.2; for _, k in { -1, 1 } do p("box", x, y + k * s * 0.4, 0, s, 0.16, 0.2, 0x6a9aff) end; p("box", x, y, 0, s * 1.1, 0.16, 0.2, 0x6a9aff, nil, A(0, 0, 0.75)) end end
function E.shock(p) base(p); for _, s in { -1, 1 } do p("ball", s * 0.4, 0.28, 0.5, 0.5, 0.58, 0.2, 0xffffff); p("ball", s * 0.4, 0.28, 0.6, 0.18, 0.2, 0.1, 0x1a1a1a) end; p("ball", 0, -0.5, 0.52, 0.42, 0.56, 0.18, 0x5a1a1a) end
local function heart(p, x, y, z, s, c) for _, k in { -1, 1 } do p("ball", x + k * 0.22 * s, y + 0.18 * s, z, 0.55 * s, 0.55 * s, 0.3 * s, c) end; p("box", x, y, z, 0.52 * s, 0.52 * s, 0.26 * s, c, nil, A(0, 0, math.pi / 4)) end
function E.love(p) heart(p, 0, 0, 0, 2.2, 0xff3a5a) end
function E.cool(p) base(p); p("box", 0, 0.3, 0.6, 1.6, 0.14, 0.14, 0x14141c); for _, s in { -1, 1 } do p("box", s * 0.42, 0.2, 0.6, 0.66, 0.42, 0.14, 0x14141c, { refl = 0.2 }) end; curve(p, 0.7) end
function E.fire(p) p("ball", 0, -0.3, 0, 1.5, 1.5, 0.8, 0xff5a1a); p("cone", 0, 0.55, 0, 1.1, 1.3, 0.7, 0xff5a1a); p("cone", 0.5, 0.3, 0, 0.5, 0.9, 0.5, 0xff7a1a, nil, A(0, 0, -0.3)); p("ball", 0, -0.45, 0.3, 0.9, 1, 0.5, 0xffc23a); p("cone", 0, 0.1, 0.3, 0.6, 0.7, 0.4, 0xffc23a) end
function E.clown(p) base(p, 0xffffff); eyes(p); p("ball", 0, -0.05, 0.65, 0.45, 0.45, 0.4, 0xff2a3a); curve(p, 1, 0.19, -0.5, 0xff2a3a); for _, s in { -1, 1 } do p("ball", s * 1, 0.45, 0, 0.75, 0.85, 0.7, 0xff6a2a) end end
function E.skull(p) p("ball", 0, 0.2, 0, 1.9, 1.7, 1.1, 0xf4f4f8); p("box", 0, -0.65, 0.05, 0.95, 0.6, 0.7, 0xf4f4f8); for _, s in { -1, 1 } do p("ball", s * 0.42, 0.15, 0.48, 0.5, 0.56, 0.24, 0x1a1a22) end; p("cone", 0, -0.2, 0.52, 0.2, 0.26, 0.12, 0x1a1a22); for i = -1, 1 do p("box", i * 0.25, -0.75, 0.42, 0.06, 0.35, 0.06, 0x1a1a22) end end
function E.money(p) for i = 0, 2 do p("box", i * 0.12 - 0.1, i * 0.2 - 0.2, i * 0.1, 2, 1, 0.12, i % 2 == 0 and 0x3ac06a or 0x5ad88a, nil, A(0, 0, 0.1 * i)); end; p("cyl", 0.12, 0.2, 0.3, 0.6, 0.08, 0, 0xeaffea, nil, A(math.pi / 2, 0, 0)) end
function E.crown(p) ICON.admin(p) end
function E.gg(p) for k = 0, 1 do local x = -0.6 + k * 1.2; p("ring", x, 0, 0, 1.15, 0.7, 1.5, 0x5aff6a, nil, A(math.pi / 2, 0, 0)); p("box", x + 0.4, 0.3, 0, 0.5, 0.36, 0.4, 0x1a0b2b); p("box", x + 0.28, -0.05, 0, 0.45, 0.2, 0.42, 0x5aff6a) end end
function E.thumb(p) p("box", 0.1, -0.35, 0, 1.2, 1.1, 0.7, 0xffd2a8); for i = 0, 3 do p("ball", 0.62, -0.75 + i * 0.27, 0.05, 0.6, 0.3, 0.75, 0xffc890) end; p("ball", -0.2, 0.5, 0, 0.5, 1.4, 0.55, 0xffd2a8, nil, A(0, 0, -0.15)); p("box", -0.75, -0.35, 0, 0.35, 1.2, 0.8, 0x2a6ad0) end
function E.santa(p) base(p, 0xffd2a8); eyes(p, 0.3, 0.2); p("ball", 0, -0.55, 0.45, 1.5, 0.9, 0.6, 0xffffff); p("ball", 0, -0.1, 0.65, 0.3, 0.26, 0.26, 0xff8a7a); p("cone", 0.1, 1.2, 0, 1.6, 1, 1, 0xd8101a, nil, A(0, 0, -0.2)); p("ball", 0, 0.72, 0.1, 1.9, 0.4, 1.2, 0xffffff); p("ball", 0.4, 1.65, 0, 0.4, 0.4, 0.4, 0xffffff) end
function E.tree(p) p("cyl", 0, -1, 0, 0.4, 0.5, 0, 0x7a4a22); for i = 0, 2 do p("cone", 0, -0.4 + i * 0.55, 0, 1.9 - i * 0.45, 0.95, 1.9 - i * 0.45, 0x1f8a3c); p("ball", -0.4 + i * 0.35, -0.5 + i * 0.5, 0.65 - i * 0.12, 0.22, 0.22, 0.22, ({ 0xff3a4a, 0xffd21f, 0x3ab0ff })[i + 1]) end; p("ball", 0, 1.2, 0, 0.35, 0.35, 0.35, 0xffe23b, NEO) end
function E.present(p) ICON.daily(p) end
function E.flake(p) for i = 0, 2 do p("box", 0, 0, 0, 2.2, 0.2, 0.2, 0xd8f4ff, nil, A(0, 0, i * math.pi / 3)) end; for i = 0, 5 do local a = i * math.pi / 3; for _, s in { -1, 1 } do p("box", math.cos(a) * 0.72 - math.sin(a) * s * 0.14, math.sin(a) * 0.72 + math.cos(a) * s * 0.14, 0, 0.5, 0.15, 0.16, 0xd8f4ff, nil, A(0, 0, a + s * 0.8)) end end end
function UI.emoji(parent, id, props)
	local o = K.obj(id)
	local function p(kind, x, y, z, a, b, c, cl, opt, rot) K.add(o, kind, V(a, b, c), CF(x, y, z) * (rot or CF()), cl, opt) end
	(E[id] or E.happy)(p)
	return (UI.view(parent, o, CFrame.new(0, 0.08, 6.6), nil, 26, props))
end
UI.ICONS, UI.EMO = ICON, E
return UI
