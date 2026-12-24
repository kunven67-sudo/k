--!nocheck
local stdio = require("@lune/stdio"); local function print(...) local t = table.pack(...); for i = 1, t.n do t[i] = tostring(t[i]) end; stdio.ewrite(table.concat(t, " ") .. "\n") end
local S = require("./sim"); local E = S.E; S.boot(); local PL = S.game:GetService("Players"); local ps, ks = {}, {}
for i = 1, 9 do local p = S.join(i, "Chef" .. i); ps[i] = p; E.data[PL].over.PlayerAdded:Fire(p); E.run(1); if i <= 8 then E.task.spawn(function() S.invoke(p, "ready") end) end; E.run(0.5); table.insert(ks, tostring(p:GetAttribute("Kitchen"))) end
print("kitchens", table.concat(ks, " ")); E.run(20)
S.leave(ps[3]); E.run(2); local p = S.join(10, "New"); E.data[PL].over.PlayerAdded:Fire(p); E.run(2); print("after one left, new one gets", p:GetAttribute("Kitchen"), "errors", S.count()); for m in E.errors do print(string.sub(m, 1, 300)) end
