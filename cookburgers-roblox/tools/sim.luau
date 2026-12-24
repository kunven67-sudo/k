--!nocheck
-- Plays the whole game with two pretend players: server code + screen code, catching every error
local E = require("./engine"); local r = require("@lune/roblox"); local fs = require("@lune/fs"); local luau = require("@lune/luau"); local serde = require("@lune/serde"); local dt0 = require("@lune/datetime")
local ROOT = "/home/user/k/cookburgers-roblox/src/"
local DATA, V, CF = E.data, r.Vector3.new, r.CFrame.new
local S = { errors = E.errors }
local game_ = E.raw("DataModel"); S.game = game_
local svc = {}
local function service(n) if not svc[n] then local ok = pcall(function() svc[n] = E.raw(n) end); E.setParent(svc[n], game_) end return svc[n] end
DATA[game_].over = { GetService = function(_, n) return service(n) end, BindToClose = function(_, f) S.close = f end, CreatorId = 1, CreatorType = r.Enum.CreatorType.User, JobId = "job1" }
local ws = service("Workspace"); DATA[ws].Name = "Workspace"
DATA[ws].over = { GetServerTimeNow = function() return S.T0 + E.now end }
S.T0 = dt0.now().unixTimestamp; S.ws = ws
local cam = E.raw("Camera"); E.setParent(cam, ws); DATA[ws].p.CurrentCamera = cam; S.cam = cam
-- http, text, run, etc
DATA[service("HttpService")].over = { JSONEncode = function(_, t) return serde.encode("json", t) end, JSONDecode = function(_, s) return serde.decode("json", s) end }
DATA[service("TextService")].over = { FilterStringAsync = function(_, t) return { GetNonChatStringForBroadcastAsync = function() return t end } end }
local hb = {}; for _, n in { "Heartbeat", "PreSimulation", "RenderStepped" } do hb[n] = E.signal() end
DATA[service("RunService")].over = { Heartbeat = hb.Heartbeat, PreSimulation = hb.PreSimulation, RenderStepped = hb.RenderStepped, IsStudio = function() return S.studio == true end, IsServer = function() return true end }
table.insert(E.frame, function(dt) hb.PreSimulation:Fire(dt); hb.Heartbeat:Fire(dt); hb.RenderStepped:Fire(dt) end)
DATA[service("TweenService")].over = { Create = function(_, o, info, props) for k in props do local _ = o[k] end; local t = E.raw("Tween"); DATA[t].run = function() local a = {}; for k in props do a[k] = o[k] end; for k, v in props do pcall(function() if not DATA[o].dead then o[k] = v end end) end end return t end }
DATA[service("StarterGui")].over = { SetCoreGuiEnabled = function() end, SetCore = function() end }
DATA[service("PolicyService")].over = { GetPolicyInfoForPlayerAsync = function() return { ArePaidRandomItemsRestricted = false } end }
DATA[service("MarketplaceService")].over = { UserOwnsGamePassAsync = function() return false end, PromptGamePassPurchase = function() end, PromptProductPurchase = function() end }
DATA[service("MessagingService")].over = { PublishAsync = function(_, t, d) for _, f in S.subs or {} do E.task.spawn(f, { Data = d }) end end, SubscribeAsync = function(_, t, f) S.subs = S.subs or {}; table.insert(S.subs, f) end }
local stores = {}; S.stores = stores
local function store(n) stores[n] = stores[n] or {}; local t = stores[n]; return { GetAsync = function(_, k) return t[k] and serde.decode("json", t[k]).v end, SetAsync = function(_, k, v) assert(k and v ~= nil); if type(v) == "number" then assert(v == math.floor(v) and math.abs(v) < 2 ^ 53, "ordered store needs whole numbers") end; t[k] = serde.encode("json", { v = v }) end, UpdateAsync = function(_, k, f) local o = t[k] and serde.decode("json", t[k]).v; local v = f(o); if v ~= nil then S.check(v, "save"); t[k] = serde.encode("json", { v = v }) end return v end, GetSortedAsync = function(_, asc, n2) local l = {}; for k, v in t do table.insert(l, { key = k, value = serde.decode("json", v).v }) end; table.sort(l, function(a, b) return a.value > b.value end) return { GetCurrentPage = function() return l end } end } end
DATA[service("DataStoreService")].over = { GetDataStore = function(_, n) return store(n) end, GetOrderedDataStore = function(_, n) return store(n) end }
-- what Roblox lets you send: no mixed tables, no holes
function S.check(t, where, path) path = path or ""
	if type(t) ~= "table" then local k = typeof(t); if k == "function" or k == "thread" or k == "userdata" and not DATA[t] then error(where .. ": can't send a " .. k .. " at " .. path) end; if t ~= t or t == math.huge then error(where .. ": broken number at " .. path) end return end
	local n, s, mx = 0, 0, 0; for k, v in t do if type(k) == "number" then n += 1; mx = math.max(mx, k) else assert(type(k) == "string", where .. ": bad key at " .. path); s += 1 end; S.check(v, where, path .. "." .. tostring(k)) end
	if n > 0 and s > 0 then error(where .. ": mixed table at " .. path) end; if mx ~= n then error(where .. ": list with holes at " .. path) end
end
local function copy(t) if type(t) ~= "table" then return t end; local o = {}; for k, v in t do o[k] = copy(v) end return o end
-- remotes
E.METH.FireClient = function(o, p, ...) S.check({ ... }, DATA[o].Name); S.sent = (S.sent or 0) + 1; local a = table.pack(...); for i = 1, a.n do a[i] = copy(a[i]) end; if p == S.p1 then DATA[o].ev.OnClientEvent = DATA[o].ev.OnClientEvent or E.signal(); DATA[o].ev.OnClientEvent:Fire(table.unpack(a, 1, a.n)) else S.other(p, DATA[o].Name, table.unpack(a, 1, a.n)) end end
E.METH.FireAllClients = function(o, ...) for _, p in S.players do E.METH.FireClient(o, p, ...) end end
function S.invoke(p, ...) for i = 2, select("#", ...) do S.check((select(i, ...)), "call " .. tostring((...))) end; local d = service("ReplicatedStorage").Net.Do; local a = table.pack(d.OnServerInvoke(p, ...)); for i = 1, a.n do if a[i] ~= nil then S.check(a[i], "answer") end; a[i] = copy(a[i]) end return table.unpack(a, 1, a.n) end
E.METH.InvokeServer = function(o, ...) return S.invoke(S.p1, ...) end
S.log = {}
function S.other(p, kind, m) if kind == "Ev" then S.log[p] = S.log[p] or {}; S.log[p][m.t] = m end end
-- players
S.players = {}
local PL = service("Players")
DATA[PL].over = { GetPlayers = function() return table.clone(S.players) end, PlayerAdded = E.signal(), PlayerRemoving = E.signal(), GetPlayerByUserId = function(_, id) for _, p in S.players do if p.UserId == id then return p end end end, GetNameFromUserIdAsync = function(_, id) return "Player" .. id end, GetUserIdFromNameAsync = function(_, n) return 77 end, BanAsync = function() S.banned = true end, UnbanAsync = function() end }
function S.join(id, name)
	local p = E.raw("Player"); DATA[p].Name = name; DATA[p].over = { UserId = id, DisplayName = name, CharacterAdded = E.signal(), Kick = function() S.leave(p) end, LoadCharacter = function() if p.Character then p.Character:Destroy() end; local c = service("StarterPlayer").StarterCharacter:Clone(); DATA[c].Name = name; DATA[p].p.Character = c; c.PrimaryPart = c.HumanoidRootPart; c.Parent = ws; DATA[c.Humanoid].over = { FloorMaterial = r.Enum.Material.Plastic, MoveDirection = V(0, 0, 0), SetStateEnabled = function() end }; DATA[p].over.CharacterAdded:Fire(c) end }
	local pg = E.raw("PlayerGui"); DATA[pg].Name = "PlayerGui"; E.setParent(pg, p); E.setParent(p, PL); table.insert(S.players, p)
	return p
end
function S.leave(p) local i = table.find(S.players, p); if i then DATA[PL].over.PlayerRemoving:Fire(p); table.remove(S.players, i); if p.Character then p.Character:Destroy() end; E.setParent(p, nil) end end
function S.at(p, pos) local rt = p.Character.HumanoidRootPart; p.Character:PivotTo(CF(pos) * rt.CFrame.Rotation) end
-- code loading
local U = { TextSize = 1 }
local base = { game = game_, workspace = ws, Instance = E.Instance, Vector3 = r.Vector3, Vector2 = r.Vector2, CFrame = require("./cf"), Color3 = r.Color3, UDim2 = r.UDim2, UDim = r.UDim, Enum = r.Enum, NumberSequence = r.NumberSequence, NumberSequenceKeypoint = r.NumberSequenceKeypoint, ColorSequence = r.ColorSequence, ColorSequenceKeypoint = r.ColorSequenceKeypoint, NumberRange = r.NumberRange, BrickColor = r.BrickColor, PhysicalProperties = r.PhysicalProperties, Font = r.Font, Rect = r.Rect, TweenInfo = { new = function(t) assert(type(t) == "number") return {} end }, task = E.task,
	typeof = function(x) if type(x) == "userdata" and DATA[x] then return "Instance" end return typeof(x) end, delay = nil, wait = nil, spawn = nil }
base.os = { time = function(t) return math.floor(S.T0 + E.now) end, clock = function() return 1000 + E.now end, date = os.date }
base.Random = { new = function(seed)
	local s = (seed or math.random(1, 2 ^ 30)) % 2147483647; if s <= 0 then s = 12345 end; local o = {}
	local function n() s = (s * 48271) % 2147483647 return s / 2147483647 end
	function o:NextNumber(a, b) local v = n() return a and a + (b - a) * v or v end
	function o:NextInteger(a, b) assert(a <= b, "NextInteger: empty range") return math.floor(a + n() * (b - a + 1)) end
	return o end }
local src, SRC = {}, {}
local function script_(cls, name, par, path) local s = E.raw(cls); DATA[s].Name = name; E.setParent(s, par); src[s] = path; SRC[path] = SRC[path] or fs.readFile(ROOT .. path .. ".luau") return s end
local function runIn(ctx, s) local env = table.clone(base); env.script = s; env.require = function(m) if ctx[m] == nil then ctx[m] = runIn(ctx, m) end return ctx[m] end; return luau.load(SRC[src[s]], { debugName = src[s], environment = env, injectGlobals = true })() end
local RS = service("ReplicatedStorage"); local sh = E.raw("Folder"); DATA[sh].Name = "Shared"; E.setParent(sh, RS)
for _, n in { "Data", "Build", "Burger", "Char", "Config", "Rules", "World" } do script_("ModuleScript", n, sh, "shared/" .. n) end
for _, n in { "State", "Sound", "UI", "People", "Stage", "Hud", "Panels", "Main.client" } do SRC["client/" .. n] = fs.readFile(ROOT .. "client/" .. n .. ".luau") end
S.server, S.client = {}, {}
S.R = runIn(S.server, sh.Rules); S.W = runIn(S.server, sh.World); S.D = runIn(S.server, sh.Data)
local map, obs = S.W.build(ws); local v = E.raw("StringValue"); DATA[v].Name = "ZoneRocks"; v.Value = serde.encode("json", obs); E.setParent(v, sh)
local sf = E.raw("Folder"); E.setParent(sf, service("ServerScriptService")); script_("ModuleScript", "Store", sf, "server/Store"); local main = script_("Script", "Main", sf, "server/Main.server")
function S.boot() E.task.spawn(function() runIn(S.server, main) end); E.run(0.3) end
function S.bootClient(p) S.p1 = p; DATA[PL].over.LocalPlayer = p; DATA[PL].p.LocalPlayer = p
	local uis = service("UserInputService"); DATA[uis].over = { TouchEnabled = S.touch == true, KeyboardEnabled = S.touch ~= true, InputBegan = E.signal(), JumpRequest = E.signal() }
	local f = E.raw("Folder"); E.setParent(f, p); for _, n in { "State", "Sound", "UI", "People", "Stage", "Hud", "Panels" } do script_("ModuleScript", n, f, "client/" .. n) end
	local ls = script_("LocalScript", "Main", f, "client/Main.client"); S.cl = function(n) return S.client[f[n]] end
	E.task.spawn(function() runIn(S.client, ls) end) end
function S.count() local n = 0; for _ in E.errors do n += 1 end return n end
S.E = E
return S
