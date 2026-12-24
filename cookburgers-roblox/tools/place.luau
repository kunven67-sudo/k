--!nocheck
-- puts the map and every script into one Roblox place file
local E = require("./env"); local fs, serde, r = require("@lune/fs"), require("@lune/serde"), require("@lune/roblox")
local stdio = require("@lune/stdio"); local function print(...) local t = table.pack(...); for i = 1, t.n do t[i] = tostring(t[i]) end; stdio.write(table.concat(t, " ") .. "\n") end
local OUT = "build/CookBurgers.rbxl"
local dm = r.Instance.new("DataModel"); local En = r.Enum
local function sv(n) return dm:GetService(n) end
local function set(o, k, v) local ok, e = pcall(function() o[k] = v end); if not ok then print("could not set", o.ClassName, k, e) end end
local function add(cls, name, par) local o = r.Instance.new(cls); o.Name = name; o.Parent = par; return o end
local function code(cls, name, par, path) local s = add(cls, name, par); s.Source = fs.readFile("src/" .. path .. ".luau"); return s end
local ws, RS, SS, SP, PL, LI, SG = sv("Workspace"), sv("ReplicatedStorage"), sv("ServerScriptService"), sv("StarterPlayer"), sv("Players"), sv("Lighting"), sv("StarterGui")
set(ws, "StreamingEnabled", false); set(ws, "SignalBehavior", En.SignalBehavior.Immediate)
local map, obs = E.shared("World").build(ws); map.Name = "Map"
for _, o in map:GetDescendants() do if o:IsA("TextLabel") then local ok, f = pcall(function() return o.Font end); local e = ok and typeof(f) == "EnumItem" and f or En.Font.LuckiestGuy; o.FontFace = r.Font.fromEnum(e) end end
local cam = add("Camera", "Camera", ws); cam.CFrame = require("./cf").lookAt(r.Vector3.new(70, 45, 90), r.Vector3.new(0, 4, 0)); set(ws, "CurrentCamera", cam)
local sh = add("Folder", "Shared", RS)
for _, n in { "Data", "Build", "Burger", "Char", "Config", "Rules", "World" } do code("ModuleScript", n, sh, "shared/" .. n) end
add("StringValue", "ZoneRocks", sh).Value = serde.encode("json", obs)
local sf = add("Folder", "Server", SS); code("ModuleScript", "Store", sf, "server/Store"); code("Script", "Main", sf, "server/Main.server")
local ps = add("StarterPlayerScripts", "StarterPlayerScripts", SP); local f = add("Folder", "Client", ps)
for _, n in { "State", "Sound", "UI", "People", "Stage", "Hud", "Panels" } do code("ModuleScript", n, f, "client/" .. n) end
code("LocalScript", "Main", f, "client/Main.client")
-- these two empty ones stop Roblox from adding its own walk animation and health scripts
local cs = add("StarterCharacterScripts", "StarterCharacterScripts", SP)
add("LocalScript", "Animate", cs).Source = "-- our guy has his own moves (Client > People)"; add("Script", "Health", cs).Source = "-- nobody takes damage here"
set(SP, "CameraMinZoomDistance", 6); set(SP, "CameraMaxZoomDistance", 40); set(SP, "LoadCharacterAppearance", false); set(SP, "NameDisplayDistance", 0); set(SP, "HealthDisplayDistance", 0)
set(PL, "CharacterAutoLoads", false); set(PL, "MaxPlayersInternal", 8); set(PL, "PreferredPlayersInternal", 8)
set(SG, "ScreenOrientation", En.ScreenOrientation.LandscapeSensor)
set(LI, "Technology", En.Technology.ShadowMap); set(LI, "ClockTime", 14); set(LI, "Brightness", 2.4); set(LI, "GlobalShadows", true)
fs.writeDir("build"); fs.writeFile(OUT, r.serializePlace(dm))
-- read it back like Roblox does and make sure everything is there
local b = r.deserializePlace(fs.readFile(OUT)); local n, parts, loose, scripts = 0, 0, 0, 0
for _, o in b:GetDescendants() do n += 1; if o:IsA("BasePart") then parts += 1; if not o.Anchored then loose += 1 end end; if o:IsA("LuaSourceContainer") then scripts += 1; assert(#o.Source > 10, o.Name) end end
print("things", n, "parts", parts, "not anchored", loose, "scripts", scripts, "KB", math.floor(#fs.readFile(OUT) / 1024))
for _, s in { "Workspace", "ReplicatedStorage", "ServerScriptService", "StarterPlayer" } do local l = {}; for _, c in b:GetService(s):GetChildren() do table.insert(l, c.ClassName .. " " .. c.Name) end; print(s, table.concat(l, ", ")) end
print("streaming", b:GetService("Workspace").StreamingEnabled, "autoload", b:GetService("Players").CharacterAutoLoads, "zones", #b:GetService("Workspace").Map.Zones:GetChildren())
