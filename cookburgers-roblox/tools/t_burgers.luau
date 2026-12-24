local E = require("./env")
local fs = require("@lune/fs")
local serde = require("@lune/serde")
local D, G = E.shared("Data"), E.shared("Burger")
local out = {}
local list = {}
for _, b in D.B do table.insert(list, { b.id }) end
for _, m in D.MUTS do table.insert(list, { "classic", m.id }) end
local tot = 0
for i, x in list do
	local o = G.build(x[1], { mut = x[2], layers = 4, stage = 1 })
	local c, rr = (i - 1) % 12, math.floor((i - 1) / 12)
	G.animate(o, 1.3, E.globals.CFrame.new(c * 5, -rr * 5.2, 0) * E.globals.CFrame.Angles(0.35, 0, 0))
	E.dump(o.model, out); tot += o.n
end
print(#list, "burgers", tot / #list, "parts each")
fs.writeFile("/tmp/claude-0/s/780576486193/scratchpad/s.json", serde.encode("json", out))
