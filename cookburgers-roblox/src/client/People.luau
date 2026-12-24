--!nocheck
-- Moves every burger guy each frame: walking, dancing, nets, name tags, pets, emojis
local Players = game:GetService("Players")
local RS = game:GetService("ReplicatedStorage")
local Http = game:GetService("HttpService")
local Sh = RS.Shared
local D, K, G, Char, R = require(Sh.Data), require(Sh.Build), require(Sh.Burger), require(Sh.Char), require(Sh.Rules)
local UI, Snd = require(script.Parent.UI), require(script.Parent.Sound)
local me = Players.LocalPlayer
local CF, A, V = CFrame.new, CFrame.Angles, Vector3.new
local H = { list = {} }
local fold = Instance.new("Folder"); fold.Name = "PeopleStuff"; fold.Parent = workspace
H.folder = fold
local pubs = {}
function H.pub(p) local s = p:GetAttribute("Pub"); local c = pubs[p]; if c and c.s == s then return c.v end; local ok, v = pcall(Http.JSONDecode, Http, s or "{}"); v = ok and v or {}; pubs[p] = { s = s, v = v }; return v end

local function tag(c, p)
	local head = c:FindFirstChild("Head"); if not head then return end
	local g = UI.new("BillboardGui", c, { Name = "Tag", Adornee = head, Size = UDim2.fromScale(9, 2.5), StudsOffsetWorldSpace = V(0, 3, 0), LightInfluence = 0, MaxDistance = 110 })
	local n = UI.text(g, p.DisplayName, 20, { Size = UDim2.fromScale(1, 0.46), Position = UDim2.fromScale(0, 0.3), TextScaled = true, col = 0xffffff, out = 2.5, Font = UI.BIG })
	local r = UI.text(g, "", 20, { Size = UDim2.fromScale(1, 0.26), Position = UDim2.fromScale(0, 0.02), TextScaled = true, col = 0xffd21f, out = 2, Font = UI.BIG })
	local t = UI.text(g, "", 20, { Size = UDim2.fromScale(1, 0.26), Position = UDim2.fromScale(0, 0.76), TextScaled = true, col = 0xffb81f, out = 2 })
	local gr = UI.new("UIGradient", n, { Enabled = false, Color = ColorSequence.new({ ColorSequenceKeypoint.new(0, K.col(0xff4a4a)), ColorSequenceKeypoint.new(0.2, K.col(0xffa03a)), ColorSequenceKeypoint.new(0.4, K.col(0xffe23b)), ColorSequenceKeypoint.new(0.6, K.col(0x5aff6a)), ColorSequenceKeypoint.new(0.8, K.col(0x3ad6ff)), ColorSequenceKeypoint.new(1, K.col(0xb06aff)) }) })
	local function up() local b = H.pub(p); t.Text = b.title or ""; r.Text = b.rank and string.upper(b.rank) or b.vip and "VIP CHEF" or ""; r.TextColor3 = K.col(b.rank == "admin" and 0xff8a3a or b.rank == "mod" and 0x7afff0 or 0xffd21f); gr.Enabled = b.rank == "owner"; n.TextColor3 = K.col(b.vip and not b.rank and 0xffd84a or 0xffffff) end
	up()
	return up
end
-- the little burger that follows you around
local function eyes(o, U, z, y)
	local list = {}
	for _, s in { -1, 1 } do local _, a = K.add(o, "ball", V(0.42, 0.42, 0.3) * U, CF(s * 0.27 * U, y * U, z * U), 0xffffff, { shadow = false }); local _, b = K.add(o, "ball", V(0.2, 0.2, 0.12) * U, CF(s * 0.27 * U, y * U, (z + 0.14) * U), 0x14141c, { shadow = false }); table.insert(list, a); table.insert(list, b) end
	return list
end
H.eyes = eyes
local function petFor(id)
	local d = D.find(D.PETS, id); if not d or not d.burger then return nil end
	local o = G.build(d.burger, { mut = d.mut, U = 1, mini = true, plain = true })
	eyes(o, 1, 0.66, 0.95)
	o.model.Parent = fold
	return { o = o, id = id, t = 0, pos = nil }
end
local EMOL = Char.LEN
EMOL.default, EMOL.dance, EMOL.floss, EMOL.electro, EMOL.takel, EMOL.wave, EMOL.cheer, EMOL.dizzy, EMOL.lose = 7.2, 16, 9, 16, 12.5, 3, 2.6, 3, 1e9

function H.add(p)
	if H.list[p] then return end
	local u = { p = p, t = math.random() * 9, phase = 0, sp = 0, wob = 0, wobV = 0, lastV = V(0, 0, 0), sq = 0 }
	H.list[p] = u
	local function onC(c)
		u.c = c; u.root = c:WaitForChild("HumanoidRootPart", 10); u.hum = c:WaitForChild("Humanoid", 10); c:WaitForChild("LeftLowerLeg", 10); task.wait(0.1)
		if u.c ~= c or not c.Parent then return end
		u.j = Char.joints(c); u.emote = nil; u.afk = nil
		u.tagUp = tag(c, p)
	end
	p.CharacterAdded:Connect(onC)
	if p.Character then task.spawn(onC, p.Character) end
	p:GetAttributeChangedSignal("Pub"):Connect(function() if u.tagUp then u.tagUp() end end)
	p:GetAttributeChangedSignal("Carry"):Connect(function()
		if u.carry then u.carry.model:Destroy(); u.carry = nil end
		local s = p:GetAttribute("Carry")
		if s then local it = Http:JSONDecode(s); u.carry = G.build(it.id, { mut = it.mut, U = 2, layers = it.layers, stage = it.stage }); u.carry.model.Parent = fold end
	end)
end
function H.remove(p) local u = H.list[p]; if u then if u.pet then u.pet.o.model:Destroy() end; if u.carry then u.carry.model:Destroy() end; if u.jug then for _, b in u.jug do b.model:Destroy() end end; H.list[p] = nil end; pubs[p] = nil end
function H.by(uid) local p = Players:GetPlayerByUserId(uid); return p and H.list[p], p end
local function endE(u) if u.emote and u.p == me then Snd.over(nil) end; u.emote = nil end
function H.emote(u, id)
	endE(u); u.afk = nil; if not id then return end
	u.emote = id; u.emoteT = 0
	if u.p == me then local s = "emo_" .. id; if id == "default" or id == "floss" or id == "electro" or id == "dance" or id == "takel" then Snd.over(s) elseif id == "spin" or id == "dizzy" then Snd.play("spring") elseif id == "cheer" then Snd.play("win") end end
end
function H.afk(u, id) u.afk = id; u.afkT = 0; if not id then if u.jug then for _, b in u.jug do b.model:Destroy() end; u.jug = nil end; if u.c then local h = u.c:FindFirstChild("PhoneProp"); if h then h:Destroy() end end elseif id == "phone" and u.c then local f = Char.hold(u.c, "phone"); if f then f.Name = "PhoneProp" end end end
function H.swing(u, dur) u.swing = 0; u.swingD = dur or 0.4 end
function H.emoji(u, id)
	if not u.c or not u.c:FindFirstChild("Head") then return end
	local g = UI.new("BillboardGui", u.c, { Adornee = u.c.Head, Size = UDim2.fromScale(3, 3), StudsOffsetWorldSpace = V(0, 4.6, 0), LightInfluence = 0, AlwaysOnTop = true })
	local v = UI.emoji(g, id, { AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.fromScale(0.5, 1), Size = UDim2.fromScale(0, 0) })
	v:TweenSize(UDim2.fromScale(1, 1), "Out", "Back", 0.3, true)
	Snd.play("emoji", 1, 0.9 + (#id % 5) * 0.08)
	task.delay(2.6, function() if v.Parent then v:TweenSize(UDim2.fromScale(0, 0), "In", "Back", 0.2, true); task.wait(0.25); g:Destroy() end end)
end
local function neck(u, on)
	if on == (u.neckP ~= nil) or not u.c then return end
	if on then local up, hd = u.c:FindFirstChild("UpperTorso"), u.c:FindFirstChild("Head"); if not up or not hd then return end; local p = K.part(fold, "cyl", V(0.9, 5, 0.9), up.CFrame, hd.Color, { shadow = true }); u.neckP = p else u.neckP:Destroy(); u.neckP = nil end
end
local tmp = 0
function H.step(dt)
	local cam = workspace.CurrentCamera.CFrame.Position
	local st0 = workspace:GetServerTimeNow()
	tmp += dt
	for p, u in H.list do
		local r = u.root
		if u.j and r and r.Parent then
			u.t += dt
			local far = (r.Position - cam).Magnitude
			if far < 260 then
				local vel = r.AssemblyLinearVelocity
				local sp = V(vel.X, 0, vel.Z).Magnitude
				u.sp += (sp - u.sp) * math.min(1, dt * 14)
				u.phase += dt * (4 + u.sp * 0.62)
				local air = p == me and u.hum.FloorMaterial == Enum.Material.Air or p ~= me and math.abs(vel.Y) > 7
				if u.air and not air then u.sq = 1 end
				u.air = air
				-- jiggle: his body lags behind when he speeds up, stops or lands
				local acc = (vel - u.lastV):Dot(r.CFrame.LookVector) ; u.lastV = vel
				u.wobV += (-u.wob * 190 - u.wobV * 11) * dt + math.clamp(acc, -30, 30) * 0.09
				u.wob = math.clamp(u.wob + u.wobV * dt, -0.5, 0.5)
				u.sq = math.max(0, u.sq - dt * 3.4)
				if u.emote then u.emoteT += dt; if u.emoteT > (EMOL[u.emote] or 4) or (u.sp > 3 and u.emote ~= "dizzy") then endE(u) end end
				if u.afk and u.sp > 3 then H.afk(u, nil) end
				if u.swing then u.swing += dt / u.swingD; if u.swing >= 1 then u.swing = nil end end
				if u.afk then u.afkT += dt end
				local st = { speed = u.sp, phase = u.phase, air = air and vel.Y or nil, jet = p:GetAttribute("Jet"), carry = u.carry ~= nil, hold = u.c:FindFirstChild("Held") ~= nil, swing = u.swing, emote = u.emote or u.afk, emoteT = u.emote and u.emoteT or u.afkT, stun = u.stun and os.clock() < u.stun }
				if u.moon and os.clock() < u.moon then st.moon = true end
				local P = Char.pose(st, u.t)
				if st.moon then P.Root = (P.Root or CF()) * A(0, math.pi, 0) end
				local land = math.sin(u.sq * math.pi) * 0.4
				P.Root = P.Root or CF()
				if land > 0 and not u.emote then P.Root = CF(0, -land, 0) * P.Root; P.RightHip = (P.RightHip or CF()) * A(land * 1.4, 0, 0); P.LeftHip = (P.LeftHip or CF()) * A(land * 1.4, 0, 0); P.RightKnee = (P.RightKnee or CF()) * A(-land * 2.4, 0, 0); P.LeftKnee = (P.LeftKnee or CF()) * A(-land * 2.4, 0, 0) end
				P.Neck = (P.Neck or CF()) * A(u.wob * 0.9, 0, u.wob * 0.25)
				P.Waist = (P.Waist or CF()) * A(u.wob * 0.45, 0, 0)
				local nk = p:GetAttribute("Neck"); local long = nk and st0 < nk
				neck(u, long and true or false)
				if long then P.Neck = CF(0, 4.2 + math.sin(u.t * 3) * 0.3, 0) * P.Neck end
				local sc = u.c:GetScale(); if sc ~= 1 then P.Root = CF(P.Root.Position * sc) * P.Root.Rotation end
				Char.apply(u.j, P, st.swing and 1 or math.min(1, dt * ((u.emote or air) and 22 or 16)))
				if u.neckP then local a, b = u.c.UpperTorso.CFrame, u.c.Head.CFrame; local f, t = (a * CF(0, 0.5, 0)).Position, (b * CF(0, -0.7, 0)).Position; u.neckP.Size = V((t - f).Magnitude, 0.75, 0.75); u.neckP.CFrame = CFrame.lookAt((f + t) / 2, t + V(0.001, 0, 0)) * A(0, math.pi / 2, 0) end
				local pr = u.c:FindFirstChild("Prop", true); if pr then local w = pr:FindFirstChildOfClass("WeldConstraint"); if w then w.Enabled = false; pr.CFrame = u.c.Head.CFrame * CF(0, 1.5 * sc, 0) * A(0, u.t * (4 + u.sp), 0); w.Enabled = true end end
				local jf = p:GetAttribute("Jet") and u.c:FindFirstChild("Jet"); if jf then for _, q in jf:GetChildren() do if q.Name == "JetFire" then q.Transparency = vel.Y > 4 and 0.1 + math.random() * 0.3 or 1 end end end
				if u.carry then G.animate(u.carry, u.t, CF(r.Position + V(0, 3.6 + math.abs(math.sin(u.phase)) * 0.2, 0)) * r.CFrame.Rotation * A(0, 0, math.sin(u.t * 9) * 0.05)) end
				if u.afk == "juggle" then if not u.jug then u.jug = {}; for i = 1, 3 do u.jug[i] = G.build("classic", { U = 0.6, mini = true }); u.jug[i].model.Parent = fold end end; for i, b in u.jug do local a = u.t * 5 + i * 2.09; K.place(b, r.CFrame * CF(math.cos(a) * 1, 3.2 + math.sin(a) * 1, -1.3) * A(a, 0, 0)) end end
				if u.afk == "sleep" and u.afkT - (u.zz or 0) > 3 then u.zz = u.afkT; H.emoji(u, "zzz") end
				-- pet hops behind you
				local pet = H.pub(p).pet
				if (pet or "none") ~= (u.pet and u.pet.id or "none") then if u.pet then u.pet.o.model:Destroy(); u.pet = nil end; if pet and pet ~= "none" then u.pet = petFor(pet) end end
				if u.pet then
					local q = u.pet; local goal = (r.CFrame * CF(2.6, -3, 2.4)).Position
					if not q.pos or (q.pos - goal).Magnitude > 40 then q.pos = goal end
					local dv = goal - q.pos; local m = math.min(1, dt * 5); q.pos += dv * m
					local mv = dv.Magnitude > 0.7; q.hop = (q.hop or 0) + dt * (mv and 11 or 3)
					local hh = math.abs(math.sin(q.hop)) * (mv and 1 or 0.12); local s = 1 - (1 - math.min(1, hh * 3)) * 0.14
					local look = mv and V(dv.X, 0, dv.Z) or r.CFrame.LookVector; if look.Magnitude > 0.1 then q.f = q.f and q.f:Lerp(look.Unit, math.min(1, dt * 8)) or look.Unit end
					local f = q.f or V(0, 0, 1); if f.Magnitude < 0.05 then f = V(0, 0, 1) end
					G.animate(q.o, u.t, CFrame.lookAt(q.pos + V(0, 0.1 + hh, 0), q.pos + V(0, 0.1 + hh, 0) - f), 2 - s, s)
				end
			end
		end
	end
end
for _, p in Players:GetPlayers() do H.add(p) end
Players.PlayerAdded:Connect(H.add)
Players.PlayerRemoving:Connect(H.remove)
return H
