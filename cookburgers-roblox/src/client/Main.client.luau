--!nocheck
-- Starts the game on your screen: listens to the server, buttons, tutorial, cutscenes
local Players = game:GetService("Players")
local RS = game:GetService("ReplicatedStorage")
local Run = game:GetService("RunService")
local UIS = game:GetService("UserInputService")
local SG = game:GetService("StarterGui")
local Sh = RS:WaitForChild("Shared")
local D, K, G, R, W, Char = require(Sh.Data), require(Sh.Build), require(Sh.Burger), require(Sh.Rules), require(Sh.World), require(Sh.Char)
local F = script.Parent
local C, UI, Snd = require(F.State), require(F.UI), require(F.Sound)
local HUD = require(F.Hud); local H = require(F.People); local St = require(F.Stage); local P = require(F.Panels)
local V, CF, A, U = Vector3.new, CFrame.new, CFrame.Angles, W.U
local me = C.me
for _, k in { "Health", "Backpack", "PlayerList" } do pcall(function() SG:SetCoreGuiEnabled(Enum.CoreGuiType[k], false) end) end

local function song()
	if C.place() == "home" then Snd.song(R.xmas(os.time()) and "xmas" or "home") elseif C.zone() then Snd.song("z" .. C.zone()) else Snd.song("duel") end
end
local function placed()
	St.sky(C.place()); song(); C.track = C.zone() and C.track or nil
	HUD.menus(not string.find(C.place(), "^d%d"))
end
me:GetAttributeChangedSignal("Place"):Connect(placed)

-- ================= messages from the server =================
local M, duel = {}, nil
local function mine(uid) return uid == me.UserId end
function M.hello(m)
	C.S, C.rank, C.noPacks = m.S, m.rank, m.noPacks
	HUD.admin(m.rank ~= nil); Snd.vol(C.S.settings.music, C.S.settings.sfx)
	placed(); St.weather(workspace:GetAttribute("Weather")); HUD.ips()
	if workspace:GetAttribute("Party") then St.party(workspace:GetAttribute("Party")) end
	local function news() if C.S.seenNew < #require(Sh.Config).Whatsnew and C.S.tut >= 99 then HUD.open("more", "WHAT'S NEW") end end
	if not C.S.rulesOK then
		task.wait(0.8)
		local k = St.kits[me:GetAttribute("Kitchen") or 1].cf
		HUD.cut({
			{ 4, function(u, cam) local a = u * 1.6; cam.CFrame = CFrame.lookAt(V(math.cos(a) * 95, 60 - u * 25, math.sin(a) * 95), V(0, 8, 0)) end, "COOK BURGERS", "Catch. Boil. Get rich.", 0xffc23a },
			{ 3.2, function(u, cam) local z = W.zonePos(u < 0.34 and 0 or u < 0.67 and 3 or 5); cam.CFrame = CFrame.lookAt(z + V(38 - u * 10, 20, 46), z + V(0, 4, 0)) end, nil, nil },
			{ 3, function(u, cam) cam.CFrame = CFrame.lookAt((k * CF(16 - u * 12, 16 - u * 4, 40 - u * 8)).Position, (k * CF(0, 6, 0)).Position) end, "THIS KITCHEN IS YOURS", "", 0x7aff9a },
		}, function() HUD.open("rules") end)
	else
		if m.away > 0 then local t = R.time(m.awayT); HUD.ask("While you were gone (" .. t .. ")\nyour burgers made <b>" .. R.fmt(m.away) .. "</b> coins!", function() HUD.coinPop(); news() end, "NICE", "OK") else news() end
	end
end
function M.S(m) local tr = C.S and C.S.tut; C.S = m.S; C.fc = m.fc or {}; HUD.ips(); if HUD.panel and not ({ more = 1, admin = 1, duelover = 1, one = 1, top = 1, burger = 1, rules = 1, luck = 1, players = 1 })[HUD.panel] then HUD.redraw(true) end; if tr ~= C.S.tut and C.tutUp then C.tutUp() end end
function M.c(m) if C.S then C.S.coins, C.S.best = m.c, m.b; C.S.played += 1 end end
function M.coins() HUD.coinPop() end
function M.toast(m) HUD.toast(m.txt, m.col) end
function M.news(m) HUD.news(m.txt, m.col) end
function M.notice(m) HUD.news(m.txt, 0x7afff0); HUD.toast(m.txt, 0x7afff0, 7); Snd.play("good") end
function M.quest(m) HUD.toast("Quest ready: " .. m.n .. "! Claim it in DAILY", 0x7aff9a, 4); Snd.play("good") end
function M.title(m) HUD.toast("New title: " .. m.n, 0xffb81f, 4); Snd.play("new") end
function M.recipe(m)
	if m.dup then HUD.toast("You already have " .. D.BID[m.id].n .. ". Roll again!", 0xffc8a0); if me.Character and C.root() and (C.pos() - (St.kits[me:GetAttribute("Kitchen")].cf * CF(W.DICE)).Position).Magnitude < 2.2 * U then C.bg("spin") end return end
	local b = D.BID[m.id]; HUD.card({ it = { id = m.id, lv = 1 }, head = "RECIPE: " .. string.upper(b.n), quick = C.S.tut < 99 and 1.8 or 2 })
end
function M.dice(m) St.dice(m.who) end
function M.splash(m) St.splash(m.who) end
function M.cooked(m) task.spawn(St.cooked, m.who, m.it, m.giant) end
function M.card(m) task.delay(m.head == "COOKED!" and 1.1 or m.head == "NEW BURGER!" and 1.1 or 0, HUD.card, m) end
function M.rs(m) if C.zone() then St.addRunner(m.id, m.ing, m.x, m.z); if m.ing == "core" then HUD.news("AN ETERNAL CORE IS HERE! CATCH IT!", 0xfff2a0) end end end
function M.rl(m) St.clearRunners(); task.wait(); for _, r in m.l do St.addRunner(r[1], r[2], r[3], r[4]) end end
function M.rc(m) St.caught(m.id, m.who); if mine(m.who) then Snd.play("catch"); local d = D.ING[m.ing]; St.text(C.pos() + V(0, 5, 0), "+1 " .. d.n, m.fresh and 0x7aff9a or 0xffffff, m.fresh) end end
function M.bagfull() HUD.toast("Bag full! Tap BAG to sell stuff", 0xff8a8a); Snd.play("no") end
function M.swing(m) local u = H.by(m.who); if u then H.swing(u, 0.42); if (u.root and (u.root.Position - C.pos()).Magnitude < 50) then Snd.play("swing", mine(m.who) and 1 or 0.4) end end end
function M.emote(m) local u = H.by(m.who); if u then H.emote(u, m.id) end end
function M.afk(m) local u = H.by(m.who); if u then H.afk(u, m.id) end end
function M.emoji(m) local u = H.by(m.who); if u then H.emoji(u, m.id) end end
function M.moon(m) local u = H.by(m.who); if u then u.moon = os.clock() + 5; if mine(m.who) then Snd.play("spring"); HUD.toast("MOONWALK! You found a secret glitch", 0x7afff0) end end end
function M.ball(m)
	local p = K.part(St.fold, "ball", V(0.9, 0.9, 0.9), CF(m.from), 0xffffff); local v = m.dir.Unit * 62 + V(0, 14, 0); Snd.play("swing", 0.5)
	local u = H.by(m.who); if u then H.swing(u, 0.4) end
	local t = 0; while t < 1.6 do local dt = task.wait(); t += dt; v -= V(0, 60 * dt, 0); p.CFrame += v * dt; local hit = p.Position.Y < 0.6; for _, o in Players:GetPlayers() do local r = o.Character and o.Character:FindFirstChild("HumanoidRootPart"); if r and o.UserId ~= m.who and (r.Position - p.Position).Magnitude < 3.6 then hit = true; if o == me then HUD.toast("You got snowballed!", 0xd8f4ff); if C.root() then C.root().AssemblyLinearVelocity += v * 0.3 end end end end; if hit then break end end
	St.burst(p.Position, { 0xffffff, 0xd8f4ff }, 14, 10); Snd.play("snow"); p:Destroy()
end
function M.machine() end
function M.weather(m) local w = D.find(D.WEATHER, m.id); HUD.news(w.n .. "!  " .. string.upper(D.MID[w.mut].n) .. " burgers for 1 minute", D.MID[w.mut].col); Snd.play("weather") end
function M.party(m) local p = D.find(D.PARTIES, m.id); HUD.news(p.n .. "!  " .. p.info, 0xff6af0); HUD.confetti(80); Snd.play("win") end
function M.abuse(m) if C.place() == "home" then HUD.confetti(160) end; Snd.play("boom"); HUD.news("ADMIN ABUSE!  x2 MONEY for " .. m.mins .. " minutes", 0xff4a5a) end
function M.rank(m) C.rank = m.rank; HUD.admin(m.rank ~= nil) end
function M.warn(m) HUD.toast("WARNING " .. m.n .. "/3 from the staff. Read the rules.", 0xff5a5a, 8); Snd.play("no") end
function M.freecrate(m) P.crate(m.i, true) end
function M.cut(m)
	local r = C.root(); if not r then return end
	HUD.confetti(110); Snd.play("boom"); Snd.play("win")
	HUD.cut({ { 3.6, function(u, cam) local a = u * 3; local c = C.pos(); if math.random() < 0.2 then St.burst(c + V(0, 3, 0), St.CONF, 4, 16) end; cam.CFrame = CFrame.lookAt(c + V(math.sin(a) * (15 - u * 5), 4 + u * 3, math.cos(a) * (15 - u * 5)), c + V(0, 1, 0)) end, m.title, m.sub, m.col } })
end
function M.ask(m) HUD.ask("<b>" .. m.from .. "</b> wants to " .. (m.kind == "duel" and "DUEL you!" or "TRADE with you!"), function(y) C.bg("answer", m.uid, m.kind, y) end, "YES", "NO", 18) end
function M.trade(m) P.trade(m) end
function M.tradeEnd(m) P.tradeEnd(m) end
function M.duel(m) St.duel(nil); duel = nil; P.duel(m) end
local function face(uid, side) return function(u, cam) local p = Players:GetPlayerByUserId(uid); local r = p and p.Character and p.Character:FindFirstChild("HumanoidRootPart"); if r then cam.CFrame = CFrame.lookAt((r.CFrame * CF(side * (4 - u * 2), 1.6, -9 + u * 1.5)).Position, r.Position + V(0, 1.6, 0)) end end end
function M.duelStart(m)
	duel = m; m.score = { 0, 0 }; P.duelPlay(m); St.duel(m.bets, m.arena); Snd.play("boom")
	local c = W.arenaPos(m.arena); task.wait(0.25)
	for _, id in m.uids do local u = H.by(id); if u then H.emote(u, "flex") end end
	HUD.cut({ { 2.1, face(m.uids[1], 1), string.upper(m.names[1]), "bets " .. D.BID[m.bets[1].id].n, 0x5ab8ff }, { 2.1, face(m.uids[2], -1), string.upper(m.names[2]), "bets " .. D.BID[m.bets[2].id].n, 0xff5a5a }, { 1.5, function(u, cam) cam.CFrame = CFrame.lookAt(c + V(0, 26 - u * 8, 60 - u * 14), c) end, "FIRST TO 3", "Grab their burger. Run it home.", 0xffe23b } })
end
function M.watching(m) duel = m; m.watch = true; St.duel(m.bets, m.arena); HUD.toast("Watching " .. m.names[1] .. " vs " .. m.names[2]) end
function M.round(m) if duel then duel.score = m.score; duel.ends = nil end; task.spawn(function() for i = 3, 1, -1 do task.wait(i == 3 and math.max(0, m.wait - 3) or 1); if not duel then return end; HUD.caption(tostring(i), nil, 0xffe23b); Snd.play("tock", 1.4) end end) end
function M.go(m) if not duel then return end; duel.ends = os.clock() + m.time; HUD.caption("GO!", nil, 0x7aff5a); Snd.play("go"); task.delay(0.8, HUD.caption, nil) end
function M.carry(m) St.duelCarry = m.carry; if duel and not duel.watch then if m.carry[3 - duel.side] == duel.side then HUD.toast("You got it! RUN HOME!", 0x7aff5a); Snd.play("catch") elseif m.carry[duel.side] == 3 - duel.side then HUD.toast("They have your burger! HIT THEM!", 0xff5a5a); Snd.play("no") end end end
function M.hit(m)
	local u = H.by(m.to); if not u or not u.root then return end
	u.stun = os.clock() + 0.5; Snd.play("hit"); Snd.play("bonk"); St.burst(u.root.Position + V(0, 2, 0), { 0xffe23b, 0xffffff }, 12, 16); St.text(u.root.Position + V(0, 4, 0), m.drop and "DROPPED IT!" or "BONK!", 0xffe23b, m.drop)
	if mine(m.to) then u.root.AssemblyLinearVelocity = m.k * 42 + V(0, 20, 0) end
end
function M.squirt(m) Snd.play("squirt"); for i = 1, 14 do task.delay(i * 0.02, function() St.bit("ball", m.from + V(0, 0.4, 0) + m.dir * 2, 0.7, 0xf0b81a, m.dir * 34 + V((math.random() - 0.5) * 3, 3, (math.random() - 0.5) * 3), 1, { g = 9 }) end) end end
function M.mustard(m) local u = H.by(m.to); if u then u.stun = os.clock() + 2.5; if u.root then St.burst(u.root.Position + V(0, 2, 0), { 0xf0b81a, 0xffd84a }, 20, 12); St.text(u.root.Position + V(0, 4, 0), "SPLAT!", 0xffd84a, true) end end; if mine(m.to) then HUD.mustard() end end
function M.point(m) if duel then duel.score = m.score; duel.ends = nil; HUD.caption(string.upper(duel.names[m.who]) .. " SCORES!", m.score[1] .. " - " .. m.score[2], m.who == 1 and 0x5ab8ff or 0xff5a5a); Snd.play("win"); if m.who == duel.side then HUD.confetti(50) end; task.delay(2, HUD.caption, nil) end end
function M.duelOver(m) if duel then duel.ends = nil end; HUD.caption(nil); local u = H.by(me.UserId); if u then H.emote(u, m.win and "cheer" or "lose") end; task.wait(m.why == "left" and 0.2 or 1); P.over(m) end
function M.rematch(m) HUD.toast(m.from .. " wants a REMATCH!", 0xffe23b, 6); Snd.play("good") end
function M.duelEnd(m) duel = nil; St.duel(nil); HUD.caption(nil); HUD.pill("duel", nil); P.duelOff(); if m.why and m.why ~= "Duel over" then HUD.toast(m.why) end; local u = H.by(me.UserId); if u then u.emote = nil end end
C.Net.Ev.OnClientEvent:Connect(function(m) local f = M[m.t]; if f and (C.S or m.t == "hello") then f(m) end end)
C.Net.Fast.OnClientEvent:Connect(function(z, b) St.runnerData(z, b) end)

-- ================= the big button =================
local rollAt, onAct, onAct2, padWas = 0, nil, nil, false
local spots = {}
for _, n in { "Wheel", "Machine", "Crates", "Gear", "Duels", "TopCoins", "TopDuels" } do local s = workspace.Map.Plaza:FindFirstChild(n); s = s and s:FindFirstChild("Spot"); if s then spots[n] = s.Position end end
local gift = workspace.Map:FindFirstChild("Xmas") and workspace.Map.Xmas:FindFirstChild("GiftSpot")
local STAND = { Wheel = { "WHEEL", "luck", "WHEEL" }, Machine = { "PULL", "luck", "BURGER MACHINE" }, Crates = { "CRATES", "luck", "CRATES" }, Gear = { "GEAR", "shop", "NETS" }, Duels = { "DUELS", "players" }, TopCoins = { "TOP", "top", "MOST COINS" }, TopDuels = { "TOP", "top", "DUEL WINS" } }
local swingT = 0
local function dir() local r = C.root(); local h = r and r.Parent:FindFirstChildOfClass("Humanoid"); if not r then return 0, 1 end; local v = h and h.MoveDirection.Magnitude > 0.2 and h.MoveDirection or r.CFrame.LookVector; local f = V(v.X, 0, v.Z); f = f.Magnitude > 0.01 and f.Unit or V(0, 0, 1); return f.X, f.Z end
-- aims at the closest runner near you so the net feels good on phones
local function swing()
	if os.clock() < swingT then return end
	local z = C.zone(); swingT = os.clock() + (z and D.find(D.NETS, C.S.net).swing or 0.42)
	local fx, fz = dir()
	if z then local c, p, bd = W.zonePos(z), C.pos(), 14; for _, r in St.runners do local d = V(c.X + r.x - p.X, 0, c.Z + r.z - p.Z); if d.Magnitude < bd and d.Magnitude > 0.1 then bd = d.Magnitude; fx, fz = d.Unit.X, d.Unit.Z end end
	elseif duel then local o = Players:GetPlayerByUserId(duel.uids[3 - duel.side]); local r = o and o.Character and o.Character:FindFirstChild("HumanoidRootPart"); if r then local d = (r.Position - C.pos()) * V(1, 0, 1); if d.Magnitude < 12 and d.Magnitude > 0.1 then fx, fz = d.Unit.X, d.Unit.Z end end end
	local r = C.root(); if r and (fx ~= 0 or fz ~= 0) then r.CFrame = CFrame.lookAt(r.Position, r.Position + V(fx, 0, fz)) end
	C.bg("swing", fx, fz)
end
local function squirt() local fx, fz = dir(); local o = duel and Players:GetPlayerByUserId(duel.uids[3 - duel.side]); local r = o and o.Character and o.Character:FindFirstChild("HumanoidRootPart"); if r then local d = (r.Position - C.pos()) * V(1, 0, 1); if d.Magnitude > 0.1 and d.Unit:Dot(V(fx, 0, fz)) > 0.3 then fx, fz = d.Unit.X, d.Unit.Z end end; C.bg("squirt", fx, fz) end
local function context()
	onAct, onAct2 = nil, nil; HUD.action2(nil)
	local S, pl, pos = C.S, C.place(), C.pos()
	if not S or HUD.cutting then HUD.action(nil) return end
	local function near(p, d) return ((p - pos) * V(1, 0, 1)).Magnitude < d end
	if C.zone() then
		if near(W.zonePos(C.zone()) + V(0, 0, 19 * U), 7) then HUD.action("GO HOME", "gold"); onAct = function() P.travel("home") end; onAct2 = swing; HUD.action2("NET", "go") else HUD.action("NET", "go"); onAct = swing end
		return
	end
	if string.sub(pl, 1, 1) == "d" then if duel and duel.ends then HUD.action("BAT", "red"); onAct = swing; if duel.mode == "bm" then HUD.action2("MUSTARD", "gold"); onAct2 = squirt end else HUD.action(nil) end return end
	if string.sub(pl, 1, 1) == "w" then HUD.action("LEAVE", "red"); onAct = function() C.bg("watchStop") end return end
	local kit = St.kits[me:GetAttribute("Kitchen") or 1]; local k = kit.cf
	if near((k * CF(W.POT)).Position, 4.2 * U) and (k:PointToObjectSpace(pos)).X < -1 then
		if kit.boil then local left = kit.boil.t0 + kit.boil.total - workspace:GetServerTimeNow(); HUD.action("BOILING", "off", left) else HUD.action("BOIL", "gold"); onAct = function() HUD.open("pot") end end return
	elseif near((k * CF(W.DICE)).Position, 4 * U) and (k:PointToObjectSpace(pos)).X > 1 then
		local cd = rollAt - os.clock(); HUD.action("ROLL", "red", cd); if cd <= 0 then onAct = function() rollAt = os.clock() + 1; local c = C.act("roll"); if c then rollAt = os.clock() + c - 0.1 else rollAt = 0 end end end return
	elseif near((k * CF(W.PORTAL)).Position, 2.6 * U) then HUD.action("ZONES", "blue"); onAct = function() HUD.open("zones") end; if not padWas then padWas = true; if not HUD.panel and C.S.tut ~= 1 and C.S.tut ~= 2 then HUD.open("zones") end end return end
	padWas = false
	local o = k:PointToObjectSpace(pos); if math.abs(o.X) < 9 * U and o.Z < -1.2 * U and o.Z > -8 * U then HUD.action("SHELF", "red"); onAct = function() HUD.open("shelf") end return end
	if gift and gift.Parent and near(gift.Position, 9) then HUD.action("PRESENT", "red"); onAct = function() HUD.open("gift") end return end
	for n, p in spots do if near(p, 9) then local s = STAND[n]; HUD.action(s[1], "gold"); onAct = function() HUD.open(s[2], s[3]) end return end end
	for _, p in Players:GetPlayers() do local r = p ~= me and p.Character and p.Character:FindFirstChild("HumanoidRootPart"); if r and near(r.Position, 9) then HUD.action("PLAYER", "purple"); onAct = function() P.near(p) end return end end
	HUD.action(nil)
end
HUD.onact = function() if onAct then if onAct ~= swing then Snd.play("click") end; onAct() end end
HUD.onact2 = function() if onAct2 then onAct2() end end
local lastMove = os.clock()
UIS.InputBegan:Connect(function(i, used)
	lastMove = os.clock()
	HUD.pad = i.UserInputType == Enum.UserInputType.Gamepad1
	if used and i.UserInputType ~= Enum.UserInputType.Gamepad1 then return end
	local k = i.KeyCode
	if k == Enum.KeyCode.E or k == Enum.KeyCode.ButtonX or k == Enum.KeyCode.ButtonR2 then HUD.onact()
	elseif k == Enum.KeyCode.Q or k == Enum.KeyCode.ButtonL2 then HUD.onact2()
	elseif k == Enum.KeyCode.ButtonB then HUD.close()
	elseif k == Enum.KeyCode.R then HUD.toggle("recipes") elseif k == Enum.KeyCode.B then HUD.toggle("bag") elseif k == Enum.KeyCode.G or k == Enum.KeyCode.DPadUp then HUD.toggle("emotes") elseif k == Enum.KeyCode.DPadDown then HUD.toggle("zones") elseif k == Enum.KeyCode.DPadLeft then HUD.toggle("shelf") elseif k == Enum.KeyCode.DPadRight then HUD.toggle("shop")
	elseif i.UserInputType == Enum.UserInputType.MouseButton1 and (onAct == swing) and not HUD.panel then swing() end
end)
HUD.throw = function() local x, z = dir(); C.bg("throw", V(x, 0, z)) end
-- jetpack: hold jump
local fuel, jetOn = 3, 0
UIS.JumpRequest:Connect(function() lastMove = os.clock(); if me:GetAttribute("Jet") then jetOn = os.clock() + 0.12 end end)

-- ================= tutorial =================
local tutF = UI.new("Frame", HUD.root, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 112), Size = UDim2.fromOffset(600, 92), bg = 0xfff6e0, Visible = false, ZIndex = 15 }); UI.round(tutF, 18); UI.line(tutF, 5, 0xff8a1a)
local tutT = UI.text(tutF, "", 22, { Size = UDim2.new(1, -120, 1, -12), Position = UDim2.fromOffset(14, 6), TextScaled = true }); UI.new("UITextSizeConstraint", tutT, { MaxTextSize = 23 })
local tutB = UI.button(tutF, "NEXT", "go", function() C.bg("tut", C.S.tut == 8 and 9 or 99) end, { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -10, 0, 10), Size = UDim2.fromOffset(94, 40) })
UI.button(tutF, "SKIP", "white", function() HUD.ask("Skip the tutorial?", function(y) if y then C.bg("tut", "skip") end end) end, { AnchorPoint = Vector2.new(1, 1), Position = UDim2.new(1, -10, 1, -8), Size = UDim2.fromOffset(94, 26), ts = 15 })
local TUT = {
	function() return HUD.touch and "Move! Put your left thumb on the screen and drag" or "Walk around! Use W A S D or the arrow keys" end,
	"Walk to the DICE and press ROLL to get a burger recipe", "Step on the glowing ZONES portal and pick FARM", "Catch the runners with a green ring! Follow the yellow arrow, get close and press NET", "You got everything! Walk to the gold portal to go HOME", "Walk to the POT, press BOIL and pick the Classic Burger", "It's boiling! It goes on your shelf by itself when it's done",
	"Burgers on your shelf make coins ALL the time, even when you are gone", "Walk to your SHELF. Tap both Classic Burgers, then MERGE to level up", "That's it! Here is a free burger to start you off",
}
C.tutUp = function() local s = C.S.tut; tutF.Visible = s < 99 and C.S.rulesOK == true; local t = TUT[s]; if t then local x = type(t) == "string" and t or t(); if tutT.Text ~= x then tutT.Text = x; if tutF.Visible then Snd.play("good", 0.6) end end end; tutB.Visible = s == 8 or s == 10 end
P.afterRules = C.tutUp
local moved = 0
local function tutStep(dt)
	local s = C.S.tut; St.target = nil
	if s >= 99 or not C.S.rulesOK then if tutF.Visible then tutF.Visible = false end return end
	if not tutF.Visible then C.tutUp() end
	local k = St.kits[me:GetAttribute("Kitchen") or 1].cf; local home = C.place() == "home"
	local h = me.Character and me.Character:FindFirstChildOfClass("Humanoid")
	if s == 1 then if h and h.MoveDirection.Magnitude > 0.2 then moved += dt; if moved > 0.8 then moved = -99; C.bg("tut", 2) end end
	elseif s == 2 then St.target = (k * CF(W.DICE + V(0, 5, 0))).Position elseif s == 3 then St.target = (k * CF(W.PORTAL)).Position
	elseif s == 5 and C.zone() then St.target = W.zonePos(C.zone()) + V(0, 1, 19 * U) elseif (s == 6 or s == 7) and home then St.target = (k * CF(W.POT + V(0, 5, 0))).Position
	elseif s == 4 and home then St.target = (k * CF(W.PORTAL)).Position elseif s == 9 and home then St.target = (k * CF(0, 3, -3.2 * U)).Position; if #C.S.shelf < 2 then moved -= dt; if moved < -100 then moved = 0; C.bg("tut", 9) end end end
end

-- ================= every frame =================
local jumpF, back, wasAir, sec, afk = nil, 0, false, 0, false
Run.PreSimulation:Connect(function(dt) H.step(dt) end)
Run.RenderStepped:Connect(function(dt)
	dt = math.min(dt, 0.1)
	St.step(dt); HUD.step(dt); P.step(dt)
	if not C.S then return end
	context(); tutStep(dt)
	local r = C.root(); local h = r and r.Parent:FindFirstChildOfClass("Humanoid"); if not h then return end
	if h.MoveDirection.Magnitude > 0.1 or HUD.panel then lastMove = os.clock(); if afk then afk = false; C.bg("afk", false) end end
	local u = H.list[me]
	if not afk and os.clock() - lastMove > 20 and C.place() == "home" and u and not u.emote then afk = true; C.bg("afk", true) end
	-- secret: jump, then pull back the other way in the air
	local air = h.FloorMaterial == Enum.Material.Air
	if air and not wasAir then jumpF = r.CFrame.LookVector; back = 0 end
	if air and jumpF and h.MoveDirection:Dot(jumpF) < -0.6 then back += dt end
	if wasAir and not air then if back > 0.12 and C.S.tut >= 99 and not (u and u.moon and os.clock() < u.moon) then C.bg("moon") end; back = 0 end
	wasAir = air
	if me:GetAttribute("Jet") then if os.clock() < jetOn and air and fuel > 0 then fuel -= dt; local v = r.AssemblyLinearVelocity; r.AssemblyLinearVelocity = V(v.X, math.min(24, v.Y + 190 * dt), v.Z); if math.random() < 0.5 then St.bit("ball", r.Position + V(0, -1.5, 0), 0.6, 0xff9a1a, V(0, -14, 0), 0.4, { neon = true, g = 0 }) end elseif not air then fuel = math.min(3, fuel + dt * 2) end; HUD.pill("fuel", "JETPACK " .. math.ceil(fuel / 3 * 100) .. "%", 0x3a4a6a) else HUD.pill("fuel", nil) end
	-- once a second
	sec -= dt
	if sec < 0 then
		sec = 0.5; local S, x = C.S, C.X(); HUD.ips()
		HUD.badge("RECIPES", #S.recipes > 0 and #S.recipes); local q = R.dailyReady(S, x.now); for _, z in S.quests and S.quests.list or {} do if z.ready and not z.done then q = true end end; HUD.badge("DAILY", q); HUD.badge("LUCK", S.wheel ~= R.day(x.now) and S.tut >= 99); HUD.badge("BAG", R.bagCount(S) >= R.bagCap(S))
		local nz = R.maxZone(S) + 2; local z = D.ZONES[nz]; HUD.badge("ZONES", z and S.coins >= z.price and (not z.rebirth or S.rebirths > 0)); HUD.badge("MORE", S.seenNew < #require(Sh.Config).Whatsnew)
		local ev = R.event(x.now); HUD.pill("ev", ev and ev.n .. " ends in " .. R.time(ev.stop - x.now), 0xc81e2e)
		local w = x.weather and D.find(D.WEATHER, x.weather); HUD.pill("wx", w and w.n .. ": " .. D.MID[w.mut].n .. " burgers", w and 0x3a6ad0)
		HUD.pill("abuse", x.abuse and "ADMIN ABUSE x2 " .. R.time(workspace:GetAttribute("AbuseEnd") - workspace:GetServerTimeNow()), 0xd8101a)
		HUD.pill("duel", duel and duel.names[1] .. "  " .. duel.score[1] .. " - " .. duel.score[2] .. "  " .. duel.names[2] .. (duel.ends and "   " .. R.time(duel.ends - os.clock()) or ""), 0x8a1a3a)
		if C.zone() then local left, cnt = {}, {}; for _, id in S.recipes do for _, i in D.BID[id].ing do cnt[i] = (cnt[i] or 0) + 1 end end; for i, n in cnt do local m = n - (S.bag[i] or 0); if m > 0 then left[i] = m end end; HUD.need(left); HUD.pill("bag", "BAG " .. R.bagCount(S) .. "/" .. R.bagCap(S), R.bagCount(S) >= R.bagCap(S) and 0xd8101a or 0x189a88) else HUD.need(nil); HUD.pill("bag", nil) end
		if C.zone() and S.tut >= 99 and next(R.needed(S)) == nil and #S.recipes > 0 then HUD.pill("ready", "GOT IT ALL! GO HOME AND BOIL", 0x2f9a2a) else HUD.pill("ready", nil) end
	end
end)
C.act("ready")
