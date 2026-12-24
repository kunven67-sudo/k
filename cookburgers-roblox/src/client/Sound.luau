--!nocheck
-- Every sound and song. All made by Roblox or APM (Roblox's own music library), free to use in any game.
local SS = game:GetService("SoundService")
local TS = game:GetService("TweenService")
local Sfx = {
	click = { 16480555003, 0.5 }, tab = { 17208408337, 0.5 }, open = { 17208405682, 0.45 }, close = { 17208186900, 0.45 }, no = { 17208353912, 0.6 }, pop = { 17208204604, 0.7 }, coin = { 16480547857, 0.5 }, coins = { 127645268874265, 0.6 },
	buy = { 17208380755, 0.7 }, dice = { 16480557599, 0.8 }, splash = { 9120510269, 0.9, 0.7 }, pot = { 12222054, 0.8 }, boil = { 365965609, 0.05, 0.6 }, whoosh = { 15675012262, 0.6 }, swing = { 12222200, 0.6 }, catch = { 15675055424, 0.7, 1.2 },
	spring = { 12222124, 0.7 }, good = { 17208361335, 0.6 }, new = { 17208327798, 0.8 }, big = { 16480567382, 0.8 }, win = { 12222253, 0.7 }, rare = { 15675016548, 0.7 }, boom = { 3149249837, 0.35 }, hit = { 12222046, 0.9 }, bonk = { 16480570609, 0.8 },
	tock = { 16480550292, 0.6 }, reel = { 16480555593, 0.6 }, lever = { 16480557344, 0.8 }, squirt = { 12222076, 0.8, 1.5 }, thunder = { 12222019, 0.6 }, weather = { 17208372272, 0.6 }, step = { 108235777827778, 0.15 }, equip = { 17208323435, 0.6 }, emoji = { 17208396156, 0.7 }, zone = { 17208335138, 0.5 }, notify = { 99437156604053, 0.6 }, snow = { 79021138650416, 0.8 }, go = { 16480578169, 0.7 },
}
local Songs = { home = 1844789209, xmas = 1839945406, xmas2 = 1838667764, z0 = 1844849141, z1 = 1843479962, z2 = 9043820105, z3 = 1839465913, z4 = 1838091800, z5 = 9045015792, z6 = 9048376021, duel = 1839466229, party = 1843468464, emo_default = 1843468435, emo_floss = 1843468325, emo_electro = 1845910028, emo_dance = 1843462188, emo_takel = 1835924107 }
local S = { sfx = 0.9, music = 0.6 }
local folder = Instance.new("Folder"); folder.Name = "GameSounds"; folder.Parent = SS
local bank = {}
for n, d in Sfx do local s = Instance.new("Sound"); s.Name = n; s.SoundId = "rbxassetid://" .. d[1]; s.Volume = d[2]; s.Parent = folder; bank[n] = s end
local last = {}
function S.play(n, vol, pitch)
	local d, b = Sfx[n], bank[n]
	if not b or S.sfx <= 0 then return end
	if last[n] and os.clock() - last[n] < 0.04 then return end
	last[n] = os.clock()
	local s = b:Clone(); s.Volume = d[2] * (vol or 1) * S.sfx; s.PlaybackSpeed = (d[3] or 1) * (pitch or 1) * (0.97 + math.random() * 0.06)
	s.Parent = folder; s:Play(); s.Ended:Once(function() s:Destroy() end); task.delay(8, function() if s.Parent then s:Destroy() end end)
end
local cur, curName, over
local function start(name, vol)
	local s = Instance.new("Sound"); s.SoundId = "rbxassetid://" .. Songs[name]; s.Looped = true; s.Volume = 0; s.Parent = folder; s:Play()
	TS:Create(s, TweenInfo.new(1), { Volume = vol }):Play()
	return s
end
local function stop(s) if s then TS:Create(s, TweenInfo.new(0.7), { Volume = 0 }):Play(); task.delay(0.8, function() s:Destroy() end) end end
function S.song(name)
	if curName == name or not Songs[name] then return end
	curName = name; stop(cur); cur = start(name, over and 0 or S.music * 0.5)
end
-- a dance or party song over the normal one
function S.over(name) stop(over); over = nil; if name and Songs[name] then over = start(name, S.music * 0.6) end; if cur then TS:Create(cur, TweenInfo.new(0.5), { Volume = over and 0 or S.music * 0.5 }):Play() end end
function S.vol(music, sfx) S.music, S.sfx = music, sfx; if cur and not over then cur.Volume = music * 0.5 end; if over then over.Volume = music * 0.6 end end
return S
