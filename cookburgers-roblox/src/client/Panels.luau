--!nocheck
-- Every window in the game
local RS = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local TS = game:GetService("TweenService")
local Market = game:GetService("MarketplaceService")
local Sh = RS.Shared
local D, K, G, R, W, Char, Cfg = require(Sh.Data), require(Sh.Build), require(Sh.Burger), require(Sh.Rules), require(Sh.World), require(Sh.Char), require(Sh.Config)
local UI, Snd, C, HUD, H, St = require(script.Parent.UI), require(script.Parent.Sound), require(script.Parent.State), require(script.Parent.Hud), require(script.Parent.People), require(script.Parent.Stage)
local N, UD, UO, T, B = UI.new, UDim2.fromScale, UDim2.fromOffset, UI.text, UI.button
local fmt = R.fmt
local P = {}
local function name(it) return (it.mut and D.MID[it.mut].n .. " " or "") .. D.BID[it.id].n end
local function hex(c) return string.format("#%06x", c) end
local LEFT = Enum.TextXAlignment.Left
-- a card with a 3D burger on it
local function cell(parent, it, opt)
	opt = opt or {}
	local rr = D.RAR[D.BID[it.id].r]
	local c = N("TextButton", parent, { Text = "", AutoButtonColor = false, Size = UO(112, 132) }); c.BackgroundTransparency = 0; c.BackgroundColor3 = K.col(rr.col):Lerp(Color3.new(1, 1, 1), 0.45); UI.round(c, 14); UI.line(c, opt.sel and 5 or 3, opt.sel and 0x2f9a2a or nil); UI.squish(c)
	if opt.dark then local v = UI.burger(c, it.id, nil, { Size = UDim2.new(1, -8, 0, 82), Position = UO(4, 2), ImageColor3 = Color3.new(0, 0, 0), ImageTransparency = 0.25 }) else UI.burger(c, it.id, it.mut, { Size = UDim2.new(1, -8, 0, 82), Position = UO(4, 2) }, { layers = it.layers, stage = it.stage }) end
	T(c, opt.txt or name(it), 14, { Position = UDim2.new(0, 4, 0, 82), Size = UDim2.new(1, -8, 0, 28), TextScaled = true })
	T(c, opt.sub or string.rep("★", it.lv or 1), 15, { Position = UDim2.new(0, 4, 0, 111), Size = UDim2.new(1, -8, 0, 18), Font = UI.BIG, col = opt.subc or 0xe08a14, TextScaled = true })
	return c
end
local function grid(body, w, h, gap) local f = UI.auto(body); UI.grid(f, w, h, gap); return f end
local function info(body, txt, size, col) return T(body, txt, size or 18, { AutomaticSize = Enum.AutomaticSize.Y, Size = UDim2.new(1, 0, 0, 0), col = col }) end
local function bar(body, f, h) local o = UI.round(N("Frame", body, { Size = UDim2.new(1, 0, 0, h or 18), bg = 0xd8c8b0 }), 1); UI.line(o, 2); local i = UI.round(N("Frame", o, { Size = UD(math.clamp(f, 0.001, 1), 1) }), 1); UI.grad(i, "go"); return o end
local function price(p) return p <= 0 and "FREE" or fmt(p) end
-- a row: picture left, words, button right
local function row(body, h, ttl, sub, btn, tone, fn, pic)
	local f = UI.box(body, h or 84)
	local x = 12
	if pic then local v = N("Frame", f, { Size = UO(h and h - 8 or 76, h and h - 8 or 76), Position = UO(6, 4) }); pic(v); x = (h or 84) + 6 end
	T(f, ttl, 21, { Position = UO(x, 8), Size = UDim2.new(1, -x - 170, 0, 26), TextXAlignment = LEFT, Font = UI.BIG, TextScaled = true }); 
	T(f, sub or "", 16, { Position = UO(x, 36), Size = UDim2.new(1, -x - 170, 1, -40), TextXAlignment = LEFT, TextYAlignment = Enum.TextYAlignment.Top, col = 0x5a4870 })
	if btn then B(f, btn, tone or "go", fn, { AnchorPoint = Vector2.new(1, 0.5), Position = UDim2.new(1, -12, 0.5, 0), Size = UO(146, 46) }) end
	return f
end
local function act(...) local a = { ... }; return function() C.bg(table.unpack(a)) end end

-- ================= SHELF =================
local sel = {}
HUD.def("shelf", { title = function() return "SHELF  " .. #C.S.shelf .. "/" .. R.shelfCap(C.S) end, tone = "red", w = 820, h = 600, closed = function() sel = {} end, draw = function(body)
	local S, x = C.S, C.X()
	for i = #sel, 1, -1 do if not R.byK(S, sel[i]) then table.remove(sel, i) end end
	local a, b = sel[1] and R.byK(S, sel[1]), sel[2] and R.byK(S, sel[2])
	local f = UI.box(body, 96, { bg = 0xffe8b0 })
	if a and b then
		local kind = R.mergeKind(a, b); T(f, name(a) .. "  +  " .. name(b), 21, { Position = UO(12, 8), Size = UDim2.new(1, -24, 0, 26), Font = UI.BIG })
		B(f, kind and "MERGE" or "DOESN'T MIX", kind and "go" or "off", function() if kind and C.act("merge", a.k, b.k) then sel = {} end end, { Position = UDim2.new(0.5, -170, 0, 40), Size = UO(210, 46), ts = 24 }); B(f, "CLEAR", "white", function() sel = {}; HUD.redraw(true) end, { Position = UDim2.new(0.5, 56, 0, 40), Size = UO(110, 46) })
	elseif a then
		T(f, name(a) .. "   +" .. fmt(R.inc(a, x) * R.rb(S)) .. " every second", 21, { Position = UO(12, 8), Size = UDim2.new(1, -24, 0, 26), Font = UI.BIG, TextScaled = true })
		if a.id == "eternal" then B(f, ((a.layers or 1) >= 10 and "ASCEND  " or "ADD LAYER  ") .. fmt(R.eternalCost(a)), S.coins >= R.eternalCost(a) and "purple" or "off", act("eternalUp", a.k), { Position = UDim2.new(0.5, -200, 0, 40), Size = UO(240, 46), ts = 22 }) else T(f, "Pick a second burger to merge", 17, { Position = UO(12, 48), Size = UDim2.new(0.5, 0, 0, 30), TextXAlignment = LEFT }) end
		B(f, "SELL  " .. fmt(R.sellValue(S, a, x)), "red", function() local function go() C.bg("sell", a.k); sel = {} end; if R.isRare(a) or a.lv >= 3 then HUD.ask("Really sell your " .. name(a) .. "?", function(y) if y then go() end end, "SELL", "KEEP") else go() end end, { Position = UDim2.new(1, -200, 0, 40), Size = UO(186, 46), ts = 22 })
	else T(f, "Tap 2 burgers to merge them. Same burger + same stars = level up. Some different ones make SECRET burgers!", 18, { Position = UO(12, 8), Size = UDim2.new(1, -240, 1, -16), TextXAlignment = LEFT }); B(f, "MERGE ALL", "go", act("mergeAll"), { AnchorPoint = Vector2.new(1, 0.5), Position = UDim2.new(1, -14, 0.5, 0), Size = UO(190, 52), ts = 26 }) end
	local g = grid(body, 112, 132, 10)
	for i, it in S.shelf do local c = cell(g, it, { sel = table.find(sel, it.k) ~= nil, sub = string.rep("★", it.lv) .. " +" .. fmt(R.inc(it, x) * R.rb(S)) }); c.LayoutOrder = i; c.Activated:Connect(function() local q = table.find(sel, it.k); if q then table.remove(sel, q) else if #sel >= 2 then sel = {} end; table.insert(sel, it.k) end; Snd.play("tab"); HUD.redraw(true) end) end
	for i = #S.shelf + 1, R.shelfCap(S) do local e = UI.line(UI.round(N("Frame", g, { bg = 0xeadcc0, LayoutOrder = i }), 14), 2, 0xc8b490); T(e, "EMPTY", 16, { Size = UD(1, 1), col = 0xb8a480 }) end
	if #S.shelf == 0 then info(body, "Nothing on your shelf. Roll the dice, catch ingredients, boil a burger!") end
end })

-- ================= RECIPES + POT + BAG =================
local function recipeCard(body, id, cook)
	local S, b = C.S, D.BID[id]; local rr = D.RAR[b.r]; local ok = R.canCook(S, id)
	local f = UI.box(body, 124); f.BackgroundColor3 = K.col(rr.col):Lerp(Color3.new(1, 1, 1), 0.6)
	UI.burger(f, id, nil, { Size = UO(112, 112), Position = UO(6, 6) })
	T(f, b.n, 22, { Position = UO(124, 6), Size = UDim2.new(1, -290, 0, 26), Font = UI.BIG, TextXAlignment = LEFT, TextScaled = true })
	T(f, string.upper(rr.name) .. "   +" .. fmt(rr.inc * R.rb(S)) .. " every second", 15, { Position = UO(124, 31), Size = UDim2.new(1, -290, 0, 20), TextXAlignment = LEFT, col = 0x5a4870 })
	local have = table.clone(S.bag)
	for i, g in b.ing do local got = (have[g] or 0) > 0; if got then have[g] -= 1 end; local q = N("TextButton", f, { Text = "", Size = UO(62, 64), Position = UO(124 + (i - 1) * 68, 54) }); q.BackgroundTransparency = 0; q.BackgroundColor3 = K.col(got and 0x8ae07a or C.track == g and 0xffe23b or 0xc4b4e4); UI.round(q, 10); UI.line(q, 2.5, got and 0x2f9a2a or nil); UI.ing(q, g, { Size = UDim2.new(1, 0, 0, 48) }); T(q, D.ING[g].n, 12, { Position = UO(2, 46), Size = UDim2.new(1, -4, 0, 16), TextScaled = true }); q.Activated:Connect(function() C.track = C.track ~= g and g or nil; Snd.play("tab"); HUD.redraw(true); if C.track then HUD.toast("The arrow now hunts " .. D.ING[g].n .. " (" .. D.ZONES[(D.ING[g].z or 0) + 1].n .. ")", 0xffe23b) end end) end
	if cook then B(f, ok and "BOIL" or "NEED MORE", ok and "go" or "off", function() if ok then HUD.close(); C.bg("boil", id) end end, { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -12, 0, 14), Size = UO(146, 52), ts = 26 }) elseif ok then T(f, "READY! Go to the POT", 18, { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -12, 0, 14), Size = UO(146, 50), Font = UI.BIG, col = 0x2f9a2a }) end
	B(f, "THROW AWAY", "white", function() HUD.ask("Throw away the " .. b.n .. " recipe?", function(y) if y then C.bg("tossRecipe", id) end end, "THROW IT", "KEEP") end, { AnchorPoint = Vector2.new(1, 1), Position = UDim2.new(1, -12, 1, -10), Size = UO(146, 32), ts = 15 })
end
local function recipes(cook) return function(body)
	local S = C.S
	for _, id in S.recipes do recipeCard(body, id, cook) end
	if #S.recipes == 0 then info(body, "No recipes yet. Go to your DICE and press ROLL!", 22) end
	local ready, have = R.eternalReady(S)
	if have > 0 or S.cores > 0 or S.eternals > 0 then row(body, 92, "THE ETERNAL STACK", "Needs all " .. #D.ETERNAL_NEEDS .. " eternal burgers at 5 stars (" .. have .. "/" .. #D.ETERNAL_NEEDS .. "), 1 Eternal Core (" .. S.cores .. ") and the Rainbow Pot", ready and cook and "MAKE IT" or nil, "purple", function() HUD.ask("This uses up those burgers. Make the ETERNAL STACK?", function(y) if y then HUD.close(); C.bg("boil", "eternal") end end) end, function(v) UI.burger(v, "eternal", nil, {}, { layers = 6 }) end) end
	info(body, "Tap an ingredient and the yellow arrow only hunts that one. You can hold 4 recipes.", 16, 0x5a4870)
end end
HUD.def("recipes", { title = function() return "RECIPES  " .. #C.S.recipes .. "/4" end, tone = "gold", draw = recipes(false) })
HUD.def("pot", { title = "WHAT ARE WE BOILING?", tone = "gold", draw = recipes(true) })
HUD.def("bag", { title = function() return "BAG  " .. R.bagCount(C.S) .. "/" .. R.bagCap(C.S) end, tone = "teal", draw = function(body)
	local S = C.S
	B(body, "SELL EVERYTHING I DON'T NEED", "gold", act("sellBag"), { Size = UO(380, 48), ts = 22 })
	local g = grid(body, 150, 158, 10); local any
	for o, i in D.INGO do local n = S.bag[i]; if n then any = true
		local c = UI.box(g, 10, { LayoutOrder = o, bg = 0xd4c8ee }); UI.ing(c, i, { Size = UDim2.new(1, 0, 0, 82) }); T(c, D.ING[i].n .. " x" .. n, 16, { Position = UO(4, 80), Size = UDim2.new(1, -8, 0, 22), Font = UI.BIG, TextScaled = true })
		B(c, "SELL " .. fmt(R.ingValue(S, i)), "gold", act("ing", i, 1, true), { Position = UO(6, 106), Size = UDim2.new(1, -52, 0, 40), ts = 16 }); B(c, "X", "red", act("ing", i, 1, false), { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -6, 0, 106), Size = UO(36, 40), ts = 18 }) end end
	if S.cores > 0 then info(body, "Eternal Cores: " .. S.cores, 20, 0x9a34d8) end
	if not any then info(body, "Your bag is empty. Go through the ZONES portal and catch some runners!", 22) end
end })

-- ================= SHOP =================
local function gearList(body, list, kind, sub, pic) local S = C.S; for _, it in list do local on, own = S[kind] == it.id, S.owned[it.id]; row(body, 88, it.n, sub(it), on and "USING" or own and "USE" or fmt(it.price), on and "off" or own and "blue" or S.coins >= it.price and "go" or "off", act("buy", kind, it.id), pic and function(v) pic(v, it) end) end end
local function model(v, name2, build, dist) local o = K.obj(name2); build(function(kind, x, y, z, a, b, c, col, opt, rot) K.add(o, kind, Vector3.new(a, b, c), CFrame.new(x, y, z) * (rot or CFrame.new()), col, opt) end); UI.view(v, o, CFrame.lookAt(Vector3.new(0, 1.4, dist or 6), Vector3.new()), nil, 26) end
local function robux(body)
	local S, any = C.S, false
	for _, g in Cfg.Passes do if g.id > 0 then any = true; row(body, 84, g.n, g.info, S.pass and S.pass[g.key] and "OWNED" or g.robux .. " ROBUX", S.pass and S.pass[g.key] and "off" or "go", function() if not (S.pass and S.pass[g.key]) then Market:PromptGamePassPurchase(C.me, g.id) end end, function(v) UI.icon(v, "robux") end) end end
	for _, g in Cfg.Products do if g.id > 0 and not (g.mins and C.noPacks) then any = true; row(body, 84, g.n, g.mins and "+" .. fmt(R.luckBase(S, C.X()) * g.mins) .. " coins" or g.info, g.robux .. " ROBUX", "go", function() Market:PromptProductPurchase(C.me, g.id) end, function(v) UI.icon(v, g.mins and "coin" or "luck") end) end end
	if not any then info(body, "Nothing here yet.", 22) end
end
HUD.def("shop", { title = "SHOP", tone = "go", w = 820, h = 600, tabs = { "UPGRADES", "POTS", "DICE", "NETS", "KITCHEN", "EMOTES", "REBIRTH", "ROBUX" }, draw = function(body, tab)
	local S = C.S
	if tab == "UPGRADES" then
		for _, u in D.UPGS do local l, mx = S.upg[u.id], S.upg[u.id] >= u.max; local c = R.upgCost(S, u.id)
			local now = u.id == "shelf" and R.shelfCap(S) .. " burgers fit" or u.id == "bag" and R.bagCap(S) .. " ingredients fit" or u.id == "boots" and "+" .. l * 8 .. "% speed" or string.format("%.1f seconds a burger", R.boilTime(S))
			local f = row(body, 92, u.n, now .. "  (level " .. l .. " of " .. u.max .. ")", mx and "MAX" or fmt(c), (mx or S.coins < c) and "off" or "go", act("buy", "upg", u.id), function(v) UI.icon(v, ({ shelf = "shelf", bag = "bag", boots = "boots", boil = "recipes" })[u.id]) end)
		end
		row(body, 92, "Jetpack", "Hold JUMP to fly around the plaza and your kitchen", S.jetpack and (C.me:GetAttribute("Jet") and "TAKE OFF" or "WEAR") or fmt(25000), S.jetpack and "blue" or S.coins >= 25000 and "go" or "off", function() if S.jetpack then C.bg("jet", not C.me:GetAttribute("Jet")); task.delay(0.4, HUD.redraw, true) else C.bg("buy", "jet") end end, function(v) model(v, "jet", function(p) for _, s in { -1, 1 } do p("cyl", s * 0.55, 0, 0, 0.9, 1.7, 0, 0xb8c4d0, { refl = 0.2 }); p("ball", s * 0.55, 0.85, 0, 0.9, 0.9, 0.9, 0xe0263f); p("cone", s * 0.55, -1.3, 0, 0.6, 1, 0.6, 0xff9a1a, { mat = Enum.Material.Neon }, CFrame.Angles(math.pi, 0, 0)) end end) end)
	elseif tab == "POTS" then gearList(body, D.POTS, "pot", function(i) return i.info end, function(v, i) model(v, "pot", function(p) p("ball", 0, -0.2, 0, 2, 1.5, 2, i.col); p("ring", 0, 0.4, 0, 2.2, 1, 2.2, i.col, { refl = 0.2 }); p("cyl", 0, 0.35, 0, 1.7, 0.1, 0, 0xe8902a); for _, s in { -1, 1 } do p("ring", s * 1.1, 0, 0, 0.7, 0.6, 0.7, 0x3a3a44, nil, CFrame.Angles(math.pi / 2, 0, 0)) end end) end)
	elseif tab == "DICE" then gearList(body, D.DICE, "dice", function(i) return "x" .. i.boost .. " luck for rare recipes. " .. i.cd .. " seconds between rolls" end, function(v, i) model(v, "die", function(p) UI.die(p, 0, 0, 0, 1.7, i.col) end) end)
	elseif tab == "NETS" then gearList(body, D.NETS, "net", function(i) return "Reach " .. i.range .. (i.power > 1 and ", catches " .. i.power .. " at once" or "") .. (i.slow > 0 and ", a miss slows them" or "") .. (i.swing < 0.3 and ", fast swing" or "") end, function(v, i) local m = Char.dress(Char.skeleton(true), S.look); Char.hold(m, "net", i.id); Char.still(m, Char.pose({ hold = true, speed = 0, phase = 0 }, 1), CFrame.new(0, 0, 0) * CFrame.Angles(0, 2.6, 0)); UI.view(v, m, CFrame.lookAt(Vector3.new(0, 1.5, 15), Vector3.new(0, 0.5, 0)), nil, 30) end)
	elseif tab == "KITCHEN" then
		info(body, "COLORS", 24); local g = grid(body, 118, 96, 10)
		for i, c in D.BASE_COLS do if not c.ev or R.event(os.time()) then local own = S.baseOwn[c.id]; local b = N("TextButton", g, { Text = "", LayoutOrder = i }); b.BackgroundTransparency = 0; b.BackgroundColor3 = K.col(c.deck); UI.round(b, 12); UI.line(b, S.baseCol == c.id and 5 or 3, S.baseCol == c.id and 0x2f9a2a or nil); UI.round(N("Frame", b, { Size = UDim2.new(1, -16, 0, 22), Position = UO(8, 8), bg = c.aw }), 8); T(b, c.n, 18, { Position = UO(0, 34), Font = UI.BIG, col = 0xffffff, out = 2 }); T(b, S.baseCol == c.id and "USING" or own and "USE" or price(c.price), 17, { Position = UO(0, 62), Font = UI.BIG, col = 0xffe23b, out = 2 }); b.Activated:Connect(function() Snd.play("click"); C.bg("buy", "base", c.id) end) end end
		info(body, "DECORATIONS", 24); for _, d in D.DECOR do if not d.ev or R.event(os.time()) then local own, on = S.decor[d.id], S.decorOn[d.id]; row(body, 62, d.n, d.ev and "Christmas 2026 only" or "Goes right on your kitchen", own and (on and "HIDE" or "SHOW") or price(d.price), own and (on and "white" or "blue") or S.coins >= d.price and "go" or "off", act("buy", "decor", d.id)) end end
	elseif tab == "EMOTES" then
		local g = grid(body, 142, 178, 10); for i, e in D.EMOTES do if not e.ev then local own = S.emotes[e.id]; local c = UI.box(g, 10, { LayoutOrder = i }); UI.guy(c, S.look, Char.pose({ emote = e.id, emoteT = 0.9 }, 0.9), { Size = UDim2.new(1, 0, 0, 112) }); T(c, e.n, 16, { Position = UO(4, 108), Size = UDim2.new(1, -8, 0, 22), Font = UI.BIG, TextScaled = true }); B(c, own and "OWNED" or price(e.price), own and "off" or S.coins >= e.price and "go" or "off", function() if not own then C.bg("buy", "emote", e.id) end end, { Position = UO(8, 134), Size = UDim2.new(1, -16, 0, 36), ts = 17 }) end end
		info(body, "FACES", 24); local g2 = grid(body, 112, 138, 10); for i, e in D.EMOJIS do if not e.ev then local own = S.emojis[e.id]; local c = UI.box(g2, 10, { LayoutOrder = i }); UI.emoji(c, e.id, { Size = UDim2.new(1, -20, 0, 84), Position = UO(10, 4) }); B(c, own and "OWNED" or price(e.price), own and "off" or S.coins >= e.price and "go" or "off", function() if not own then C.bg("buy", "emoji", e.id) end end, { Position = UO(8, 94), Size = UDim2.new(1, -16, 0, 34), ts = 16 }) end end
	elseif tab == "REBIRTH" then
		local cost = R.rebirthCost(S); local f = UI.box(body, 176, { bg = 0xf4c8ff }); T(f, "REBIRTH " .. S.rebirths + 1, 34, { Position = UO(0, 8), Font = UI.BIG, col = 0xffffff, out = 3 }); T(f, "You start over: coins, burgers, zones and gear go away. You keep your Index, looks, emotes, pets and titles.\nYou get money x" .. string.format("%.1f", R.rb(S) + 0.5) .. " forever and 1 Rebirth Token.", 18, { Position = UO(14, 46), Size = UDim2.new(1, -28, 0, 66) }); B(f, "REBIRTH  " .. fmt(cost), S.coins >= cost and "purple" or "off", function() if S.coins >= cost then HUD.ask("Rebirth now? Your burgers, zones and gear start over.", function(y) if y then HUD.close(); C.bg("buy", "rebirth") end end, "REBIRTH", "NOT YET") end end, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 120), Size = UO(300, 48), ts = 26 })
		info(body, "REBIRTH TOKENS: " .. S.tokens, 24); for _, k in D.RB_PERKS do local own = S.perks[k.id]; row(body, 76, k.n, k.info, own and "GOT IT" or k.cost .. " TOKEN" .. (k.cost > 1 and "S" or ""), own and "off" or S.tokens >= k.cost and "purple" or "off", act("buy", "perk", k.id)) end
	else robux(body) end
end })

-- ================= ZONES =================
HUD.def("zones", { title = "WHERE TO?", tone = "blue", w = 820, h = 600, draw = function(body)
	local S = C.S; local need = R.needed(S)
	if C.place() ~= "home" then B(body, "BACK HOME", "gold", function() P.travel("home") end, { Size = UO(300, 50), ts = 26 }) end
	for i, z in D.ZONES do
		local own = S.zones[i]; local f = UI.box(body, 92); f.BackgroundColor3 = K.col(z.sky):Lerp(Color3.new(1, 1, 1), 0.35)
		T(f, z.n, 26, { Position = UO(14, 6), Size = UO(220, 32), Font = UI.BIG, TextXAlignment = LEFT, col = 0xffffff, out = 3 })
		local l, n = {}, 0; for _, g in D.INGO do local d = D.ING[g]; if (d.z or 0) == i - 1 and not d.ev and g ~= "core" then table.insert(l, g) end end
		for k, g in l do if k <= 8 then local q = N("Frame", f, { Size = UO(48, 48), Position = UO(10 + (k - 1) * 52, 38), bg = need[g] and 0xffe23b or 0x9a86c4, BackgroundTransparency = need[g] and 0 or 0.35 }); UI.round(q, 10); if need[g] then UI.line(q, 2.5, 0x2f9a2a); n += 1 end; UI.ing(q, g) end end
		if n > 0 then T(f, "You need " .. n .. " from here", 16, { Position = UO(236, 10), Size = UO(220, 24), TextXAlignment = LEFT, Font = UI.BIG, col = 0xffe23b, out = 2 }) end
		local ok = S.coins >= z.price and S.zones[i - 1]
		B(f, own and "GO" or fmt(z.price), own and "go" or ok and "gold" or "off", function() if own then P.travel("z" .. i - 1) else C.bg("buy", "zone", i) end end, { AnchorPoint = Vector2.new(1, 0.5), Position = UDim2.new(1, -14, 0.5, z.rebirth and not own and -8 or 0), Size = UO(150, 54), ts = 26 })
		if z.rebirth and not own then T(f, "needs 1 rebirth", 14, { AnchorPoint = Vector2.new(1, 1), Position = UDim2.new(1, -14, 1, -4), Size = UO(150, 18), col = 0xffffff, out = 1.5 }) end
	end
end })

-- ================= PLAYERS =================
HUD.def("players", { title = "PLAYERS HERE", tone = "purple", draw = function(body)
	for _, p in Players:GetPlayers() do local b = H.pub(p); local f = row(body, 92, p.DisplayName .. (p == C.me and "  (you)" or ""), (b.title or "") .. "   " .. fmt(b.best or 0) .. " best   " .. (b.wins or 0) .. " duel wins", nil, nil, nil, function(v) UI.guy(v, C.looks[p.UserId] or (p == C.me and C.S.look) or {}, nil) end)
		if p ~= C.me then B(f, "TRADE", "go", act("ask", p.UserId, "trade"), { AnchorPoint = Vector2.new(1, 0.5), Position = UDim2.new(1, -134, 0.5, 0), Size = UO(110, 46) }); B(f, "DUEL", "red", act("ask", p.UserId, "duel"), { AnchorPoint = Vector2.new(1, 0.5), Position = UDim2.new(1, -12, 0.5, 0), Size = UO(110, 46) }) end end
	if #Players:GetPlayers() == 1 then info(body, "You are the only one here right now. Invite somebody!", 20) end
	if St.duels and #St.duels > 0 then info(body, "LIVE DUELS", 24); for _, d in St.duels do row(body, 64, d.a .. " vs " .. d.b, d.s[1] .. " - " .. d.s[2], "WATCH", "red", function() HUD.close(); C.bg("watch", d.id) end) end end
end })
local who
function P.near(p) who = p; HUD.open("one") end
HUD.def("one", { title = function() return who.DisplayName end, tone = "purple", w = 560, h = 420, draw = function(body)
	if not who.Parent then return end
	local b = H.pub(who); local f = UI.box(body, 210, { bg = 0xe8dcff }); UI.guy(f, C.looks[who.UserId] or {}, Char.pose({ emote = "wave", emoteT = 0.8 }, 1), { Size = UO(190, 200) }); T(f, (b.title or "") .. "\nBest: " .. fmt(b.best or 0) .. " coins\nRebirths: " .. (b.reb or 0) .. "\nDuel wins: " .. (b.wins or 0) .. "\nBurgers: " .. #(b.shelf or {}), 21, { Position = UO(200, 14), Size = UDim2.new(1, -214, 1, -28), TextXAlignment = LEFT })
	local g = UI.auto(body); UI.list(g, 12, { FillDirection = Enum.FillDirection.Horizontal }); B(g, "TRADE", "go", function() C.bg("ask", who.UserId, "trade"); HUD.close() end, { Size = UO(200, 58), ts = 28 }); B(g, "DUEL", "red", function() C.bg("ask", who.UserId, "duel"); HUD.close() end, { Size = UO(200, 58), ts = 28 })
end })

-- ================= INDEX =================
local RN = { C = "COMMON", R = "RARE", E = "EPIC", L = "LEGENDARY", M = "MYTHIC", A = "ANCIENT" }
local big
HUD.def("index", { title = function() local n = 0; for _ in C.S.book do n += 1 end; return "INDEX  " .. n .. "/" .. #D.B end, tone = "pink", w = 840, h = 610, tabs = function() local l = {}; for _, r in D.RORDER do if r ~= "S" and r ~= "X" then table.insert(l, string.upper(D.RAR[r].name)) end end; table.insert(l, "SECRET"); table.insert(l, "CHRISTMAS"); table.insert(l, "MUTATIONS"); table.insert(l, "WEATHER"); return l end, draw = function(body, tab)
	local S = C.S
	if tab == "MUTATIONS" then for _, m in D.MUTS do local w = D.find(D.WEATHER, m.w); row(body, 104, m.n .. "   x" .. m.x .. " money", w and "Way more likely in " .. w.n or m.ev and "Christmas 2026 only" or "Comes from special pots", nil, nil, nil, function(v) UI.burger(v, "classic", m.id) end) end return end
	if tab == "WEATHER" then for _, w in D.WEATHER do local t = 0; for _, z in D.WEATHER do t += z.w end; row(body, 72, w.n, "Makes " .. D.MID[w.mut].n .. " burgers likely. " .. string.format("%.1f", w.w / t * 100) .. "% of all weather", nil, nil, nil, function(v) UI.burger(v, "classic", w.mut) end) end return end
	local g = grid(body, 112, 132, 10); local x = C.X(); local day = R.botd(x.now)
	for i, b in D.B do
		local sec, ev = b.look.secret, b.look.ev; local show = tab == "SECRET" and (sec or b.look.eternal) or tab == "CHRISTMAS" and ev or not sec and not ev and not b.look.eternal and string.upper(D.RAR[b.r].name) == tab
		if show then local own = S.book[b.id]; local c = cell(g, { id = b.id, lv = 1 }, { dark = not own, txt = (own or not sec) and b.n or "???", sub = day[b.id] and "x3 TODAY" or "+" .. fmt(D.RAR[b.r].inc), subc = day[b.id] and 0xd8101a or nil }); c.LayoutOrder = i; c.Activated:Connect(function() if own or not sec then big = b.id; HUD.open("burger") else HUD.toast("Secret! Merge two different burgers to find it") end end) end
	end
end })
HUD.def("burger", { title = function() return string.upper(D.BID[big].n) end, tone = "pink", w = 640, h = 560, closed = function() for i = #HUD.spin, 1, -1 do if HUD.spin[i].bk then table.remove(HUD.spin, i) end end end, draw = function(body)
	local b = D.BID[big]; local rr = D.RAR[b.r]; local f = UI.box(body, 250); f.BackgroundColor3 = K.col(rr.col):Lerp(Color3.new(1, 1, 1), 0.5)
	for i = #HUD.spin, 1, -1 do if HUD.spin[i].bk then table.remove(HUD.spin, i) end end
	local _, o = UI.burger(f, big, nil, { Size = UD(1, 1) }, { full = true, layers = 8 }); table.insert(HUD.spin, { o = o, t = 0, bk = true })
	info(body, "<b>" .. string.upper(rr.name) .. "</b>   makes " .. fmt(rr.inc) .. " every second at 1 star", 21)
	local g = UI.auto(body); UI.list(g, 10, { FillDirection = Enum.FillDirection.Horizontal })
	for _, i in b.ing or {} do if D.ING[i] then local q = UI.box(g, 100, { Size = UO(118, 104), bg = 0xd4c8ee }); UI.ing(q, i, { Size = UDim2.new(1, 0, 0, 74) }); T(q, D.ING[i].n .. "\n" .. (D.ING[i].ev and "Christmas" or D.ZONES[(D.ING[i].z or 0) + 1].n), 13, { Position = UO(2, 70), Size = UDim2.new(1, -4, 0, 32) }) end end
	B(body, "BACK", "white", function() HUD.close(); HUD.open("index") end)
end })

-- ================= DAILY =================
HUD.def("daily", { title = "DAILY", tone = "teal", w = 840, tabs = { "REWARDS", "QUESTS", "BURGERS OF THE DAY" }, draw = function(body, tab)
	local S, x = C.S, C.X(); local left = 86400 - x.now % 86400
	if tab == "REWARDS" then
		local ready = R.dailyReady(S, x.now); local st = S.daily.streak; if ready and S.daily.last ~= R.day(x.now) - 1 then st = 0 end; local today = ready and st % 7 + 1 or (st - 1) % 7 + 1
		local g = grid(body, 104, 140, 8)
		for i, d in D.DAILY do local got = i < today or i == today and not ready; local c = UI.box(g, 10, { LayoutOrder = i, bg = i == today and 0xffe23b or got and 0xb8f0a8 or 0xffffff }); T(c, "DAY " .. i, 17, { Position = UO(0, 4), Font = UI.BIG }); UI.icon(c, d.crate and "daily" or "coin", { Size = UO(74, 74), Position = UO(15, 26) }); T(c, d.k and fmt(R.luckBase(S, x) * d.k) or d.n .. (d.pet and " + PET" or ""), 13, { Position = UO(4, 98), Size = UDim2.new(1, -8, 0, 36), Font = UI.BIG }); if got then T(c, "GOT IT", 24, { Position = UO(0, 48), Font = UI.BIG, col = 0x2f9a2a, out = false, Rotation = -14 }) end end
		B(body, ready and "OPEN TODAY'S GIFT" or "NEXT ONE IN " .. R.time(left), ready and "go" or "off", function() if not ready then return end; local r = C.act("daily"); if r then if r.coins then HUD.coinPop(); HUD.toast("+" .. fmt(r.coins) .. " coins!", 0xffe23b) end; if r.pet then HUD.toast("New pet: " .. r.pet .. "! Put it on in LOOK", 0x7affc8, 5) end; if r.crateI then P.crate(r.crateI, true) end end end, { Size = UO(360, 58), ts = 26 })
	elseif tab == "QUESTS" then
		for i, q in R.quests(S, x.now) do local Qd = D.find(D.QUESTS, q.id); local goal = q.need * (Qd.min and 60 or 1); local f = UI.box(body, 92); T(f, (string.gsub(Qd.n, "{n}", tostring(q.need))), 21, { Position = UO(14, 8), Size = UDim2.new(1, -200, 0, 28), Font = UI.BIG, TextXAlignment = LEFT }); local b = bar(f, q.have / goal, 22); b.Position = UO(14, 44); b.Size = UDim2.new(1, -210, 0, 22); T(b, Qd.min and math.floor(q.have / 60) .. "/" .. q.need or q.have .. "/" .. q.need, 15, { Size = UD(1, 1), Font = UI.BIG, col = 0xffffff, out = 1.5 }); T(f, "+" .. fmt(R.luckBase(S, x) * Qd.k * q.lv), 15, { Position = UO(14, 68), Size = UO(300, 20), TextXAlignment = LEFT, col = 0xb87a10 }); B(f, q.done and "DONE" or q.ready and "CLAIM" or "NOT YET", q.ready and not q.done and "go" or "off", function() if q.ready and not q.done then local r = C.act("claimQuest", i); if r then HUD.coinPop(); HUD.toast("+" .. fmt(r.coins) .. " coins!", 0xffe23b); if r.all then HUD.toast("All 3 quests done: free GOLDEN CRATE!", 0xffd21f, 4); P.crate(2, true) end end end end, { AnchorPoint = Vector2.new(1, 0.5), Position = UDim2.new(1, -14, 0.5, 0), Size = UO(150, 50), ts = 22 }) end
		info(body, "Finish all 3 for a free GOLDEN CRATE. New quests in " .. R.time(left), 18)
	else info(body, "These make x3 money today:", 22); local g = grid(body, 126, 140, 12); for _, id in R.botd(x.now).list do cell(g, { id = id, lv = 1 }, { sub = "x3 MONEY", subc = 0xd8101a }) end; info(body, "New ones in " .. R.time(left), 18) end
end })

-- ================= LUCK: wheel, burger machine, crates =================
local spinning = false
local function got(r) if r and r.it then HUD.card({ it = r.it, new = r.new, sold = r.sold, head = r.why }) end end
local function mini(parent, id, mut, s) local rr = D.RAR[D.BID[id].r]; local c = N("Frame", parent, { Size = UO(s, s) }); c.BackgroundTransparency = 0; c.BackgroundColor3 = K.col(rr.col); UI.round(c, 12); UI.line(c, 3); UI.burger(c, id, mut); return c end
function P.crate(i, free)
	if spinning then return end; spinning = true
	local r = C.act("crate", i, free); if not r then spinning = false return end
	local c = D.CRATES[i]
	local f = N("Frame", HUD.top, { Size = UD(1, 1), bg = 0x12061f, BackgroundTransparency = 0.2, ZIndex = 65, Active = true })
	T(f, c.n, 48, { Position = UD(0, 0.1), Font = UI.BIG, col = c.col, out = 4, ZIndex = 66 })
	local w = N("Frame", f, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UD(0.5, 0.48), Size = UO(math.min(900, HUD.w - 40), 176), bg = 0x2f1a52, ClipsDescendants = true, ZIndex = 66 }); UI.round(w, 20); UI.line(w, 6, c.col)
	local st = N("Frame", w, { Size = UO(#r.strip * 158, 150), Position = UO(0, 13), ZIndex = 66 })
	for n, q in r.strip do mini(st, q.id, q.mut, 148).Position = UO((n - 1) * 158 + 5, 1) end
	N("Frame", w, { AnchorPoint = Vector2.new(0.5, 0), Position = UD(0.5, 0), Size = UDim2.new(0, 7, 1, 0), bg = 0xffffff, ZIndex = 68 })
	local mid = math.min(900, HUD.w - 40) / 2; local target = -((r.win - 1) * 158 + 79) + mid + math.random(-50, 50)
	local t, last = 0, 0
	while t < 5 do t += task.wait(); local u = math.min(1, t / 5); local e = 1 - (1 - u) ^ 3.4; local px = target * e + mid * (1 - e) * 0; st.Position = UO(px, 13); local at = math.floor((mid - px) / 158); if at ~= last then last = at; Snd.play("reel", 0.8, 0.9 + u * 0.4) end end
	Snd.play("win"); task.wait(0.6); f:Destroy(); spinning = false; got(r); HUD.redraw(true)
end
HUD.freecrate = function(i) P.crate(i, true) end
HUD.def("luck", { title = "LUCK", tone = "red", w = 860, h = 620, tabs = { "WHEEL", "BURGER MACHINE", "CRATES" }, draw = function(body, tab)
	local S, x = C.S, C.X(); local base = R.luckBase(S, x)
	if tab == "WHEEL" then
		local segs = R.wheel(S, x); local free = S.wheel ~= R.day(x.now); local tw = 0; for _, s in segs do tw += s.w end
		local f = N("Frame", body, { Size = UDim2.new(1, 0, 0, 404) })
		local wh = N("Frame", f, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.new(0, 210, 0.5, 0), Size = UO(380, 380), bg = 0x2f1a52 }); UI.round(wh, 1); UI.line(wh, 8, 0xffc23a)
		-- the wheel: thin strips around the middle, one color per prize
		for k = 0, 95 do local s = segs[math.floor(k / 12) + 1]; local a = (k + 0.5) / 96 * 360; local st = N("Frame", wh, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.new(0.5, math.sin(math.rad(a)) * 92, 0.5, -math.cos(math.rad(a)) * 92), Size = UO(14, 184), Rotation = a, bg = s.c }); end
		for i, s in segs do local a = (i - 0.5) / 8 * 360; local h = N("Frame", wh, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.new(0.5, math.sin(math.rad(a)) * 122, 0.5, -math.cos(math.rad(a)) * 122), Size = UO(120, 44), Rotation = a, ZIndex = 3 }); T(h, s.n, 19, { Size = UD(1, 1), Font = UI.BIG, col = 0xffffff, out = 2.5, TextScaled = true, ZIndex = 3 }) end
		local hub = UI.line(UI.round(N("Frame", wh, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UD(0.5, 0.5), Size = UO(74, 74), bg = 0xffc23a, ZIndex = 4 }), 1), 5)
		local ptr = T(f, "▼", 54, { AnchorPoint = Vector2.new(0.5, 0), Position = UO(210, -18), Size = UO(60, 60), col = 0xff2a3a, out = 4, ZIndex = 6 })
		local rt = N("Frame", f, { Position = UO(424, 0), Size = UDim2.new(1, -430, 1, 0) }); UI.list(rt, 5)
		B(rt, free and "SPIN FREE" or "SPIN  " .. fmt(base * 8), (free or S.coins >= base * 8) and "go" or "off", function()
			if spinning then return end; spinning = true
			local r = C.act("wheel"); if not r then spinning = false return end
			local goal = 360 * 6 - (r.i - 0.5) / 8 * 360; local t, last = 0, 0
			while t < 5.2 and wh.Parent do t += task.wait(); local u = math.min(1, t / 5.2); wh.Rotation = goal * (1 - (1 - u) ^ 3); local n = math.floor(wh.Rotation / 45); if n ~= last then last = n; Snd.play("tock") end end
			spinning = false; local s = r.segs[r.i]; Snd.play("win"); HUD.toast(s.n .. "!", 0xffe23b, 3.5); if s.coins then HUD.coinPop(); if s.jack then HUD.confetti(120) end elseif r.crate then P.crate(r.crate, true) elseif r.r then got(r.r) end; HUD.redraw(true)
		end, { Size = UO(280, 58), ts = 28, LayoutOrder = 0 })
		T(rt, "1 free spin every day. The chances:", 16, { LayoutOrder = 1 })
		for i, s in segs do local q = UI.box(rt, 32, { LayoutOrder = i + 1 }); UI.round(N("Frame", q, { Size = UO(20, 20), Position = UO(6, 6), bg = s.c }), 6); T(q, s.n, 17, { Position = UO(34, 3), Size = UDim2.new(1, -120, 1, -6), TextXAlignment = LEFT, TextScaled = true }); T(q, string.format("%.1f%%", s.w / tw * 100), 17, { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -10, 0, 4), Size = UO(80, 24), Font = UI.BIG, TextXAlignment = Enum.TextXAlignment.Right }) end
	elseif tab == "BURGER MACHINE" then
		local f = N("Frame", body, { Size = UDim2.new(1, 0, 0, 330) }); UI.grad(f, "red"); UI.round(f, 24); UI.line(f, 6, 0xffc23a)
		T(f, "BURGER MACHINE", 36, { Position = UO(0, 8), Font = UI.BIG, col = 0xffe23b, out = 4 })
		local reels = {}
		for k = 1, 3 do local w = N("Frame", f, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, (k - 2) * 178 - 40, 0, 62), Size = UO(164, 170), bg = 0xfff6e0, ClipsDescendants = true }); UI.round(w, 16); UI.line(w, 5, 0xffc23a); reels[k] = w; mini(w, ({ "classic", "cheese", "bacon" })[k], nil, 140).Position = UO(12, 15) end
		local lv = N("TextButton", f, { Text = "", AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 268, 0, 70), Size = UO(60, 160) }); UI.round(N("Frame", lv, { Position = UO(22, 20), Size = UO(16, 130), bg = 0xd0d4e0 }), 8); local ball = UI.line(UI.round(N("Frame", lv, { Position = UO(6, 0), Size = UO(48, 48), bg = 0xffe23b }), 1), 4)
		local function pull()
			if spinning then return end; spinning = true
			local r = C.act("machine"); if not r then spinning = false return end
			Snd.play("lever"); ball:TweenPosition(UO(6, 108), "Out", "Quad", 0.2, true); task.delay(0.35, function() if ball.Parent then ball:TweenPosition(UO(6, 0), "Out", "Bounce", 0.5, true) end end)
			local strips = {}
			for k = 1, 3 do for _, q in reels[k]:GetChildren() do if q:IsA("Frame") then q:Destroy() end end; local s = N("Frame", reels[k], { Size = UO(164, 17 * 170) }); for n = 1, 17 do mini(s, n == 1 and r.it.id or r.reels[k][n - 1], n == 1 and r.it.mut or nil, 140).Position = UO(12, (n - 1) * 170 + 15) end; strips[k] = s end
			local t, done = 0, {}
			while t < 3.4 and f.Parent do t += task.wait(); for k = 1, 3 do local u = math.min(1, t / (1.6 + k * 0.55)); local e = 1 - (1 - u) ^ 2.6; strips[k].Position = UO(0, -16 * 170 * (1 - e)); if u >= 1 and not done[k] then done[k] = true; Snd.play("dice", 1, 0.8 + k * 0.2) end end; if math.floor(t * 14) ~= math.floor((t - 0.02) * 14) then Snd.play("reel", 0.5) end end
			spinning = false; Snd.play("win"); got(r); HUD.redraw(true)
		end
		lv.Activated:Connect(function() task.spawn(pull) end)
		B(f, "PULL  " .. fmt(base), S.coins >= base and "gold" or "off", pull, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, -40, 0, 250), Size = UO(300, 62), ts = 32 })
		info(body, "You always get a burger. The chances:", 18); local g = grid(body, 142, 40, 8); for i, r in { "C", "R", "E", "L", "M" } do local q = N("Frame", g, { bg = D.RAR[r].col, LayoutOrder = i }); UI.round(q, 1); UI.line(q, 2.5); T(q, D.RAR[r].name .. " " .. R.MACHINE[r] .. "%", 17, { Size = UD(1, 1), Font = UI.BIG, col = 0xffffff, out = 2 }) end
	else for i, c in D.CRATES do
			local f = UI.box(body, 150); f.BackgroundColor3 = K.col(c.col):Lerp(Color3.new(1, 1, 1), 0.55); model(N("Frame", f, { Size = UO(136, 136), Position = UO(6, 6) }), "crate", function(p) p("box", 0, 0, 0, 1.9, 1.9, 1.9, 0xc8884a, nil, CFrame.Angles(0, 0.5, 0)); for _, y in { -0.85, 0.85 } do p("box", 0, y, 0, 2.05, 0.3, 2.05, c.col, { refl = 0.1 }, CFrame.Angles(0, 0.5, 0)) end; for k = 0, 3 do local a = CFrame.Angles(0, 0.5 + k * math.pi / 2, 0) * CFrame.new(0.9, 0, 0.9); p("box", a.X, 0, a.Z, 0.3, 1.9, 0.3, c.col, { refl = 0.1 }, a.Rotation) end end)
			T(f, c.n, 28, { Position = UO(150, 8), Size = UDim2.new(1, -340, 0, 34), TextXAlignment = LEFT, Font = UI.BIG, col = 0xffffff, out = 3, TextScaled = true })
			local o, tw = {}, 0; for _, w in c.w do tw += w end; for _, r in D.RORDER do if c.w[r] then table.insert(o, D.RAR[r].name .. " " .. string.format("%g", math.floor(c.w[r] / tw * 1000 + 0.5) / 10) .. "%") end end
			T(f, table.concat(o, "   ") .. (c.mut > 0 and "\nMutation " .. c.mut * 100 .. "%" or ""), 17, { Position = UO(150, 48), Size = UDim2.new(1, -340, 0, 92), TextXAlignment = LEFT, TextYAlignment = Enum.TextYAlignment.Top })
			local fr = C.fc and C.fc[c.id] or 0; local pr = math.floor(base * c.k); B(f, fr > 0 and "OPEN FREE" or "OPEN  " .. fmt(pr), (fr > 0 or S.coins >= pr) and "go" or "off", function() P.crate(i, fr > 0) end, { AnchorPoint = Vector2.new(1, 0.5), Position = UDim2.new(1, -14, 0.5, 0), Size = UO(170, 60), ts = 22 })
	end end
end })

-- ================= LOOK =================
local lookAt = { m = nil, ang = 0.4 }
local COSTAB = { HATS = "hatType", FACE = "face", BACK = "back" }
local COSK = { hatType = "hat", face = "face", back = "back" }
local function swatches(body, ttl, list, key) info(body, ttl, 18); local g = grid(body, 44, 44, 7); for i, c in list do local b = N("TextButton", g, { Text = "", LayoutOrder = i }); b.BackgroundTransparency = 0; b.BackgroundColor3 = K.col(c); UI.round(b, 1); UI.line(b, C.S.look[key] == c and 5 or 2.5, C.S.look[key] == c and 0x2f9a2a or nil); b.Activated:Connect(function() Snd.play("tab"); C.bg("look", key, c) end) end end
HUD.def("look", { title = "YOUR LOOK", tone = "purple", w = 900, h = 620, tabs = { "BODY", "HATS", "FACE", "BACK", "PETS", "AFK", "TITLES" }, closed = function() lookAt.m = nil end, draw = function(body, tab)
	local S = C.S; local look = S.look; local ev = R.event(os.time())
	local f = UI.auto(body); N("UIListLayout", f, { FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 12), SortOrder = Enum.SortOrder.LayoutOrder })
	local L = UI.box(f, 10, { Size = UO(290, 430), bg = 0xd8c8ff }); local m = Char.dress(Char.skeleton(true), look); local v = UI.view(L, m, CFrame.lookAt(Vector3.new(0, 0.9, 14), Vector3.new(0, 0.1, 0)), nil, 27); lookAt.m = m; lookAt.t = lookAt.t or 0; lookAt.pose = tab == "AFK" and S.afk or nil
	local b = UI.auto(f); b.Size = UDim2.new(1, -302, 0, 0); UI.list(b, 8)
	if tab == "BODY" then
		local g = grid(b, 128, 44, 8); for i, q in Char.BODIES do B(g, q.n, (look.body or "casual") == q.id and "purple" or "white", act("look", "body", q.id), { LayoutOrder = i }) end
		swatches(b, "SKIN", Char.SKINS, "skin"); swatches(b, "HAIR", Char.HAIRS, "hair"); swatches(b, "SHIRT", Char.COLS, "shirt"); swatches(b, "PANTS", Char.COLS, "pants"); swatches(b, "HAT COLOR", Char.COLS, "hat")
	elseif COSTAB[tab] then
		local key = COSTAB[tab]; local g = grid(b, 122, 158, 8)
		for i, q in D.COS[COSK[key]] do if not q.ev or ev then local own = q.price == 0 and not q.ev or S.cos[COSK[key] .. ":" .. q.id] or S.cos[key .. ":" .. q.id]; local on = (look[key] or (key == "hatType" and "cap" or "none")) == q.id; local c = UI.box(g, 10, { LayoutOrder = i, bg = on and 0xb8f0a8 or 0xffffff }); local lk = table.clone(look); lk[key] = q.id; local mm = Char.dress(Char.skeleton(true), lk); Char.still(mm, Char.pose({}, 1), CFrame.Angles(0, key == "back" and 0.5 or math.pi - 0.35, 0)); UI.view(c, mm, CFrame.lookAt(Vector3.new(0, key == "back" and 0.6 or 2.2, key == "back" and 11 or 7.6), Vector3.new(0, key == "back" and 0 or 1.9, 0)), nil, 28, { Size = UDim2.new(1, 0, 0, 98) }); T(c, q.n, 14, { Position = UO(4, 96), Size = UDim2.new(1, -8, 0, 20), TextScaled = true }); B(c, on and "ON" or own and "WEAR" or price(q.price), on and "off" or own and "blue" or S.coins >= q.price and "go" or "off", act("look", key, q.id), { Position = UO(6, 118), Size = UDim2.new(1, -12, 0, 34), ts = 16 }) end end
	elseif tab == "PETS" then
		local g = grid(b, 122, 158, 8); for i, q in D.PETS do if not q.ev or ev or S.cos["pet:" .. q.id] then local own = q.id == "none" or S.cos["pet:" .. q.id]; local on = (look.pet or "none") == q.id; local c = UI.box(g, 10, { LayoutOrder = i, bg = on and 0xb8f0a8 or 0xffffff }); if q.burger then local o = G.build(q.burger, { mut = q.mut, U = 1, mini = true, plain = true }); H.eyes(o, 1, 0.66, 0.95); G.animate(o, 1, CFrame.Angles(0, -0.3, 0)); UI.view(c, o, CFrame.lookAt(Vector3.new(0, 1.8, 6), Vector3.new(0, 0.7, 0)), nil, 27, { Size = UDim2.new(1, 0, 0, 98) }) end; T(c, q.n, 15, { Position = UO(4, 96), Size = UDim2.new(1, -8, 0, 20), TextScaled = true }); B(c, on and "ON" or own and "PICK" or price(q.price), on and "off" or own and "blue" or S.coins >= q.price and "go" or "off", act("look", "pet", q.id), { Position = UO(6, 118), Size = UDim2.new(1, -12, 0, 34), ts = 16 }) end end
	elseif tab == "AFK" then info(b, "What you do when you stand still for 20 seconds", 17); for _, q in D.AFKS do local own, on = S.afks[q.id], S.afk == q.id; row(b, 62, q.n, "", on and "USING" or own and "USE" or price(q.price), on and "off" or own and "blue" or S.coins >= q.price and "go" or "off", act("buy", "afk", q.id)) end
	else row(b, 58, "No title", "", S.title == "" and "ON" or "USE", S.title == "" and "off" or "blue", act("title", "")); for _, q in R.TITLES do local own = S.titles[q[1]]; row(b, 66, own and q[1] or q[4] and "???" or q[1], own and "" or q[2], own and (S.title == q[1] and "ON" or "USE") or "LOCKED", own and S.title ~= q[1] and "blue" or "off", function() if own then C.bg("title", q[1]) end end) end end
end })
function P.step(dt) if lookAt.m and lookAt.m.Parent then lookAt.t += dt; Char.still(lookAt.m, Char.pose({ emote = lookAt.pose, emoteT = lookAt.t, speed = 0, phase = 0 }, lookAt.t), CFrame.Angles(0, math.pi + math.sin(lookAt.t * 0.6) * 0.7, 0)) end end

-- ================= TOP, EMOTES, MORE =================
HUD.def("top", { title = "TOP PLAYERS", tone = "gold", tabs = { "MOST COINS", "DUEL WINS", "THIS SERVER" }, draw = function(body, tab)
	local l = {}
	if tab == "THIS SERVER" then for _, p in Players:GetPlayers() do local b = H.pub(p); table.insert(l, { n = p.DisplayName, v = b.best or 0 }) end; table.sort(l, function(a, b) return a.v > b.v end) else l = St.tops and St.tops[tab == "MOST COINS" and "coins" or "duels"] or {} end
	for i, e in l do local f = UI.box(body, 52, { bg = i == 1 and 0xffe07a or i == 2 and 0xe0e4f0 or i == 3 and 0xf0c090 or 0xffffff }); T(f, i .. ".  " .. e.n, 23, { Position = UO(16, 10), Size = UDim2.new(0.6, 0, 0, 32), Font = UI.BIG, TextXAlignment = LEFT, TextScaled = true }); T(f, tab == "DUEL WINS" and e.v .. " wins" or fmt(e.v), 23, { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -16, 0, 10), Size = UD(0.35, 0.6), Font = UI.BIG, TextXAlignment = Enum.TextXAlignment.Right, col = 0xb87a10 }) end
	if #l == 0 then info(body, "Nobody yet. Be the first!", 22) end
end })
HUD.def("emotes", { title = "EMOTES", tone = "blue", w = 720, h = 540, tabs = { "MOVES", "FACES" }, draw = function(body, tab)
	local S, ev = C.S, R.xmas(os.time())
	if tab == "MOVES" then local g = grid(body, 122, 142, 10); for i, e in D.EMOTES do local own = S.emotes[e.id] or e.ev and ev; if own and (not e.ev or ev) then local c = N("TextButton", g, { Text = "", LayoutOrder = i }); UI.grad(c, "white"); UI.round(c, 14); UI.line(c, 3); UI.guy(c, S.look, Char.pose({ emote = e.id, emoteT = 0.9 }, 0.9), { Size = UDim2.new(1, 0, 0, 110) }); T(c, e.n, 16, { Position = UO(4, 112), Size = UDim2.new(1, -8, 0, 22), Font = UI.BIG, TextScaled = true }); c.Activated:Connect(function() HUD.close(); if e.id == "snowball" then if HUD.throw then HUD.throw() end else C.bg("emote", e.id) end end) end end
	else local g = grid(body, 96, 96, 10); for i, e in D.EMOJIS do if S.emojis[e.id] or e.ev and ev then local c = N("TextButton", g, { Text = "", LayoutOrder = i }); UI.grad(c, "white"); UI.round(c, 14); UI.line(c, 3); UI.emoji(c, e.id); c.Activated:Connect(function() HUD.close(); if e.ev and not S.emojis[e.id] then C.act("buy", "emoji", e.id) end; C.bg("emoji", e.id) end) end end end
	B(body, "GET MORE IN THE SHOP", "go", function() HUD.close(); HUD.open("shop", "EMOTES") end, { Size = UO(300, 46) })
end })
local function slider(body, txt, key)
	local f = UI.box(body, 74); T(f, txt, 22, { Position = UO(16, 8), Size = UO(200, 28), Font = UI.BIG, TextXAlignment = LEFT })
	for i = 0, 10 do local on = C.S.settings[key] * 10 >= i - 0.01 and i > 0; local b = N("TextButton", f, { Text = i == 0 and "OFF" or "", Font = UI.BIG, TextSize = 14, Position = UDim2.new(0, 14 + i * 50, 0, 40), Size = UO(44, 24) }); b.BackgroundTransparency = 0; b.BackgroundColor3 = K.col(on and 0x5ad84a or 0xd8c8b0); UI.round(b, 8); UI.line(b, 2); b.Activated:Connect(function() C.S.settings[key] = i / 10; Snd.vol(C.S.settings.music, C.S.settings.sfx); Snd.play("click"); C.bg("set", key, i / 10); HUD.redraw(true) end) end
end
local function input(body, ph, h) local b = N("TextBox", body, { Size = UDim2.new(1, 0, 0, h or 52), PlaceholderText = ph, Text = "", Font = UI.FONT, TextSize = 20, TextColor3 = UI.INK, ClearTextOnFocus = false, TextWrapped = true, bg = 0xffffff }); UI.round(b, 12); UI.line(b, 3); return b end
HUD.def("more", { title = "MORE", tone = "purple", w = 780, h = 600, tabs = { "SETTINGS", "WHAT'S NEW", "HOW TO PLAY", "RULES", "CODES", "BUGS", "CREDITS" }, draw = function(body, tab)
	local S = C.S
	if tab == "SETTINGS" then slider(body, "MUSIC", "music"); slider(body, "SOUNDS", "sfx"); row(body, 62, "Snow at home", "Christmas snowflakes", S.settings.snow and "ON" or "OFF", S.settings.snow and "go" or "off", function() S.settings.snow = not S.settings.snow; C.bg("set", "snow", S.settings.snow); St.weather(workspace:GetAttribute("Weather")); HUD.redraw(true) end); info(body, "Cook Burgers " .. D.VERSION .. "   you played " .. R.time(S.played), 16, 0x5a4870)
	elseif tab == "WHAT'S NEW" then for _, n in Cfg.Whatsnew do info(body, n[1], 26); info(body, "- " .. table.concat(n[2], "\n- "), 19) end; if S.seenNew < #Cfg.Whatsnew then C.bg("seenNew") end
	elseif tab == "HOW TO PLAY" then for i, t in { "ROLL the dice at your kitchen to get a burger recipe.", "Take the ZONES portal. Little runners carry the ingredients. The glowing ones are what you need: follow the yellow arrow and swing your NET.", "Go home and BOIL the recipe in the POT. The burger goes on your shelf and makes coins all the time, even when you are gone (up to 12 hours).", "MERGE 2 of the same burger with the same stars to level it up. Some different burgers merge into SECRET ones.", "Weather gives mutations. Rainbow is the best: x15 money.", "Get a million coins and REBIRTH for more money forever.", "DUEL other players: grab their burger and run it home. First to 3 takes the burger they bet. TRADE burgers and coins with anybody.", "Hide and seek for the secret glitches. There are 4." } do info(body, i .. ".  " .. t, 20).TextXAlignment = LEFT end
	elseif tab == "RULES" then P.rules(body)
	elseif tab == "CODES" then local b = input(body, "Type a code"); B(body, "USE CODE", "go", function() local r = C.act("code", b.Text); HUD.toast(r or "Try again in a second") end, { Size = UO(220, 50), ts = 24 }); info(body, "Codes give free coins and crates.", 18)
	elseif tab == "BUGS" then local b = input(body, "What broke? What were you doing?", 130); B(body, "SEND", "go", function() HUD.toast(C.act("bug", b.Text) or "Try again in a second"); b.Text = "" end, { Size = UO(220, 50), ts = 24 })
	else info(body, "Cook Burgers", 28); info(body, "Every burger, character, zone and button was built just for this game.\n\nMusic: APM Music and Roblox, from the Roblox audio library.\nSounds: Roblox.", 20) end
end })
function P.rules(body) for i, t in { "No hacking or cheats", "No fake [DEV] or admin names", "Be cool to people", "Warned 3 times = kicked" } do local f = UI.box(body, 58); T(f, i .. ".  " .. t, 24, { Position = UO(18, 12), Size = UDim2.new(1, -36, 0, 34), Font = UI.BIG, TextXAlignment = LEFT }) end end
HUD.def("rules", { title = "THE RULES", tone = "red", w = 620, h = 440, stay = true, closed = function() HUD.closeX(true) end, draw = function(body) HUD.closeX(false); P.rules(body); B(body, "I GOT IT", "go", function() C.S.rulesOK = true; C.bg("rules"); HUD.close(); if P.afterRules then P.afterRules() end end, { Size = UO(260, 58), ts = 28 }) end })
HUD.def("gift", { title = "CHRISTMAS TREE", tone = "red", w = 560, h = 380, draw = function(body) local open = C.S.gift ~= R.day(os.time()); local f = N("Frame", body, { Size = UDim2.new(1, 0, 0, 170) }); UI.icon(f, "daily", { AnchorPoint = Vector2.new(0.5, 0), Position = UD(0.5, 0), Size = UO(170, 170) }); info(body, open and "There is a present here with your name on it" or "You opened today's present. Come back tomorrow!", 20); if open then B(body, "OPEN IT", "go", function() HUD.close(); local r = C.act("gift"); if r then HUD.confetti(50); Snd.play("win"); if r.it then got(r) end end end, { Size = UO(240, 56), ts = 28 }) end end })

-- ================= TRADE =================
local tr, pickT = nil, {}
local function sendOffer(coins) C.bg("offer", pickT, coins or tr.myCoins) end
HUD.def("trade", { title = function() return "TRADE WITH " .. string.upper(tr and tr.with or "") end, tone = "go", w = 900, h = 640, stay = true, closed = function() if tr then tr = nil; C.bg("tradeNo") end end, draw = function(body)
	if not tr then return end
	local S = C.S; local wait = math.max(0, tr.till - os.clock())
	local two = N("Frame", body, { Size = UDim2.new(1, 0, 0, 236) })
	for s = 0, 1 do
		local ok = s == 0 and tr.myOk or s == 1 and tr.theirOk; local f = UI.box(two, 236, { Size = UDim2.new(0.5, -6, 1, 0), Position = UDim2.new(s * 0.5, s * 6, 0, 0), bg = ok and 0xb8f0a8 or 0xffffff }); T(f, (s == 0 and "YOU GIVE" or "YOU GET") .. (ok and "  READY" or ""), 21, { Position = UO(0, 6), Font = UI.BIG })
		local g = N("Frame", f, { Position = UO(6, 34), Size = UDim2.new(1, -12, 0, 140) }); UI.list(g, 6, { FillDirection = Enum.FillDirection.Horizontal }); local list = {}
		if s == 0 then for _, k in tr.mine do local it = R.byK(S, k); if it then table.insert(list, it) end end else list = tr.theirs end
		for _, it in list do local c = cell(g, it); c.Size = UO(94, 132); if s == 0 then c.Activated:Connect(function() local i = table.find(pickT, it.k); if i then table.remove(pickT, i); sendOffer() end end) end end
		T(f, "+ " .. fmt(s == 0 and tr.myCoins or tr.theirCoins) .. " coins", 20, { Position = UDim2.new(0, 0, 1, -58), Font = UI.BIG, col = 0xb87a10 })
		if s == 0 then local q = N("Frame", f, { Position = UDim2.new(0, 6, 1, -34), Size = UDim2.new(1, -12, 0, 30) }); UI.list(q, 5, { FillDirection = Enum.FillDirection.Horizontal }); for _, z in { { "0", 0 }, { "+1%", 0.01 }, { "+10%", 0.1 }, { "+50%", 0.5 } } do B(q, z[1], "gold", function() sendOffer(z[2] == 0 and 0 or math.min(S.coins, tr.myCoins + S.coins * z[2])) end, { Size = UO(74, 28), ts = 15 }) end end
	end
	local bt = N("Frame", body, { Size = UDim2.new(1, 0, 0, 56) }); UI.list(bt, 14, { FillDirection = Enum.FillDirection.Horizontal }); B(bt, tr.myOk and "WAITING..." or wait > 0 and "WAIT " .. math.ceil(wait) or "ACCEPT", (tr.myOk or wait > 0) and "off" or "go", function() if not tr.myOk and tr.till <= os.clock() then C.bg("tradeOk") end end, { Size = UO(230, 54), ts = 28 }); B(bt, "CANCEL", "red", function() HUD.close() end, { Size = UO(180, 54), ts = 24 })
	info(body, "Check it before you accept! Any change resets both. Tap your burgers to add them (up to 4):", 17)
	local g = grid(body, 104, 128, 8); for i, it in S.shelf do if not table.find(pickT, it.k) then local c = cell(g, it); c.LayoutOrder = i; c.Activated:Connect(function() if #pickT < 4 then table.insert(pickT, it.k); Snd.play("tab"); sendOffer() end end) end end
end })
function P.trade(m) m.till = os.clock() + m.lock; local new = tr == nil; tr = m; pickT = table.clone(m.mine); if HUD.panel == "trade" then HUD.redraw(true) else HUD.open("trade") end; local me2 = tr; for i = 1, math.ceil(m.lock) do task.delay(i + 0.05, function() if tr == me2 and HUD.panel == "trade" then HUD.redraw(true) end end) end end
function P.tradeEnd(m) tr = nil; if HUD.panel == "trade" then HUD.close() end; if m.ok then HUD.confetti(50); Snd.play("win"); HUD.toast("TRADE DONE!", 0x7aff9a, 3.5); for _, it in m.got do HUD.card({ it = it, head = "FROM THE TRADE" }) end; if m.coins > 0 then HUD.coinPop() end else HUD.toast(m.why or "Trade cancelled") end end

-- ================= DUEL =================
local du
HUD.def("duel", { title = "DUEL SETUP", tone = "red", w = 900, h = 640, stay = true, closed = function() if du and du.phase == "setup" then du = nil; C.bg("duelNo") end end, draw = function(body)
	if not du then return end
	local s, S = du.side, C.S; local wait = math.max(0, du.till - os.clock()); local o = 3 - s; local function get(t, i) return t and (t[i] or t[tostring(i)]) end
	local f = N("Frame", body, { Size = UDim2.new(1, 0, 0, 190) })
	for k, i in { s, o } do local it = get(du.bets, i); local ok = get(du.acc, i); local q = UI.box(f, 190, { Size = UDim2.new(0.42, 0, 1, 0), Position = UD(k == 1 and 0 or 0.58, 0), bg = ok and 0xb8f0a8 or 0xffffff }); T(q, string.upper(du.names[i]) .. (ok and "  READY" or ""), 21, { Position = UO(4, 6), Size = UDim2.new(1, -8, 0, 26), Font = UI.BIG, TextScaled = true }); if it then local c = cell(q, it); c.AnchorPoint = Vector2.new(0.5, 0); c.Position = UDim2.new(0.5, 0, 0, 42) else T(q, "picking a burger...", 19, { Position = UO(0, 90) }) end end
	T(f, "VS", 60, { Position = UD(0.42, 0.3), Size = UD(0.16, 0.4), Font = UI.BIG, col = 0xff2a3a, out = 4 })
	local bt = N("Frame", body, { Size = UDim2.new(1, 0, 0, 52) }); UI.list(bt, 10, { FillDirection = Enum.FillDirection.Horizontal }); B(bt, "BATS", du.mode == "b" and "purple" or "white", act("duelSet", "mode", "b"), { Size = UO(130, 48) }); B(bt, "BATS + MUSTARD", du.mode == "bm" and "purple" or "white", act("duelSet", "mode", "bm"), { Size = UO(200, 48) })
	local mine = get(du.bets, s); local ok = get(du.acc, s); B(bt, ok and "WAITING..." or not mine and "PICK A BURGER" or wait > 0 and "WAIT " .. math.ceil(wait) or "FIGHT!", (ok or not mine or wait > 0) and "off" or "go", function() if mine and not ok and du.till <= os.clock() then C.bg("duelOk") end end, { Size = UO(230, 48), ts = 24 }); B(bt, "LEAVE", "red", function() HUD.close() end, { Size = UO(120, 48) })
	info(body, "Winner takes the other burger. Steal it off their base, run it home, first to 3 wins. Leaving counts as losing. Bet one:", 18)
	local g = grid(body, 104, 128, 8); for i, it in S.shelf do local c = cell(g, it, { sel = mine and mine.k == it.k }); c.LayoutOrder = i; c.Activated:Connect(function() Snd.play("tab"); C.bg("duelSet", "bet", it.k) end) end
	if #S.shelf == 0 then info(body, "You need a burger to bet!", 22) end
end })
function P.duel(m) m.till = os.clock() + m.lock; du = m; if HUD.panel == "duel" then HUD.redraw(true) else HUD.open("duel") end; for i = 1, math.ceil(m.lock) do task.delay(i + 0.05, function() if du == m and HUD.panel == "duel" then HUD.redraw(true) end end) end end
function P.duelOff() du = nil; if HUD.panel == "duel" or HUD.panel == "duelover" then HUD.close() end end
function P.duelPlay(m) du = m; m.phase = "play"; if HUD.panel then HUD.close() end end
local ov
HUD.def("duelover", { title = function() return ov.win and "YOU WON!" or "YOU LOST" end, tone = "gold", w = 560, h = 500, stay = true, closed = function() C.bg("duelNo") end, draw = function(body)
	local f = UI.box(body, 250, { bg = ov.win and 0xffe07a or 0xc8c0d8 }); UI.guy(f, C.S.look, Char.pose({ emote = ov.win and "cheer" or "lose", emoteT = 0.6 }, 0.6), { Size = UO(240, 240) }); if ov.it then local v = UI.burger(f, ov.it.id, ov.it.mut, { Position = UO(250, 20), Size = UO(200, 170) }, { layers = ov.it.layers, stage = ov.it.stage }); T(f, (ov.win and "You took their " or "They took your ") .. name(ov.it), 19, { Position = UO(250, 188), Size = UO(220, 50), Font = UI.BIG }) end
	info(body, ov.score[1] .. " - " .. ov.score[2] .. (ov.why == "left" and "   (they left)" or ov.why == "gave up" and "   (gave up)" or ""), 32)
	local g = UI.auto(body); UI.list(g, 12, { FillDirection = Enum.FillDirection.Horizontal }); if ov.why ~= "left" then B(g, "REMATCH", "go", function() C.bg("duelOk"); HUD.toast("Waiting for them...") end, { Size = UO(200, 54), ts = 26 }) end; B(g, "LEAVE", "red", function() HUD.close() end, { Size = UO(180, 54), ts = 26 })
end })
function P.over(m) ov = m; du = { phase = "over" }; HUD.open("duelover"); if m.win then HUD.confetti(140); Snd.play("win"); Snd.play("boom") else Snd.play("no") end end

-- ================= ADMIN =================
local ad = { who = nil, b = "classic", mut = nil, lv = 1, q = "" }
HUD.def("admin", { title = function() return "ADMIN  (" .. (C.rank or "") .. ")" end, tone = "purple", w = 900, h = 640, tabs = function() return C.rank == "owner" and { "PEOPLE", "GIVE", "EVENTS", "STAFF", "BUGS" } or C.rank == "admin" and { "PEOPLE", "EVENTS", "BUGS" } or { "PEOPLE", "BUGS" } end, draw = function(body, tab)
	local own = C.rank == "owner"
	local function say(...) local r = C.act("admin", ...); HUD.toast(type(r) == "string" and r or "Done", 0x7affc8) end
	local function pickWho() local g = grid(body, 150, 42, 8); for i, p in Players:GetPlayers() do B(g, p.DisplayName, ad.who == p.UserId and "purple" or "white", function() ad.who = p.UserId; HUD.redraw(true) end, { LayoutOrder = i }) end end
	local function btns(list) local g = grid(body, 158, 46, 8); for i, z in list do B(g, z[1], z[2], z[3], { LayoutOrder = i }) end end
	if tab == "PEOPLE" then info(body, "Pick a player", 20); pickWho(); local u = ad.who
		btns({ { "GO TO", "blue", function() say("tp", u) end }, { "BRING HERE", "blue", function() say("bring", u) end }, { "WARN", "gold", function() say("warn", u) end }, { "KICK", "red", function() say("kick", u) end }, { "BAN 1 DAY", "red", function() HUD.ask("Ban them for 1 day?", function(y) if y then say("ban", u, 86400) end end) end }, { "BAN FOREVER", "red", function() HUD.ask("Ban them forever?", function(y) if y then say("ban", u, -1) end end) end }, { "FREEZE ALL", "dark", function() say("freeze") end } })
		if C.rank ~= "mod" then local b = input(body, "Type a Roblox name (works when they are not here)"); btns({ { "BAN NAME", "red", function() say("ban", b.Text, -1) end }, { "UNBAN NAME", "go", function() say("unban", b.Text) end } }) end
	elseif tab == "GIVE" then
		info(body, "Give to:", 18); pickWho()
		local top = UI.auto(body); UI.list(top, 8, { FillDirection = Enum.FillDirection.Horizontal }); mini(top, ad.b, ad.mut, 110)
		local mid = N("Frame", top, { Size = UO(560, 112) }); T(mid, (ad.mut and D.MID[ad.mut].n .. " " or "") .. D.BID[ad.b].n .. "  " .. string.rep("★", ad.lv), 24, { Font = UI.BIG }); B(mid, "GIVE", "go", function() say("give", ad.who, ad.b, ad.mut, ad.lv) end, { Position = UO(0, 46), Size = UO(170, 52), ts = 26 }); B(mid, "GIVE EVERYONE", "gold", function() say("giveall", nil, ad.b, ad.mut, ad.lv) end, { Position = UO(182, 46), Size = UO(200, 52) }); B(mid, "STARS", "blue", function() ad.lv = ad.lv % 5 + 1; HUD.redraw(true) end, { Position = UO(394, 46), Size = UO(120, 52) })
		local g = grid(body, 100, 36, 6); B(g, "NO MUTATION", ad.mut == nil and "purple" or "white", function() ad.mut = nil; HUD.redraw(true) end); for _, m in D.MUTS do B(g, m.n, ad.mut == m.id and "purple" or "white", function() ad.mut = m.id; HUD.redraw(true) end) end
		local c = input(body, "Coins to give (like 1000000)"); B(body, "GIVE COINS", "gold", function() say("coins", ad.who, tonumber(c.Text)) end, { Size = UO(220, 46) })
		local g2 = grid(body, 122, 40, 6); for i, b in D.B do B(g2, b.n, ad.b == b.id and "purple" or "white", function() ad.b = b.id; HUD.redraw(true) end, { LayoutOrder = i, ts = 14 }) end
	elseif tab == "EVENTS" then
		if own then info(body, "ADMIN ABUSE: x2 money and non stop weather on EVERY server", 20); btns({ { "5 MINUTES", "red", function() say("abuse", 5) end }, { "15 MINUTES", "red", function() say("abuse", 15) end }, { "1 HOUR", "red", function() say("abuse", 60) end }, { "STOP", "off", function() say("abuse", 0) end } }) end
		info(body, "PARTY", 20); local l = {}; for _, p in D.PARTIES do table.insert(l, { p.n, "pink", function() say(own and ad.all and "partyall" or "party", p.id) end }) end; btns(l)
		info(body, "WEATHER", 20); l = {}; for _, w in D.WEATHER do table.insert(l, { w.n, "blue", function() say(own and ad.all and "weatherall" or "weather", w.id) end }) end; btns(l)
		if own then B(body, ad.all and "PARTY + WEATHER: EVERY SERVER" or "PARTY + WEATHER: THIS SERVER", "dark", function() ad.all = not ad.all; HUD.redraw(true) end, { Size = UO(380, 44) }) end
		local b = input(body, "Message for everybody"); local q = { { "SAY HERE", "go", function() say("say", b.Text) end } }; if own then table.insert(q, { "SAY EVERYWHERE", "gold", function() say("notice", b.Text) end }) end; btns(q)
	elseif tab == "STAFF" then info(body, "Give somebody the ADMIN panel. Admins can ban, party and change weather. Mods can warn and kick.", 19); local b = input(body, "Roblox name"); btns({ { "MAKE ADMIN", "red", function() say("role", b.Text, "admin") end }, { "MAKE MOD", "blue", function() say("role", b.Text, "mod") end }, { "TAKE IT AWAY", "off", function() say("role", b.Text) end } })
	else local l = C.act("admin", "bugs"); if type(l) == "table" then for _, z in l do row(body, 80, z.n .. "   " .. os.date("%m/%d", z.t), z.x) end; if #l == 0 then info(body, "No bug reports.", 20) end end end
end })
function P.travel(to) HUD.close(); if HUD.fading then return end; local z = tonumber(string.match(to, "z(%d)") or ""); HUD.fade(z and string.upper(D.ZONES[z + 1].n) or "HOME", function() C.act("go", to) end) end
return P
