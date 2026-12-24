local E = require("./env")
local fs = require("@lune/fs")
local serde = require("@lune/serde")
local D, C = E.shared("Data"), E.shared("Char")
local CF = E.globals.CFrame
local out, n = {}, 0
local function put(look, st, t, held, id, jet)
	local m = C.dress(C.skeleton(true), look)
	if held then C.hold(m, held, id) end
	if jet then C.jetpack(m, true) end
	C.still(m, C.pose(st, t), CF.new((n % 14) * 5, -math.floor(n / 14) * 9 + 3, 0) * E.globals.CFrame.Angles(0, math.pi - 0.35, 0))
	E.dump(m, out); n += 1
end
put({}, {}, 1); put({ body = "spiky", hatType = "none", hair = 0xe8c060, shirt = 0xe0263f }, {}, 2); put({ body = "long", hatType = "none", hair = 0xd8481a }, {}, 1); put({ body = "chef" }, {}, 1); put({ hatType = "none", skin = 0x7a4a2a }, {}, 1)
for i = 0, 3 do put({}, { speed = 18, phase = i * 1.2 }, 1, "net", "stick") end
put({}, { air = 30 }, 1); put({}, { air = -30, jet = true }, 1, nil, nil, true); put({}, { carry = true }, 1); put({}, { swing = 0.25, hold = true }, 1, "net", "goldnet"); put({}, { swing = 0.6 }, 1, "bat")
for _, e in { "wave", "cheer", "default", "dance", "floss", "electro", "flex", "takel", "snowball", "sit", "sleep", "phone", "juggle", "meditate" } do put({}, { emote = e, emoteT = 0.55 }, 1, e == "phone" and "phone" or nil) end
for _, h in D.COS.hat do put({ hatType = h.id }, {}, 1) end
for _, h in D.COS.face do put({ hatType = "none", face = h.id }, {}, 1) end
for _, h in D.COS.back do put({ hatType = "none", back = h.id }, { }, 1) end
fs.writeFile("/tmp/claude-0/s/780576486193/scratchpad/s.json", serde.encode("json", out))
print(n, #out / n)
