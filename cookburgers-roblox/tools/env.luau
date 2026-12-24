--!nocheck
-- Runs the game's modules outside Roblox (Lune) so they can be tested and drawn
local r = require("@lune/roblox")
local fs = require("@lune/fs")
local luau = require("@lune/luau")
local E = {}
E.root = "/home/user/k/cookburgers-roblox/src/"
E.globals = setmetatable({ Instance = r.Instance, Vector3 = r.Vector3, Vector2 = r.Vector2, CFrame = require("./cf"), Color3 = r.Color3, UDim2 = r.UDim2, UDim = r.UDim, Enum = r.Enum, NumberSequence = r.NumberSequence, NumberSequenceKeypoint = r.NumberSequenceKeypoint, ColorSequence = r.ColorSequence, ColorSequenceKeypoint = r.ColorSequenceKeypoint, NumberRange = r.NumberRange, Font = r.Font, Rect = r.Rect, BrickColor = r.BrickColor, PhysicalProperties = r.PhysicalProperties,
	workspace = {}, typeof = function(x) local t = typeof(x); return t end }, nil)
E.globals.Random = { new = function(seed)
	local s = (seed or 1) % 2147483647; if s <= 0 then s = 12345 end
	local o = {}
	local function n() s = (s * 48271) % 2147483647; return s / 2147483647 end
	function o:NextNumber(a, b) local v = n(); return a and a + (b - a) * v or v end
	function o:NextInteger(a, b) return math.floor(a + n() * (b - a + 1)) end
	return o
end }
local cache = {}
function E.mod(path) return { __mod = path, Parent = setmetatable({}, { __index = function(_, k) return E.mod((path:gsub("[^/]+$", "")) .. k) end }) } end
function E.require(m)
	local p = m.__mod
	if cache[p] ~= nil then return cache[p] end
	local env = table.clone(E.globals)
	env.script = m
	env.require = E.require
	local f = luau.load(fs.readFile(E.root .. p .. ".luau"), { debugName = p, environment = env, injectGlobals = true })
	cache[p] = f()
	return cache[p]
end
function E.shared(n) return E.require(E.mod("shared/" .. n)) end
-- list every part under an instance for the picture tool
function E.dump(root, out)
	out = out or {}
	for _, p in root:GetDescendants() do
		if p:IsA("BasePart") then
			local c, s = p.CFrame, p.Size
			local kind = p.ClassName == "WedgePart" and "wedge" or "box"
			local mesh = p:FindFirstChildOfClass("SpecialMesh")
			local sz = { s.X, s.Y, s.Z }
			if mesh then
				local mt = mesh.MeshType.Name
				if mt == "Sphere" then kind = "ball" elseif mt == "FileMesh" then
					kind = string.find(tostring(mesh.MeshId), "1033714") and "cone" or "ring"
					local k = mesh.Scale
					sz = kind == "cone" and { k.X * 2.01, k.Y * 0.75, k.Z * 2.01 } or { k.X * 1.16, k.Y * 1.16, k.Z * 0.16 }
				end
			else
				local ok, sh = pcall(function() return p.Shape.Name end)
				if ok and p.ClassName == "Part" then if sh == "Ball" then kind = "ball" elseif sh == "Cylinder" then kind = "cyl" end end
			end
			local q = { c:GetComponents() }
			table.insert(out, { k = kind, s = sz, c = q, col = { p.Color.R, p.Color.G, p.Color.B }, t = p.Transparency, r = p.Reflectance, m = p.Material.Name })
		end
	end
	return out
end
return E
