--!nocheck
local stdio = require("@lune/stdio"); local function print(...) local t = table.pack(...); for i = 1, t.n do t[i] = tostring(t[i]) end; stdio.ewrite(table.concat(t, " ") .. "\n") end
local LOOK = require("./cf").lookAt; local process = require("@lune/process"); local phone = process.args[1] == "phone"
local OUT = "/tmp/claude-0/s/780576486193/scratchpad/shots/" .. (phone and "m_" or "")
local S = require("./sim"); local E, R, W, D = S.E, S.R, S.W, S.D; local snap = require("./snap")
local r = require("@lune/roblox"); local V3, CF = r.Vector3.new, r.CFrame.new
S.touch = phone; E.data[S.cam].p.ViewportSize = phone and r.Vector2.new(844, 390) or r.Vector2.new(1280, 720)
S.boot(); local PL = S.game:GetService("Players")
local a = S.join(1, "Chef"); S.bootClient(a); E.data[PL].over.PlayerAdded:Fire(a); E.run(2)
local b = S.join(2, "Buddy"); E.data[PL].over.PlayerAdded:Fire(b); E.run(16)
local function bi(...) local a1 = table.pack(...); E.task.spawn(function() S.invoke(b, table.unpack(a1, 1, a1.n)) end) end
bi("ready"); bi("tut", "skip")
local C, HUD, St, P = S.cl("State"), S.cl("Hud"), S.cl("Stage"), S.cl("Panels")
local function act(...) local a1 = table.pack(...); local out; E.task.spawn(function() out = table.pack(C.act(table.unpack(a1, 1, a1.n))) end); E.run(0.1); return out and out[1] end
local function shot(n, cam, o) E.run(0.05); snap.save(S, HUD, OUT .. n .. ".json", cam, o); print("saved", n) end
local bgcam; local function win(n, id, tab) HUD.open(id, tab); E.run(0.4); shot(n, bgcam); HUD.close() end
act("rules"); C.S.rulesOK = true; HUD.close(); E.run(1)
local k = W.kitchenCF(a:GetAttribute("Kitchen")); local function kc(x, y, z, lx, ly, lz) return CFrame and nil or LOOK((k * CF(x, y, z)).Position, (k * CF(lx, ly, lz)).Position) end
S.at(a, (k * CF(0, 3.6, 12)).Position)
act("tut", 2); E.run(0.6); shot("tut", kc(4, 13, 36, 0, 4, 0))
act("tut", "skip"); act("admin", "coins", 1, 3.4e7); act("admin", "coins", 2, 1e8)
for _, x in { { "bacon", "fire", 5 }, { "gingerb", "rainbow", 2 }, { "cheese", "galaxy", 3 }, { "cheese", nil, 3 }, { "donut", nil, 1 }, { "pizza", "gold", 2 }, { "sushi", nil, 4 }, { "triple", "electric", 1 } } do act("admin", "give", 1, x[1], x[2], x[3]); act("admin", "give", 2, x[1], x[2], x[3]) end
E.run(12); shot("card", kc(4, 13, 36, 0, 4, 0)); E.run(30)
for _, x in { "flowers", "lamp", "flag", "gnome", "statue", "xtree" } do act("buy", "decor", x) end; act("buy", "pot", "goldp"); act("buy", "dice", "golddice"); act("buy", "zone", 2); E.run(5); act("buy", "zone", 3); E.run(8); act("look", "pet", "bacon"); act("look", "hatType", "bunhat"); bi("look", "body", "spiky"); bi("look", "shirt", 0xe0263f); bi("title", "Merge Master")
for i = 1, 3 do C.S.recipes[i] = ({ "deluxe", "bbq", "pickleburger" })[i] end
S.at(b, (k * CF(7, 3.6, 17)).Position); E.run(6); act("emote", "cheer"); E.run(0.8); shot("home", kc(5, 15, 40, 0, 4.5, 0))
shot("plaza", LOOK(V3(70, 40, 85), V3(0, 4, 0)), { far = 130, fov = 65 })
S.at(a, (k * CF(12, 3.6, 8)).Position); for i = 1, 4 do act("roll"); E.run(4.5) end
act("go", "z0"); E.run(9); S.at(a, W.zonePos(0) + V3(0, 3.6, 4)); E.run(1.5); shot("farm", LOOK(W.zonePos(0) + V3(4, 17, 34), W.zonePos(0) + V3(0, 2, -4)))
act("go", "z2"); E.run(9); S.at(a, W.zonePos(2) + V3(0, 3.6, 4)); act("swing", 0, -1); E.run(0.15); shot("beach", LOOK(W.zonePos(2) + V3(-12, 15, 30), W.zonePos(2) + V3(0, 2, -4)))
act("go", "home"); E.run(2)
if not phone then act("admin", "weather", "rainbow"); E.run(1) ; end
bgcam = kc(5, 15, 40, 0, 4.5, 0); for _, w in { { "shelf", "shelf" }, { "recipes", "recipes" }, { "upg", "shop", "UPGRADES" }, { "pots", "shop", "POTS" }, { "emotesh", "shop", "EMOTES" }, { "zones", "zones" }, { "index", "index", "COMMON" }, { "daily", "daily", "REWARDS" }, { "quests", "daily", "QUESTS" }, { "wheel", "luck", "WHEEL" }, { "machine", "luck", "BURGER MACHINE" }, { "crates", "luck", "CRATES" }, { "look", "look", "BODY" }, { "hats", "look", "HATS" }, { "players", "players" }, { "admin", "admin", "GIVE" }, { "events", "admin", "EVENTS" }, { "faces", "emotes", "FACES" }, { "bag", "bag" }, { "set", "more", "SETTINGS" }, { "top", "top", "THIS SERVER" } } do if not phone or table.find({ "shelf", "upg", "zones", "wheel", "look", "recipes", "machine" }, w[1]) then win(w[1], w[2], w[3]) end end
-- trade + duel
bi("ask", 1, "trade"); E.run(0.3); shot("ask", kc(5, 15, 40, 0, 4.5, 0)); HUD.answer(true); E.run(0.3); act("offer", { C.S.shelf[2].k, C.S.shelf[3].k }, 50000); bi("offer", { S.log[b].S.S.shelf[2].k }, 1000); E.run(2.5); shot("trade"); act("tradeNo"); E.run(4)
bi("ask", 1, "duel"); E.run(0.3); HUD.answer(true); E.run(0.3); act("duelSet", "bet", C.S.shelf[2].k); bi("duelSet", "bet", S.log[b].S.S.shelf[4].k); E.run(2.3); shot("duelset"); act("duelOk"); E.run(2.3); bi("duelOk"); E.run(1.5); local rt = a.Character.HumanoidRootPart; shot("faceoff", LOOK((rt.CFrame * CF(3, 1.6, -9)).Position, rt.Position + V3(0, 1.6, 0)))
E.run(6.5); local ar = W.arenaPos(1); S.at(a, ar + V3(-2, 3.6, 2)); S.at(b, ar + V3(3, 3.6, 0)); act("swing", 1, 0); E.run(0.15); shot("duel", LOOK(ar + V3(-6, 18, 42), ar + V3(0, 2, 0)))
print("errors", S.count())
