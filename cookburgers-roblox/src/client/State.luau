--!nocheck
-- What this player's screen knows right now
local RS = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local C = { S = nil, me = Players.LocalPlayer, zones = {}, fc = {} }
local Net = RS:WaitForChild("Net")
C.Net = Net
function C.act(name, ...)
	local a = table.pack(pcall(Net.Do.InvokeServer, Net.Do, name, ...))
	if a[1] then return table.unpack(a, 2, a.n) end
	return nil
end
function C.bg(name, ...) local a = table.pack(...); task.spawn(function() C.act(name, table.unpack(a, 1, a.n)) end) end
function C.X() local e = workspace:GetAttribute("AbuseEnd"); return { now = os.time(), weather = workspace:GetAttribute("Weather"), abuse = e and e > workspace:GetServerTimeNow() or false } end
function C.place() return C.me:GetAttribute("Place") or "home" end
function C.zone() return tonumber(string.match(C.place(), "^z(%d)$") or "") end
function C.root() local c = C.me.Character; return c and c:FindFirstChild("HumanoidRootPart") end
function C.pos() local r = C.root(); return r and r.Position or Vector3.new(0, 1e4, 0) end
-- what somebody looks like (clothes, hat, colors)
local Http = game:GetService("HttpService")
C.looks = setmetatable({}, { __index = function(_, uid) local p = Players:GetPlayerByUserId(uid); local s = p and p:GetAttribute("Look"); return s and Http:JSONDecode(s) or nil end })
return C
