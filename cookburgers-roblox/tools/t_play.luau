--!nocheck
local stdio = require("@lune/stdio"); local function print(...) local t = table.pack(...); for i = 1, t.n do t[i] = tostring(t[i]) end; stdio.ewrite(table.concat(t, " ") .. "\n") end
local S = require("./sim"); local E, R, W, D = S.E, S.R, S.W, S.D
local V = vector and nil
local r = require("@lune/roblox"); local V3 = r.Vector3.new
local function say(...) print(string.format("[%.1f]", E.now), ...) end
S.boot(); local PL = S.game:GetService("Players")
local a = S.join(1, "Boss"); S.bootClient(a); E.data[PL].over.PlayerAdded:Fire(a); E.run(2)
local b = S.join(2, "Buddy"); E.data[PL].over.PlayerAdded:Fire(b); E.run(1)
S.b = b; E.task.spawn(function() S.invoke(b, "ready") end); E.run(14)
local C, HUD, St, P = S.cl("State"), S.cl("Hud"), S.cl("Stage"), S.cl("Panels")
say("hello", C.S and C.S.coins, "panel", HUD.panel, "place", C.place())
local function bi(...) local a1 = table.pack(...); E.task.spawn(function() S.invoke(S.b, table.unpack(a1, 1, a1.n)) end) end
local function act(...) local a1 = table.pack(...); local out; E.task.spawn(function() out = table.pack(C.act(table.unpack(a1, 1, a1.n))) end); E.run(0.1); return out and out[1] end
act("rules"); HUD.close(); E.run(1)
local k = W.kitchenCF(a:GetAttribute("Kitchen"))
local function go(p, cf) S.at(p, cf.Position + V3(0, 3.6, 0)) end
act("tut", 2); go(a, k * r.CFrame.new(W.DICE) * r.CFrame.new(2, 0, 3)); E.run(1); say("recipe roll", act("roll")); E.run(5); say("recipes", table.concat(C.S.recipes, ","), "tut", C.S.tut)
act("go", "z0"); E.run(8); local n = 0; for _ in St.runners do n += 1 end; say("in farm, runners", n, C.place())
local tries = 0
while C.S.tut == 4 and tries < 900 do tries += 1; local need = R.needed(C.S); for _, q in St.runners do if need[q.ing] then S.at(a, W.zonePos(0) + V3(q.tx + 1, 3.6, q.tz + 1)); E.run(0.05); act("swing", -0.7, -0.7); break end end; E.run(0.35) end
say("caught it all after", tries, "tut", C.S.tut, "bag", R.bagCount(C.S))
act("go", "home"); go(a, k * r.CFrame.new(W.POT) * r.CFrame.new(-2, 0, 3)); E.run(0.5); say("boil", act("boil", "classic")); E.run(7); say("shelf", #C.S.shelf, "tut", C.S.tut)
act("tut", 9); say("merge", act("merge", C.S.shelf[1].k, C.S.shelf[2].k)); E.run(4); act("tut", 99); E.run(4); say("tut", C.S.tut, "shelf", #C.S.shelf, "coins", C.S.coins)
-- admin gives, then every window opens
act("admin", "coins", 1, 1e12); act("admin", "coins", 2, 1e9)
for _, x in { { "bacon", "fire", 5 }, { "gingerb", "rainbow", 1 }, { "eternal", nil, 1 }, { "cheese", "galaxy", 3 }, { "cheese", nil, 3 } } do act("admin", "give", 1, x[1], x[2], x[3]); act("admin", "give", 2, x[1], x[2], x[3]) end
E.run(25)
bi("tut", "skip")
say("shelf", #C.S.shelf, "rank", C.rank)
local function flatten() for id, d in HUD.defs do if id ~= "one" and id ~= "burger" and id ~= "trade" and id ~= "duel" and id ~= "duelover" then HUD.open(id); local tabs = type(d.tabs) == "function" and d.tabs() or d.tabs; for _, t in tabs or {} do HUD.open(id, t); E.run(0.1) end; HUD.close() end end end
E.task.spawn(flatten); E.run(6); say("all windows drawn, errors so far", S.count())
P.near(b); E.run(0.2); HUD.close()
-- shop
for _, x in { { "pot", "rainp" }, { "dice", "raindice" }, { "net", "vacuum" }, { "upg", "shelf" }, { "upg", "boots" }, { "upg", "bag" }, { "upg", "boil" }, { "base", "gold" }, { "jet" }, { "emote", "default" }, { "emoji", "fire" }, { "afk", "juggle" } } do act("buy", x[1], x[2]) end
for _, d in D.DECOR do act("buy", "decor", d.id) end
for i = 2, 6 do act("buy", "zone", i); E.run(4.5) end
for _, x in { { "hatType", "bunhat" }, { "pet", "bacon" }, { "back", "none" }, { "skin", 0x7a4a2a }, { "body", "spiky" } } do act("look", x[1], x[2]) end
act("title", "Merge Master"); act("jet", true); E.run(1); act("jet", false); say("pot", C.S.pot, "zones", #C.S.zones, "decor ok")
for _, e in D.EMOTES do act("admin", "coins", 1, 1e9); act("buy", "emote", e.id); act("emote", e.id); E.run(1.2) end
for _, e in D.EMOJIS do act("emoji", e.id) end; act("afk", true); E.run(2); act("throw", V3(0, 0, 1)); E.run(3); act("moon"); act("spin")
-- luck
E.task.spawn(function() P.crate(3, false) end); E.run(12); local w = act("wheel"); say("wheel", w and w.i); local mm = act("machine"); say("machine", mm and mm.it.id); say("daily", act("daily") ~= nil, "code", act("code", "burger"), act("code", "burger")); E.run(10)
-- weather + parties
for _, x in D.WEATHER do act("admin", "weather", x.id); E.run(2.5) end
for _, x in D.PARTIES do act("admin", "party", x.id); E.run(4) end
act("admin", "abuse", 5); E.run(2); act("admin", "notice", "hi all"); act("admin", "say", "hi"); act("admin", "role", "Zed", "mod"); act("admin", "warn", 2); act("admin", "bring", 2); act("bug", "the pot is blue"); act("rain"); E.run(3); act("admin", "party"); act("admin", "abuse", 0)
-- every zone
for z = 0, 5 do act("go", "z" .. z); E.run(6) end; act("go", "home"); E.run(1)
-- trade
bi("ask", 1, "trade"); E.run(0.5); act("answer", 2, "trade", true); E.run(0.3); say("trade window", HUD.panel)
local k1 = C.S.shelf[1].k; local bs = S.log[b].S.S; local k2 = bs.shelf[1].k; local ida, idb = C.S.shelf[1].id, bs.shelf[1].id; local na, nb = #C.S.shelf, #bs.shelf
act("offer", { k1 }, 500); bi("offer", { k2 }, 0); say("sell while locked", act("sell", k1)); act("tradeOk"); E.run(2.3); act("tradeOk"); E.run(2.5); bi("tradeOk"); E.run(3)
say("trade done", S.log[b].tradeEnd and S.log[b].tradeEnd.ok, na, #C.S.shelf, nb, #S.log[b].S.S.shelf); E.run(6)
-- duel
E.run(4); bi("ask", 1, "duel"); E.run(0.3); act("answer", 2, "duel", true); E.run(0.3); say("duel window", HUD.panel)
bs = S.log[b].S.S; na, nb = #C.S.shelf, #bs.shelf
act("duelSet", "mode", "bm"); act("duelSet", "bet", C.S.shelf[2].k); bi("duelSet", "bet", bs.shelf[1].k); E.run(2.3); act("duelOk"); E.run(2.3); bi("duelOk"); E.run(8)
say("duel on", C.place(), HUD.panel); local ar = W.arenaPos(1)
local side = S.log[b].duelStart.side; local me = side == 1 and 1 or -1 -- my base is on this side
S.at(a, ar + V3(0, 3.6, 0)); S.at(b, ar + V3(2, 3.6, 0)); act("swing", 1, 0); E.run(0.6); act("squirt", 1, 0); E.run(3); bi("swing", -1, 0); E.run(1)
for i = 1, 3 do S.at(b, ar + V3(0, 3.6, 20)); S.at(a, ar + V3(-me * 14 * 2.4, 3.6, 0)); E.run(0.4); S.at(a, ar + V3(me * 14 * 2.4, 3.6, 0)); E.run(7.5) end
say("duel over", HUD.panel, "wins", C.S.dwins, "shelf", na, #C.S.shelf, nb, #S.log[b].S.S.shelf); HUD.close(); E.run(5); say("place", C.place())
-- a duel where they leave: my win
bi("ask", 1, "duel"); E.run(4); bi("ask", 1, "duel"); act("answer", 2, "duel", true); E.run(0.2); act("duelSet", "bet", C.S.shelf[1].k); bi("duelSet", "bet", S.log[b].S.S.shelf[1].k); E.run(2.2); act("duelOk"); E.run(2.2); bi("duelOk"); E.run(9); S.leave(b); E.run(8); say("they left, wins", C.S.dwins, C.place())
-- rebirth, save, come back
E.run(5); say("rebirth", act("buy", "rebirth"), C.S.rebirths, "zones", #C.S.zones); act("buy", "perk", "luck"); E.run(5); say("eternal kept", C.S.shelf[2] and C.S.shelf[2].id)
E.run(95); local coins = C.S.coins; S.leave(a); E.run(1)
for n2, t in S.stores do local c = 0; for _ in t do c += 1 end; say("store", n2, c) end
local js = S.stores[next(S.stores)]
say("ERRORS:", S.count()); for m, c in E.errors do print(c .. "x", string.sub(m, 1, 400)) end
say("skipped engine functions:"); for q in E.warn do print("  " .. q) end; print("messages sent", S.sent, "sounds", E.sounds)
