--!nocheck
-- Saving. Each player's data is locked to one server at a time so nothing gets copied or lost.
local DSS = game:GetService("DataStoreService")
local RS = game:GetService("ReplicatedStorage")
local Cfg = require(RS.Shared.Config)
local R = require(RS.Shared.Rules)
local Store = { ok = true }
local JOB = game.JobId ~= "" and game.JobId or "studio"
local main, tops, roles, bugs
local good = pcall(function()
	main = DSS:GetDataStore(Cfg.SaveName)
	roles = DSS:GetDataStore(Cfg.SaveName .. "_roles")
	bugs = DSS:GetDataStore(Cfg.SaveName .. "_bugs")
	tops = { coins = DSS:GetOrderedDataStore(Cfg.SaveName .. "_topcoins"), duels = DSS:GetOrderedDataStore(Cfg.SaveName .. "_topduels") }
end)
Store.ok = good
local LOCK = 150
function Store.load(uid)
	if not Store.ok then return R.new(), false end
	for try = 1, 9 do
		local data, busy
		local ok = pcall(function()
			main:UpdateAsync("p" .. uid, function(old)
				busy = false
				old = old or {}
				local l = old.lock
				if l and l.job ~= JOB and os.time() - l.t < LOCK and try < 9 then busy = true; return nil end
				old.lock = { job = JOB, t = os.time() }
				data = old.S
				return old
			end)
		end)
		if ok and not busy then return R.fix(data or R.new()), true end
		if not ok and game:GetService("RunService"):IsStudio() then Store.ok = false; return R.new(), false end
		task.wait(ok and 5 or 2)
	end
	return R.new(), false
end
function Store.save(uid, S, leaving)
	if not Store.ok then return false end
	S.t = os.time()
	local copy = table.clone(S)
	copy.pass = nil
	for _ = 1, 4 do
		local ok = pcall(function()
			main:UpdateAsync("p" .. uid, function(old)
				old = old or {}
				if old.lock and old.lock.job ~= JOB then return nil end
				old.S = copy
				old.lock = if leaving then nil else { job = JOB, t = os.time() }
				return old
			end)
		end)
		if ok then return true end
		task.wait(1.5)
	end
	return false
end
-- big coin numbers are squeezed so the leaderboard can hold any size
function Store.top(uid, S)
	if not Store.ok then return end
	pcall(function() tops.coins:SetAsync(tostring(uid), math.floor(math.log10(math.max(1, S.best)) * 1e9)) end)
	if S.dwins > 0 then pcall(function() tops.duels:SetAsync(tostring(uid), S.dwins) end) end
end
local names = {}
function Store.tops()
	local out = { coins = {}, duels = {} }
	if not Store.ok then return out end
	for k, st in tops do
		pcall(function()
			for _, e in st:GetSortedAsync(false, 10):GetCurrentPage() do
				local uid = tonumber(e.key)
				if not names[uid] then local ok, n = pcall(function() return game:GetService("Players"):GetNameFromUserIdAsync(uid) end); names[uid] = ok and n or "???" end
				table.insert(out[k], { n = names[uid], v = k == "coins" and 10 ^ (e.value / 1e9) or e.value })
			end
		end)
	end
	return out
end
function Store.roles() local ok, r = pcall(function() return roles:GetAsync("all") end); return ok and r or {} end
function Store.setRole(uid, rank) pcall(function() roles:UpdateAsync("all", function(o) o = o or {}; o[tostring(uid)] = rank; return o end) end) end
function Store.bug(t) pcall(function() bugs:UpdateAsync("list", function(o) o = o or {}; table.insert(o, 1, t); while #o > 100 do table.remove(o) end; return o end) end) end
function Store.bugs() local ok, r = pcall(function() return bugs:GetAsync("list") end); return ok and r or {} end
return Store
