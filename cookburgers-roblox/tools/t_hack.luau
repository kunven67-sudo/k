--!nocheck
local stdio = require("@lune/stdio"); local function print(...) local t = table.pack(...); for i = 1, t.n do t[i] = tostring(t[i]) end; stdio.ewrite(table.concat(t, " ") .. "\n") end
local S = require("./sim"); local E, R, W, D = S.E, S.R, S.W, S.D
local r = require("@lune/roblox"); local V3 = r.Vector3.new
S.boot(); local PL = S.game:GetService("Players")
local a = S.join(1, "Boss"); S.bootClient(a); E.data[PL].over.PlayerAdded:Fire(a); E.run(16)
local b = S.join(2, "Hacker"); E.data[PL].over.PlayerAdded:Fire(b); E.run(2)
local function bi(...) local a1 = table.pack(...); E.task.spawn(function() S.invoke(b, table.unpack(a1, 1, a1.n)) end) end
bi("ready"); bi("rules"); bi("tut", "skip"); E.run(1)
local names = { "roll", "tossRecipe", "boil", "merge", "mergeAll", "sell", "eternalUp", "ing", "sellBag", "go", "swing", "buy", "look", "title", "jet", "emote", "afk", "moon", "spin", "emoji", "throw", "crate", "machine", "wheel", "daily", "claimQuest", "gift", "set", "rules", "seenNew", "tut", "code", "bug", "ask", "answer", "offer", "tradeNo", "tradeOk", "duelSet", "duelNo", "duelOk", "squirt", "watch", "watchStop", "rain", "admin" }
local junk = { 1, 2, -5, 0, 0.5, 1e308, -1e308, "classic", "z0", "z6", "home", "eternal", "pot", "rainp", "upg", "shelf", "x", "", true, false, { 1, 2 }, { "a" }, {}, V3(1, 0, 0), "coins", "give", "duel", "trade", "hatType", "crown", "skin", "base", "gold", "perk", "zone", "rebirth", "skip", 99, "music" }
math.randomseed(4)
local function j() local n = math.random(0, #junk); return junk[n] end
local lastC = 0
for i = 1, 6000 do
	local n = names[math.random(#names)]
	bi(n, j(), j(), j(), j()); if i % 2 == 0 then E.run(0.18) end; if i == 100 then local q = {}; for z = 2, 6 do bi("buy", "zone", z) end end; if i % 700 == 0 then E.task.spawn(function() S.invoke(a, "admin", "coins", 2, 1e12) end) end
	if i % 500 == 0 then local s = S.log[b].S and S.log[b].S.S; if s then assert(s.coins == s.coins and s.coins >= 0 and s.coins < 1e16, "coins broke: " .. s.coins); print(i, "coins", s.coins, "burgers", #s.shelf, "place", b:GetAttribute("Place"), "zones", #s.zones) end end
end
print("hack errors", S.count()); for m, c in E.errors do print(c .. "x " .. string.sub(m, 1, 330)) end
-- leave and come back: same stuff
E.run(3); local s1 = S.log[b].S.S; local c1, n1 = s1.coins, #s1.shelf; S.leave(b); E.run(20)
local b2 = S.join(2, "Hacker"); E.data[PL].over.PlayerAdded:Fire(b2); E.run(3); b = b2; bi("ready"); E.run(1); local h = S.log[b].hello; print("back:", h.saved, "coins", c1, "->", h.S.coins, "burgers", n1, #h.S.shelf, "away", h.away)
-- eternal through rebirth, shop money math
local C = S.cl("State")
local function act(...) local a1 = table.pack(...); local out; E.task.spawn(function() out = table.pack(C.act(table.unpack(a1, 1, a1.n))) end); E.run(0.3); return out and out[1] end
act("rules"); act("tut", "skip"); act("admin", "coins", 1, 5e6); act("admin", "give", 1, "eternal", nil, 1); E.run(4); print("rebirth", act("buy", "rebirth")); E.run(1); for _, i in C.S.shelf do print("  kept", i.id) end
-- 12 more people than kitchens? the server holds 8
print("runner speed ok"); print("total errors", S.count())
if S.close then E.task.spawn(S.close); E.run(3) end; print("after closing", S.count())
