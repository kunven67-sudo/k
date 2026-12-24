--!nocheck
-- checks the finished file: same code as tested, fonts, feet on the floor
local fs, r = require("@lune/fs"), require("@lune/roblox"); local stdio = require("@lune/stdio"); local function print(...) local t = table.pack(...); for i = 1, t.n do t[i] = tostring(t[i]) end; stdio.write(table.concat(t, " ") .. "\n") end
local b = r.deserializePlace(fs.readFile("build/CookBurgers.rbxl")); local bad = 0
local function same(o, p) if o.Source ~= fs.readFile("src/" .. p .. ".luau") then bad += 1; print("different", p) end end
for _, o in b:GetService("ReplicatedStorage").Shared:GetChildren() do if o:IsA("ModuleScript") then same(o, "shared/" .. o.Name) end end
for _, o in b:GetService("ServerScriptService").Server:GetChildren() do same(o, o.Name == "Main" and "server/Main.server" or "server/" .. o.Name) end
for _, o in b:GetService("StarterPlayer").StarterPlayerScripts.Client:GetChildren() do same(o, o.Name == "Main" and "client/Main.client" or "client/" .. o.Name) end
local f = {}; for _, o in b:GetService("Workspace").Map:GetDescendants() do if o:IsA("TextLabel") then local k = tostring(o.FontFace.Family); f[k] = (f[k] or 0) + 1 end end
print("different files", bad); for k, v in f do print(k, v) end
local E = require("./env"); local C = E.shared("Char"); local m = C.dress(C.skeleton(false), {}); local root, low = m.HumanoidRootPart, 1e9
for _, p in m:GetDescendants() do if p:IsA("BasePart") and p.Transparency < 1 then low = math.min(low, p.CFrame.Position.Y - p.Size.Y / 2) end end
print("feet under middle", root.CFrame.Position.Y - low, "humanoid stands at", C.HIP + root.Size.Y / 2)
