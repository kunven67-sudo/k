--!nocheck
local stdio = require("@lune/stdio"); local function print(...) local t = table.pack(...); for i = 1, t.n do t[i] = tostring(t[i]) end; stdio.ewrite(table.concat(t, " ") .. "\n") end
-- A small stand-in for Roblox: real property names and types are checked against the official list, time is simulated.
local r = require("@lune/roblox"); local fs = require("@lune/fs"); local serde = require("@lune/serde"); local luau = require("@lune/luau")
local API = serde.decode("json", fs.readFile("/tmp/claude-0/s/780576486193/scratchpad/tools/classes.json"))
local E = { errors = {}, now = 0, warn = {} }
local function member(cls, k) local c = API[cls]; while c do if c.m[k] then return c.m[k] end; c = API[c.s] end return nil end
local function isa(cls, w) while cls and API[cls] do if cls == w then return true end; cls = API[cls].s end return false end
-- ===== threads =====
local queue = {}
local function report(th, e) local m = tostring(e) .. "\n" .. debug.traceback(th); if not E.errors[m] then E.errors[m] = 0; print("ERROR " .. m) end; E.errors[m] += 1 end
local function resume(th, ...) if coroutine.status(th) == "dead" then return end; local ok, e = coroutine.resume(th, ...); if not ok then report(th, e) end end
local task = {}
function task.spawn(f, ...) local th = type(f) == "thread" and f or coroutine.create(f); resume(th, ...) return th end
task.defer = task.spawn
function task.delay(t, f, ...) local a = table.pack(...); local th = coroutine.create(function() f(table.unpack(a, 1, a.n)) end); table.insert(queue, { E.now + (t or 0), th, 0 }) return th end
function task.wait(t) local th = coroutine.running(); local s = E.now; table.insert(queue, { E.now + math.max(t or 0, 1 / 30), th, s }); coroutine.yield(); return E.now - s end
function task.cancel() end
-- ===== signals =====
local function signal()
	local s = { l = {} }
	function s:Connect(f) assert(type(f) == "function", "Connect needs a function"); local c = { f = f, Connected = true }; function c:Disconnect() c.Connected = false; local i = table.find(s.l, c); if i then table.remove(s.l, i) end end; table.insert(s.l, c) return c end
	function s:Once(f) local c; c = s:Connect(function(...) c:Disconnect(); f(...) end) return c end
	function s:Wait() local th = coroutine.running(); s:Once(function(...) resume(th, ...) end) return coroutine.yield() end
	function s:Fire(...) for _, c in table.clone(s.l) do task.spawn(c.f, ...) end end
	return s
end
E.signal = signal
-- ===== instances =====
local mt = {}
local DATA = setmetatable({}, { __mode = "k" })
local V3, CF, U2, V2, C3 = r.Vector3, r.CFrame, r.UDim2, r.Vector2, r.Color3
local DEF = { Vector3 = V3.new(), Vector2 = V2.new(), UDim2 = U2.new(), UDim = r.UDim.new(0, 0), CFrame = CF.new(), Color3 = C3.new(1, 1, 1), string = "", bool = false, float = 0, double = 0, int = 0, int64 = 0 }
local SPEC = { Transparency = 0, Visible = true, Enabled = true, Volume = 0.5, PlaybackSpeed = 1, Scale = 1, WalkSpeed = 16, Health = 100, Size = nil, Text = "", BackgroundTransparency = 0, TextTransparency = 0, ImageTransparency = 0, FieldOfView = 70, ViewportSize = V2.new(1280, 720), ZIndex = 1, Active = false }
local TY = { string = "string", bool = "boolean", float = "number", double = "number", int = "number", int64 = "number" }
local function id(o) return DATA[o] end
local METH, INIT = {}, {}
local function rawnew(cls) local o = newproxy(true); local m = getmetatable(o); for k, v in mt do m[k] = v end; DATA[o] = { cls = cls, p = {}, ch = {}, ev = {}, attr = {}, o = o, Name = cls } return o end
local function ev(o, k) local d = DATA[o]; d.ev[k] = d.ev[k] or signal(); return d.ev[k] end
local function setParent(o, p)
	local d = DATA[o]; local was = d.parent
	if d.dead and p then error("The Parent property of " .. d.Name .. " is locked (it was destroyed)", 3) end
	if was then local i = table.find(DATA[was].ch, o); if i then table.remove(DATA[was].ch, i) end end
	d.parent = p
	if p then local a = p; while a do if a == o then error("circular parent", 3) end; a = DATA[a].parent end; table.insert(DATA[p].ch, o); if DATA[p].ev.ChildAdded then DATA[p].ev.ChildAdded:Fire(o) end end
end
mt.__index = function(o, k)
	local d = DATA[o]
	if k == "Name" then return d.Name elseif k == "Parent" then return d.parent elseif k == "ClassName" then return d.cls end
	local m = member(d.cls, k)
	if d.over and d.over[k] ~= nil then return d.over[k] end
	if METH[k] and (m == nil or m[1] == "F") and (m or member("Instance", k)) then return METH[k] end
	if m then
		if m[1] == "P" then
			local v = d.p[k]; if v ~= nil then return v end
			if k == "Position" and isa(d.cls, "BasePart") then return (d.p.CFrame or CF.new()).Position end
			if SPEC[k] ~= nil then return SPEC[k] end
			if m[3] == "Enum" then local e = r.Enum[m[2]]; return e:GetEnumItems()[1] end
			if m[3] == "Class" then return nil end
			return DEF[m[2]]
		elseif m[1] == "E" then return ev(o, k)
		elseif m[1] == "C" then return d.p[k]
		else return function() E.warn[d.cls .. ":" .. k] = true end end
	end
	for _, c in d.ch do if DATA[c].Name == k then return c end end
	error(`{k} is not a valid member of {d.cls} "{d.Name}"`, 2)
end
mt.__newindex = function(o, k, v)
	local d = DATA[o]
	if k == "Name" then assert(type(v) == "string", "Name must be text"); d.Name = v return elseif k == "Parent" then setParent(o, v) return end
	local m = member(d.cls, k)
	if not m or (m[1] ~= "P" and m[1] ~= "C") then error(`{k} is not a valid member of {d.cls} "{d.Name}"`, 2) end
	if m[1] == "P" then
		if m[4] and k ~= "CharacterAutoLoads" then error(`{d.cls}.{k} cannot be changed by scripts`, 2) end
		local t = typeof(v)
		if m[3] == "Enum" then if t ~= "EnumItem" or tostring(v.EnumType) ~= m[2] and tostring(v.EnumType) ~= "Enum." .. m[2] then error(`{d.cls}.{k} wants Enum.{m[2]}, got {t} {tostring(v)}`, 2) end
		elseif m[3] == "Class" then if v ~= nil and not DATA[v] then error(`{d.cls}.{k} wants an instance, got {t}`, 2) end
		else local w = TY[m[2]] or m[2]; if w == "ContentId" or w == "Content" then w = "string" end; if t ~= w and not (w == "string" and t == "number") then error(`{d.cls}.{k} wants {w}, got {t}`, 2) end; if t == "number" and v ~= v then error(`{d.cls}.{k} got a broken number`, 2) end; if k == "Text" then v = tostring(v) end end
	end
	if k == "Position" and isa(d.cls, "BasePart") then d.p.CFrame = CF.new(v) * d.p.CFrame.Rotation else d.p[k] = v end
	if d.sig and d.sig[k] then d.sig[k]:Fire() end
end
mt.__tostring = function(o) return DATA[o].Name end
function METH.IsA(o, c) return isa(DATA[o].cls, c) end
function METH.GetChildren(o) return table.clone(DATA[o].ch) end
function METH.GetDescendants(o) local out = {}; local function g(x) for _, c in DATA[x].ch do table.insert(out, c); g(c) end end; g(o) return out end
function METH.FindFirstChild(o, n, deep) for _, c in DATA[o].ch do if DATA[c].Name == n then return c end end; if deep then for _, c in METH.GetDescendants(o) do if DATA[c].Name == n then return c end end end return nil end
function METH.FindFirstChildOfClass(o, n) for _, c in DATA[o].ch do if DATA[c].cls == n then return c end end return nil end
function METH.FindFirstChildWhichIsA(o, n) for _, c in DATA[o].ch do if isa(DATA[c].cls, n) then return c end end return nil end
function METH.WaitForChild(o, n, t) local s = E.now; while true do local c = METH.FindFirstChild(o, n); if c then return c end; if E.now - s > (t or 20) then if t then return nil end; error("Infinite yield on " .. DATA[o].Name .. ":WaitForChild(" .. n .. ")") end; task.wait() end end
function METH.IsDescendantOf(o, p) local a = DATA[o].parent; while a do if a == p then return true end; a = DATA[a].parent end return false end
function METH.Destroy(o) local d = DATA[o]; if d.dead then return end; for _, c in table.clone(d.ch) do METH.Destroy(c) end; setParent(o, nil); d.dead = true end
function METH.ClearAllChildren(o) for _, c in table.clone(DATA[o].ch) do METH.Destroy(c) end end
function METH.Clone(o) local map = {}; local function cp(x) local d = DATA[x]; local n = rawnew(d.cls); DATA[n].Name = d.Name; DATA[n].p = table.clone(d.p); DATA[n].attr = table.clone(d.attr); map[x] = n; for _, c in d.ch do setParent(cp(c), n) end return n end; local n = cp(o); for a, b in map do for k, v in DATA[b].p do if map[v] then DATA[b].p[k] = map[v] end end end return n end
function METH.GetAttribute(o, k) return DATA[o].attr[k] end
function METH.SetAttribute(o, k, v) local t = typeof(v); assert(v == nil or t == "string" or t == "number" or t == "boolean" or t == "Vector3", "attribute " .. k .. " can't be a " .. t); local d = DATA[o]; if d.attr[k] ~= v then d.attr[k] = v; if d.asig and d.asig[k] then d.asig[k]:Fire() end end end
function METH.GetAttributeChangedSignal(o, k) local d = DATA[o]; d.asig = d.asig or {}; d.asig[k] = d.asig[k] or signal() return d.asig[k] end
function METH.GetPropertyChangedSignal(o, k) local d = DATA[o]; assert(member(d.cls, k), k .. " is not a property"); d.sig = d.sig or {}; d.sig[k] = d.sig[k] or signal() return d.sig[k] end
function METH.GetScale(o) return DATA[o].scale or 1 end
function METH.ScaleTo(o, s) DATA[o].scale = s end
function METH.PivotTo(o, cf) local d = DATA[o]; local pp = d.p.PrimaryPart; local old = pp.CFrame; for _, q in METH.GetDescendants(o) do if isa(DATA[q].cls, "BasePart") then DATA[q].p.CFrame = cf * (old:Inverse() * DATA[q].p.CFrame) end end end
function METH.Play(o) if DATA[o].cls == "Tween" then DATA[o].run(); elseif DATA[o].cls == "Sound" then assert(o.SoundId ~= "", "sound without id"); E.sounds = (E.sounds or 0) + 1 end end
function METH.TweenPosition(o, p) o.Position = p return true end
function METH.TweenSize(o, p) o.Size = p return true end
function METH.BulkMoveTo(_, parts, cfs) assert(#parts == #cfs, "BulkMoveTo sizes"); for i, p in parts do DATA[p].p.CFrame = cfs[i] end end
E.globals = {}
E.Instance = { new = function(cls, par) local c = API[cls]; if not c or c.n then error("Unable to create an Instance of type " .. tostring(cls), 2) end; local o = rawnew(cls); if par then setParent(o, par) end return o end }
E.raw = rawnew; E.data = DATA; E.member = member; E.isa = isa; E.METH = METH; E.setParent = setParent; E.task = task
-- ===== run the clock =====
E.frame = {}
function E.step(dt)
	E.now += dt
	local q = queue; queue = {}
	table.sort(q, function(a, b) return a[1] < b[1] end)
	for _, w in q do if w[1] <= E.now then resume(w[2]) else table.insert(queue, w) end end
	for _, f in E.frame do f(dt) end
end
function E.run(sec, dt) dt = dt or 1 / 20; for _ = 1, math.ceil(sec / dt) do E.step(dt) end end
return E
