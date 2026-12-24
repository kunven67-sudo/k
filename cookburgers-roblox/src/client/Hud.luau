--!nocheck
-- The buttons on screen, the panel window, messages, the burger card, big moments
local TS = game:GetService("TweenService")
local RS = game:GetService("ReplicatedStorage")
local UIS = game:GetService("UserInputService")
local Sh = RS.Shared
local D, K, G, R = require(Sh.Data), require(Sh.Build), require(Sh.Burger), require(Sh.Rules)
local UI, Snd, C = require(script.Parent.UI), require(script.Parent.Sound), require(script.Parent.State)
local N, UD, UO = UI.new, UDim2.fromScale, UDim2.fromOffset
local HUD = { panel = nil, defs = {} }
local gui = N("ScreenGui", C.me:WaitForChild("PlayerGui"), { Name = "CookBurgers", ResetOnSpawn = false, IgnoreGuiInset = false, ZIndexBehavior = Enum.ZIndexBehavior.Sibling, DisplayOrder = 2 })
local over = N("ScreenGui", C.me.PlayerGui, { Name = "CookBurgersTop", ResetOnSpawn = false, IgnoreGuiInset = true, ZIndexBehavior = Enum.ZIndexBehavior.Sibling, DisplayOrder = 5 })
HUD.gui, HUD.over = gui, over
-- everything is drawn for one screen size, then shrunk or grown to fit phones, tablets and PCs
local roots = {}
local function rootFrame(g) local f = N("Frame", g, { Name = "Root", Size = UD(1, 1) }); local s = N("UIScale", f, {}); table.insert(roots, { f, s }); return f end
local root, top = rootFrame(gui), rootFrame(over)
HUD.root, HUD.top = root, top
local function fit()
	local v = workspace.CurrentCamera.ViewportSize
	local s = math.clamp(math.min(v.X / 1180, v.Y / 690), 0.5, 1.7)
	HUD.k = s; HUD.w, HUD.h = v.X / s, v.Y / s; HUD.touch = UIS.TouchEnabled and not UIS.KeyboardEnabled
	for _, r in roots do r[2].Scale = s; r[1].Size = UD(1 / s, 1 / s) end
	if HUD.onfit then HUD.onfit() end
end
workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(fit); fit()

-- ===== top: coins =====
local coinB = UI.line(UI.round(N("Frame", root, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 8), Size = UO(270, 62), bg = 0x3a1f5e }), 1), 4)
UI.icon(coinB, "coin", { Size = UO(62, 62), Position = UO(4, 0) })
local coinT = UI.text(coinB, "0", 32, { Position = UO(68, 5), Size = UO(190, 34), Font = UI.BIG, col = 0xffe23b, out = 2.5, TextXAlignment = Enum.TextXAlignment.Left, TextScaled = true })
local ipsT = UI.text(coinB, "", 16, { Position = UO(68, 37), Size = UO(190, 18), col = 0xffffff, TextXAlignment = Enum.TextXAlignment.Left })
local shown, coinS = 0, N("UIScale", coinB, {})
function HUD.coinPop() TS:Create(coinS, TweenInfo.new(0.08), { Scale = 1.12 }):Play(); task.delay(0.09, function() TS:Create(coinS, TweenInfo.new(0.3, Enum.EasingStyle.Elastic), { Scale = 1 }):Play() end); Snd.play("coins") end
function HUD.coins(dt)
	local S = C.S; if not S then return end
	local d = S.coins - shown; shown = math.abs(d) < math.max(1, S.coins * 0.0005) and S.coins or shown + d * math.min(1, dt * 7)
	local s = R.fmt(math.floor(shown)); if coinT.Text ~= s then coinT.Text = s end
end
-- pills under the coins: weather, event, money boost
local pills = N("Frame", root, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 76), Size = UO(900, 30) })
UI.list(pills, 8, { FillDirection = Enum.FillDirection.Horizontal })
local pill = {}
function HUD.pill(id, txt, col)
	local p = pill[id]
	if not txt then if p then p:Destroy(); pill[id] = nil end return end
	if not p then p = UI.line(UI.round(N("Frame", pills, { AutomaticSize = Enum.AutomaticSize.X, Size = UO(0, 30), bg = col or 0x3a1f5e }), 1), 2.5); UI.text(p, "", 16, { Name = "T", Size = UDim2.new(0, 0, 1, 0), AutomaticSize = Enum.AutomaticSize.X, TextWrapped = false, col = 0xffffff, out = 1.5 }); N("UIPadding", p, { PaddingLeft = UDim.new(0, 14), PaddingRight = UDim.new(0, 14) }); pill[id] = p end
	if p.T.Text ~= txt then p.T.Text = txt end; p.BackgroundColor3 = K.col(col or 0x3a1f5e)
end

-- ===== menu buttons =====
local badges = {}
local function menuB(parent, icon, txt, tone, fn, size)
	size = size or 74
	local b = N("TextButton", parent, { Text = "", AutoButtonColor = false, Size = UO(size, size) }); UI.grad(b, tone); UI.round(b, 16); UI.line(b, 3.5); UI.squish(b)
	UI.icon(b, icon, { Size = UD(0.86, 0.86), Position = UD(0.07, -0.06) })
	UI.text(b, txt, 15, { Size = UDim2.new(1, 0, 0, 20), Position = UDim2.new(0, 0, 1, -21), Font = UI.BIG, col = 0xffffff, out = 2.2, TextWrapped = false })
	local g = UI.line(UI.round(N("Frame", b, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.new(1, -6, 0, 6), Size = UO(26, 26), bg = 0xff2a3a, Visible = false, ZIndex = 3 }), 1), 2.5); UI.text(g, "!", 16, { Name = "T", Size = UD(1, 1), Font = UI.BIG, col = 0xffffff })
	badges[txt] = g
	b.Activated:Connect(function() fn(); Snd.play("click") end)
	return b
end
function HUD.badge(n, v) local g = badges[n]; if g then g.Visible = v and v ~= 0 or false; g.T.Text = v == true and "!" or tostring(v or "") end end
local side = N("Frame", root, { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -12, 0, 10), Size = UO(166, 420) })
UI.grid(side, 74, 74, 10)
local function tog(id) return function() HUD.toggle(id) end end
HUD.bShelf = menuB(side, "shelf", "SHELF", "gold", tog("shelf")); menuB(side, "shop", "SHOP", "go", tog("shop")); menuB(side, "zones", "ZONES", "blue", tog("zones")); menuB(side, "players", "PLAYERS", "purple", tog("players"))
menuB(side, "index", "INDEX", "pink", tog("index")); menuB(side, "daily", "DAILY", "teal", tog("daily")); menuB(side, "luck", "LUCK", "red", tog("luck")); menuB(side, "look", "LOOK", "white", tog("look")); menuB(side, "top", "TOP", "gold", tog("top")); menuB(side, "more", "MORE", "dark", tog("more"))
local left = N("Frame", root, { Position = UDim2.new(0, 12, 0, 62), Size = UO(80, 340) }); UI.list(left, 10, { VerticalAlignment = Enum.VerticalAlignment.Bottom }); left.Size = UO(80, 352)
menuB(left, "recipes", "RECIPES", "gold", tog("recipes"), 78); menuB(left, "bag", "BAG", "teal", tog("bag"), 78); menuB(left, "face", "EMOTES", "blue", tog("emotes"), 78)
local adminB = menuB(left, "admin", "ADMIN", "purple", tog("admin"), 78); adminB.Visible = false
function HUD.admin(on) adminB.Visible = on and true or false end
function HUD.menus(on) side.Visible = on; left.Visible = on end

-- ===== action buttons =====
local act = N("TextButton", root, { Text = "", AutoButtonColor = false, AnchorPoint = Vector2.new(0.5, 0.5), Size = UO(128, 128), Visible = false }); UI.grad(act, "gold"); UI.round(act, 1); UI.line(act, 5); UI.squish(act)
local actT = UI.text(act, "", 28, { Size = UD(0.86, 0.5), Position = UD(0.07, 0.22), Font = UI.BIG, col = 0xffffff, out = 3, TextScaled = true })
local actK = UI.text(act, "", 17, { Size = UD(1, 0.2), Position = UD(0, 0.7), col = 0xfff2c0, out = 2 })
local cool = N("Frame", act, { Size = UD(1, 1), bg = 0x1a0b2b, BackgroundTransparency = 0.5, Visible = false }); UI.round(cool, 1); local coolT = UI.text(cool, "", 38, { Size = UD(1, 1), Font = UI.BIG, col = 0xffffff })
local act2 = N("TextButton", root, { Text = "", AutoButtonColor = false, AnchorPoint = Vector2.new(0.5, 0.5), Size = UO(92, 92), Visible = false }); UI.grad(act2, "red"); UI.round(act2, 1); UI.line(act2, 4); UI.squish(act2)
local act2T = UI.text(act2, "", 20, { Size = UD(0.84, 0.44), Position = UD(0.08, 0.28), Font = UI.BIG, col = 0xffffff, out = 2.5, TextScaled = true })
function HUD.onfit()
	if HUD.touch then act.Position = UDim2.new(1, -250 / HUD.k * 0.62, 1, -120 / HUD.k * 0.62 - 20); act2.Position = UDim2.new(1, -250 / HUD.k * 0.62, 1, -120 / HUD.k * 0.62 - 150)
		left.AnchorPoint = Vector2.new(0, 0); left.Position = UDim2.new(0, 12, 0, 8)
	else left.AnchorPoint = Vector2.new(0, 1); left.Position = UDim2.new(0, 14, 1, -14); act.Position = UDim2.new(1, -100, 1, -96); act2.Position = UDim2.new(1, -225, 1, -76) end
end
HUD.onfit()
function HUD.action(txt, tone, cd)
	if not txt then act.Visible = false return end
	act.Visible = true; if actT.Text ~= txt then actT.Text = txt; UI.grad(act, tone or "gold") end
	actK.Text = HUD.touch and "" or HUD.pad and "X" or "E"
	cool.Visible = cd ~= nil and cd > 0; if cool.Visible then coolT.Text = tostring(math.ceil(cd)) end
end
function HUD.action2(txt, tone) act2.Visible = txt ~= nil; if txt and act2T.Text ~= txt then act2T.Text = txt; UI.grad(act2, tone or "red") end end
act.Activated:Connect(function() if HUD.onact then HUD.onact() end end)
act2.Activated:Connect(function() if HUD.onact2 then HUD.onact2() end end)
-- what is still missing for the recipes you hold
local need = N("Frame", root, { AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -14), Size = UO(560, 66), Visible = false }); UI.list(need, 8, { FillDirection = Enum.FillDirection.Horizontal })
local needSig
function HUD.need(list)
	local sig = ""; for i, n in list or {} do sig ..= i .. n .. "," end
	if sig == needSig then return end; needSig = sig
	for _, q in need:GetChildren() do if q:IsA("GuiObject") then q:Destroy() end end
	need.Visible = sig ~= ""; local c = 0
	for i, n in list or {} do c += 1; if c > 8 then break end; local b = N("TextButton", need, { Text = "", Size = UO(62, 62) }); b.BackgroundTransparency = 0; b.BackgroundColor3 = K.col(C.track == i and 0xffe23b or 0x3a1f5e); UI.round(b, 14); UI.line(b, 3, 0x7aff5a); UI.ing(b, i); UI.text(b, "x" .. n, 17, { Position = UDim2.new(0, 0, 1, -22), Font = UI.BIG, col = 0xffffff, out = 2 }); b.Activated:Connect(function() C.track = C.track ~= i and i or nil; needSig = nil; HUD.need(list); Snd.play("click") end) end
end

-- ===== panel window =====
local dim = N("TextButton", root, { Text = "", AutoButtonColor = false, Size = UD(1, 1), bg = 0x000000, BackgroundTransparency = 0.55, Visible = false, ZIndex = 20 })
local win = N("Frame", root, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UD(0.5, 0.52), Size = UO(760, 540), bg = 0xfff6e0, Visible = false, ZIndex = 21, Active = true }); UI.round(win, 24); UI.line(win, 6)
local head = N("Frame", win, { Size = UDim2.new(1, 0, 0, 62) }); UI.grad(head, "gold"); UI.round(head, 24)
local headT = UI.text(head, "", 34, { Size = UDim2.new(1, -150, 1, 0), Position = UO(24, 0), Font = UI.BIG, col = 0xffffff, out = 3, TextXAlignment = Enum.TextXAlignment.Left, TextWrapped = false })
local x = UI.button(head, "X", "red", function() HUD.close() end, { Size = UO(48, 44), Position = UDim2.new(1, -58, 0, 9), ts = 26 })
local tabsF = N("ScrollingFrame", win, { Position = UO(10, 68), Size = UDim2.new(1, -20, 0, 46), CanvasSize = UO(0, 0), AutomaticCanvasSize = Enum.AutomaticSize.X, ScrollBarThickness = 0, ScrollingDirection = Enum.ScrollingDirection.X }); UI.list(tabsF, 7, { FillDirection = Enum.FillDirection.Horizontal, HorizontalAlignment = Enum.HorizontalAlignment.Left, VerticalAlignment = Enum.VerticalAlignment.Center }); N("UIPadding", tabsF, { PaddingLeft = UDim.new(0, 4), PaddingTop = UDim.new(0, 3) })
local body = N("ScrollingFrame", win, { Position = UO(12, 70), Size = UDim2.new(1, -24, 1, -82), CanvasSize = UO(0, 0), AutomaticCanvasSize = Enum.AutomaticSize.Y, ScrollBarThickness = 8, ScrollBarImageColor3 = K.col(0xe08a14), ScrollingDirection = Enum.ScrollingDirection.Y })
HUD.win, HUD.body = win, body
local cur = { tab = {} }
-- defs[id] = {title=, tone=, tabs={...}, draw=function(body, tab)}
function HUD.def(id, d) HUD.defs[id] = d end
function HUD.redraw(keep)
	local id = HUD.panel; if not id then return end
	local d = HUD.defs[id]; local y = body.CanvasPosition
	for _, q in body:GetChildren() do q:Destroy() end
	for _, q in tabsF:GetChildren() do if q:IsA("GuiObject") then q:Destroy() end end
	UI.list(body, 10); N("UIPadding", body, { PaddingLeft = UDim.new(0, 8), PaddingRight = UDim.new(0, 14), PaddingTop = UDim.new(0, 8), PaddingBottom = UDim.new(0, 14) })
	headT.Text = type(d.title) == "function" and d.title() or d.title; UI.grad(head, d.tone or "gold")
	local tabs = type(d.tabs) == "function" and d.tabs() or d.tabs
	tabsF.Visible = tabs ~= nil
	body.Position = tabs and UO(12, 118) or UO(12, 68); body.Size = tabs and UDim2.new(1, -24, 1, -130) or UDim2.new(1, -24, 1, -80)
	local t
	if tabs then
		t = cur.tab[id]; if not table.find(tabs, t) then t = tabs[1]; cur.tab[id] = t end
		for _, n in tabs do UI.button(tabsF, n, n == t and "purple" or "white", function() cur.tab[id] = n; Snd.play("tab"); HUD.redraw() end, { Size = UO(math.max(74, #n * 12 + 22), 38), ts = 18 }) end
	end
	d.draw(body, t)
	if keep then body.CanvasPosition = y end
end
function HUD.open(id, tab)
	if not C.S or not HUD.defs[id] then return end
	if tab then cur.tab[id] = tab end
	local was = HUD.panel; HUD.panel = id
	local d = HUD.defs[id]; win.Size = UO(math.min(d.w or 760, HUD.w - 24), math.min(d.h or 560, HUD.h - 24))
	dim.Visible = true; win.Visible = true; HUD.newsShow(false)
	HUD.redraw()
	if was ~= id then local s = win:FindFirstChild("Pop") or N("UIScale", win, { Name = "Pop" }); s.Scale = 0.8; TS:Create(s, TweenInfo.new(0.22, Enum.EasingStyle.Back), { Scale = 1 }):Play(); Snd.play("open") end
end
function HUD.close() local id = HUD.panel; if not id then return end; HUD.panel = nil; dim.Visible = false; win.Visible = false; HUD.newsShow(true); for _, q in body:GetChildren() do q:Destroy() end; Snd.play("close"); local d = HUD.defs[id]; if d.closed then d.closed() end end
function HUD.toggle(id) if HUD.panel == id then HUD.close() else HUD.open(id) end end
dim.Activated:Connect(function() local d = HUD.defs[HUD.panel or ""]; if d and not d.stay then HUD.close() end end)
function HUD.closeX(on) x.Visible = on end

-- ===== small messages =====
local toasts = N("Frame", top, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 170), Size = UO(720, 260), ZIndex = 50 }); UI.list(toasts, 6)
function HUD.toast(txt, col, long)
	local l = toasts:GetChildren(); if #l > 5 then for _, q in l do if q:IsA("GuiObject") then q:Destroy() break end end end
	local f = UI.line(UI.round(N("Frame", toasts, { AutomaticSize = Enum.AutomaticSize.X, Size = UO(0, 42), bg = 0x2f1a52, LayoutOrder = math.floor(os.clock() * 100) % 2000000 }), 1), 3)
	N("UIPadding", f, { PaddingLeft = UDim.new(0, 20), PaddingRight = UDim.new(0, 20) })
	UI.text(f, txt, 21, { AutomaticSize = Enum.AutomaticSize.X, Size = UDim2.new(0, 0, 1, 0), TextWrapped = false, col = col or 0xffffff, out = 1.5 })
	local s = N("UIScale", f, { Scale = 0.4 }); TS:Create(s, TweenInfo.new(0.25, Enum.EasingStyle.Back), { Scale = 1 }):Play()
	task.delay(long or 2.8, function() if f.Parent then TS:Create(s, TweenInfo.new(0.15), { Scale = 0 }):Play(); task.wait(0.16); f:Destroy() end end)
end
local news = UI.line(UI.round(N("Frame", top, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, -60), Size = UO(660, 44), bg = 0x1a0b2b, BackgroundTransparency = 0.1, ZIndex = 45 }), 1), 3, 0xffc23a); local newsT = UI.text(news, "", 22, { Size = UDim2.new(1, -30, 1, 0), Position = UO(15, 0), Font = UI.BIG, TextScaled = true, col = 0xffe23b }); N("UITextSizeConstraint", newsT, { MaxTextSize = 24 }); local newsN = 0
function HUD.news(txt, col) newsN += 1; local n = newsN; newsT.Text = txt; newsT.TextColor3 = K.col(col or 0xffe23b); news:TweenPosition(UDim2.new(0.5, 0, 0, 122), "Out", "Back", 0.4, true); Snd.play("notify", 0.7); task.delay(5, function() if n == newsN then news:TweenPosition(UDim2.new(0.5, 0, 0, -60), "In", "Quad", 0.3, true) end end) end

function HUD.newsShow(on) news.Visible = on end

-- ===== yes / no box =====
local askQ, askOn = {}, false
local function askNext()
	if askOn or #askQ == 0 then return end
	local a = table.remove(askQ, 1); askOn = true
	local f = N("Frame", top, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 190), Size = UO(440, 158), bg = 0xfff6e0, ZIndex = 60 }); UI.round(f, 22); UI.line(f, 5)
	UI.text(f, a.txt, 23, { Size = UDim2.new(1, -30, 0, 80), Position = UO(15, 8), Font = UI.FONT })
	local done = false; local function fin(y) if done then return end; done = true; askOn = false; f:Destroy(); a.fn(y); askNext() end
	HUD.answer = fin
	UI.button(f, a.yes or "YES", "go", function() fin(true) end, { Position = UO(30, 96), Size = UO(180, 48), ts = 24 }); UI.button(f, a.no or "NO", "red", function() fin(false) end, { Position = UO(230, 96), Size = UO(180, 48), ts = 24 })
	Snd.play("good"); if a.time then task.delay(a.time, fin, false) end
end
function HUD.ask(txt, fn, yes, no, time) table.insert(askQ, { txt = txt, fn = fn, yes = yes, no = no, time = time }); askNext() end

-- ===== the burger card (you got something) =====
local cards, cardOn = {}, false
HUD.spin = {} -- 3D pictures that turn every frame: {o=, t=}
function HUD.rays(parent, col, z) local r = N("Frame", parent, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UD(0.5, 0.42), Size = UO(10, 10), ZIndex = z or 0 }); for i = 0, 11 do local f = N("Frame", r, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UD(0.5, 0.5), Size = UO(1700, 80), Rotation = i * 15, bg = col, ZIndex = z or 0 }); N("UIGradient", f, { Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 1), NumberSequenceKeypoint.new(0.5, 0.35), NumberSequenceKeypoint.new(1, 1) }) }); f.Visible = i % 2 == 0 end; return r end
local function cardNext()
	if cardOn or #cards == 0 then return end
	cardOn = true; local c = table.remove(cards, 1)
	local it = c.it; local b = D.BID[it.id]; local rr = D.RAR[b.r]; local rare = R.isRare(it) or c.secret or c.eternal
	local f = N("TextButton", top, { Text = "", AutoButtonColor = false, Size = UD(1, 1), bg = 0x12061f, BackgroundTransparency = rare and 0.15 or 0.4, ZIndex = 70 })
	local ray = HUD.rays(f, rr.col, 70)
	UI.text(f, c.head or "NEW BURGER!", 50, { Position = UD(0, 0.07), Size = UDim2.new(1, 0, 0, 56), Font = UI.BIG, col = 0xffffff, out = 4, ZIndex = 72 })
	local v, o = UI.burger(f, it.id, it.mut, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UD(0.5, 0.42), Size = UO(330, 330), ZIndex = 71 }, { full = true, layers = it.layers, stage = it.stage })
	local sp = { o = o, t = 0, ray = ray, sp = rare and 2.4 or 1.4 }; table.insert(HUD.spin, sp)
	local s = N("UIScale", v, { Scale = 0 }); TS:Create(s, TweenInfo.new(rare and 0.8 or 0.4, rare and Enum.EasingStyle.Elastic or Enum.EasingStyle.Back), { Scale = 1 }):Play()
	UI.text(f, (it.mut and string.upper(D.MID[it.mut].n) .. " " or "") .. string.upper(b.n), 42, { Position = UDim2.new(0, 0, 0.42, 170), Size = UDim2.new(1, 0, 0, 48), Font = UI.BIG, col = it.mut and D.MID[it.mut].col or 0xffffff, out = 3.5, ZIndex = 72 })
	local rb = UI.line(UI.round(N("Frame", f, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0.42, 222), Size = UO(230, 38), bg = rr.col, ZIndex = 72 }), 1), 3); UI.text(rb, string.upper(rr.name) .. "  " .. string.rep("★", it.lv), 21, { Size = UD(1, 1), Font = UI.BIG, col = 0xffffff, out = 2, ZIndex = 73 })
	UI.text(f, c.sold and "Shelf full: sold for " .. R.fmt(c.sold) .. " coins" or "+" .. R.fmt(R.inc(it, C.X()) * R.rb(C.S)) .. " coins every second", 23, { Position = UDim2.new(0, 0, 0.42, 266), Size = UDim2.new(1, 0, 0, 30), col = 0xffe23b, out = 2, ZIndex = 72 })
	if c.new then UI.text(f, "NEW IN YOUR INDEX", 18, { Position = UDim2.new(0, 0, 0.42, 296), Size = UDim2.new(1, 0, 0, 24), col = 0x7aff9a, out = 2, ZIndex = 72 }) end
	Snd.play(rare and "rare" or c.new and "new" or "good"); if rare then Snd.play("boom") end
	if D.RI[b.r] >= 4 and HUD.confetti then HUD.confetti(60) end
	local open, t0 = true, os.clock()
	local function shut() if not open or os.clock() - t0 < 0.45 then return end; open = false; table.remove(HUD.spin, table.find(HUD.spin, sp)); f:Destroy(); cardOn = false; if c.fn then c.fn() end; cardNext() end
	f.Activated:Connect(shut); HUD.cardShut = shut
	task.delay(c.quick or (rare and 4.5 or 2.6), shut)
end
function HUD.card(c) table.insert(cards, c); cardNext() end
function HUD.busy() return cardOn or askOn end
-- confetti on the screen
local conf = {}
function HUD.confetti(n) for i = 1, n do local f = N("Frame", top, { Size = UO(8 + math.random() * 9, 12 + math.random() * 10), bg = ({ 0xff4a5a, 0xffd21f, 0x3ac06a, 0x3ab0ff, 0xb06aff })[i % 5 + 1], ZIndex = 90 }); table.insert(conf, { f = f, x = math.random() * HUD.w, y = -math.random() * 300, vy = 180 + math.random() * 220, vx = (math.random() - 0.5) * 120, r = math.random() * 500 - 250, t = 0 }) end end

-- ===== big moments with black bars =====
local barA, barB = N("Frame", top, { Size = UDim2.new(1, 0, 0, 0), bg = 0x000000, ZIndex = 80 }), N("Frame", top, { AnchorPoint = Vector2.new(0, 1), Position = UD(0, 1), Size = UDim2.new(1, 0, 0, 0), bg = 0x000000, ZIndex = 80 })
local cap = UI.text(top, "", 64, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UD(0.5, 0.36), Size = UDim2.new(1, -40, 0, 80), Font = UI.BIG, col = 0xffffff, out = 5, ZIndex = 82, Visible = false, TextScaled = true }); N("UITextSizeConstraint", cap, { MaxTextSize = 74 })
local sub = UI.text(top, "", 27, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.new(0.5, 0, 0.36, 64), Size = UDim2.new(1, -60, 0, 60), col = 0xffffff, out = 2.5, ZIndex = 82, Visible = false })
local capS = N("UIScale", cap, {})
function HUD.bars(on) local s = UDim2.new(1, 0, 0, on and 74 or 0); TS:Create(barA, TweenInfo.new(0.4), { Size = s }):Play(); TS:Create(barB, TweenInfo.new(0.4), { Size = s }):Play(); gui.Enabled = not on end
function HUD.caption(a, b, col) cap.Visible = a ~= nil; sub.Visible = b ~= nil; if a then cap.Text = a; cap.TextColor3 = K.col(col or 0xffffff); capS.Scale = 2.2; TS:Create(capS, TweenInfo.new(0.35, Enum.EasingStyle.Back), { Scale = 1 }):Play() end; if b then sub.Text = b end end
local skipB = UI.button(top, "SKIP", "dark", nil, { AnchorPoint = Vector2.new(1, 1), Position = UDim2.new(1, -20, 1, -16), Size = UO(120, 44), ZIndex = 85, Visible = false })
local skipped = false; skipB.Activated:Connect(function() skipped = true end)
-- plays shots one after another: {time, function(progress, camera), title, subtitle, color}
function HUD.cut(shots, done)
	if HUD.cutting then if done then done() end return end
	HUD.cutting = true; HUD.close(); toasts.Visible = false; HUD.bars(true); skipped = false; skipB.Visible = true
	local cam = workspace.CurrentCamera; local ty = cam.CameraType; cam.CameraType = Enum.CameraType.Scriptable
	for _, s in shots do
		if skipped then break end
		HUD.caption(s[3], s[4], s[5]); if s[3] then Snd.play("big") end
		local t = 0
		while t < s[1] and not skipped do s[2](t / s[1], cam); t += task.wait() end
	end
	HUD.caption(nil); skipB.Visible = false; HUD.bars(false); cam.CameraType = Enum.CameraType.Custom; HUD.cutting = false; toasts.Visible = true
	if done then done() end
end
-- quick black screen when you travel
local black = N("Frame", over, { Size = UD(1, 1), bg = 0x1a0b2b, BackgroundTransparency = 1, ZIndex = 100 }); local blackT = UI.text(black, "", 30, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UD(0.5, 0.5), Font = UI.BIG, col = 0xffe23b, TextTransparency = 1 })
function HUD.fade(txt, fn)
	if HUD.fading then return end; HUD.fading = true
	blackT.Text = txt or ""; TS:Create(black, TweenInfo.new(0.22), { BackgroundTransparency = 0 }):Play(); TS:Create(blackT, TweenInfo.new(0.22), { TextTransparency = 0 }):Play(); task.wait(0.25)
	fn(); task.wait(0.25)
	TS:Create(black, TweenInfo.new(0.3), { BackgroundTransparency = 1 }):Play(); TS:Create(blackT, TweenInfo.new(0.2), { TextTransparency = 1 }):Play(); HUD.fading = false
end
-- mustard in your eyes
local must = N("Frame", top, { Size = UD(1, 1), Visible = false, ZIndex = 40 }); for i = 1, 16 do local s = 160 + (i * 73) % 260; UI.round(N("Frame", must, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UD((i * 0.377) % 1, (i * 0.619) % 1), Size = UO(s, s * 0.9), bg = i % 3 == 0 and 0xffd84a or 0xf0b81a, ZIndex = 40 }), 1) end
function HUD.mustard() must.Visible = true; Snd.play("squirt"); task.delay(2.5, function() must.Visible = false end) end
function HUD.step(dt)
	HUD.coins(dt)
	for _, s in HUD.spin do s.t += dt; if s.o then G.animate(s.o, s.t, CFrame.Angles(0, s.t * (s.sp or 1.4), 0)) end; if s.ray and s.ray.Parent then s.ray.Rotation = s.t * 22 end end
	for i = #conf, 1, -1 do local c = conf[i]; c.t += dt; c.y += c.vy * dt; c.x += c.vx * dt; c.f.Position = UO(c.x, c.y); c.f.Rotation = c.r * c.t; if c.y > HUD.h + 40 then c.f:Destroy(); table.remove(conf, i) end end
end
function HUD.ips() local S = C.S; if S then ipsT.Text = "+" .. R.fmt(R.ips(S, C.X())) .. " every second" end end
return HUD
