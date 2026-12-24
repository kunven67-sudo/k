--!nocheck
-- the test tool's own lookAt is wrong when looking up or down, so do the math here
local r = require("@lune/roblox")
local C = {}
for _, k in { "new", "Angles", "fromMatrix", "identity", "fromEulerAnglesXYZ", "fromEulerAnglesYXZ", "fromAxisAngle" } do pcall(function() C[k] = r.CFrame[k] end) end
function C.lookAt(a, b, up)
	local f = b - a; if f.Magnitude < 1e-6 then return r.CFrame.new(a) end; f = f.Unit
	up = up or r.Vector3.new(0, 1, 0); if math.abs(f:Dot(up)) > 0.9999 then up = r.Vector3.new(0, 0, f.Y > 0 and 1 or -1) end
	local x = f:Cross(up).Unit; local y = x:Cross(f); return r.CFrame.new(a.X, a.Y, a.Z, x.X, y.X, -f.X, x.Y, y.Y, -f.Y, x.Z, y.Z, -f.Z)
end
return C
