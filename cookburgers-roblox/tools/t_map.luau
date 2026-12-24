local E = require("./env")
local fs = require("@lune/fs")
local serde = require("@lune/serde")
local r = require("@lune/roblox")
local W = E.shared("World")
local dm = r.Instance.new("Model")
local map = W.build(dm)
local S = "/tmp/claude-0/s/780576486193/scratchpad/"
local n = 0
for _, p in map:GetDescendants() do if p:IsA("BasePart") then n += 1 end end
print("parts", n)
for _, f in map.Zones:GetChildren() do print(f.Name, #f:GetDescendants()) end
local function out(name, list) local o = {}; for _, i in list do E.dump(i, o) end; fs.writeFile(S .. name, serde.encode("json", o)) end
out("plaza.json", { map.Plaza, map.Kitchens, map.Xmas })
for i, f in map.Zones:GetChildren() do out(f.Name .. ".json", { f }) end
out("arena.json", { map.Arenas.A2 })
