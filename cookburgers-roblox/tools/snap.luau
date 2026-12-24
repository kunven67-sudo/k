--!nocheck
-- saves what the pretend player sees (world parts + buttons) so gui.js can draw it
local E = require("./engine"); local fs = require("@lune/fs"); local serde = require("@lune/serde"); local env = require("./env")
local D = E.data; local M = {}
local function parts(root, near, far) local out = {}
	for _, p in root:GetDescendants() do local d = D[p]; if E.isa(d.cls, "BasePart") and d.p.CFrame and p.Transparency < 0.99 then local c = d.p.CFrame; local s = d.p.Size
		if not near or (c.Position - near).Magnitude < far + s.Magnitude * 0.5 then
		local kind = d.cls == "WedgePart" and "wedge" or "box"; local mesh = p:FindFirstChildOfClass("SpecialMesh"); local sz = { s.X, s.Y, s.Z }
		if mesh then local mt = mesh.MeshType.Name; if mt == "Sphere" then kind = "ball" elseif mt == "FileMesh" then kind = string.find(tostring(mesh.MeshId), "1033714") and "cone" or "ring"; local k = mesh.Scale; sz = kind == "cone" and { k.X * 2.01, k.Y * 0.75, k.Z * 2.01 } or { k.X * 1.16, k.Y * 1.16, k.Z * 0.16 } end
		elseif d.cls == "Part" then local sh = d.p.Shape and d.p.Shape.Name or "Block"; kind = sh == "Ball" and "ball" or sh == "Cylinder" and "cyl" or kind end
		table.insert(out, { k = kind, s = sz, c = { c:GetComponents() }, col = { p.Color.R, p.Color.G, p.Color.B }, t = p.Transparency, m = p.Material.Name }) end end end
	return out end
local function c3(c) return { c.R, c.G, c.B } end
local function ud(u) return { u.X.Scale, u.X.Offset, u.Y.Scale, u.Y.Offset } end
local function node(o)
	local d = D[o]; local n = { vis = o.Visible, size = ud(o.Size), pos = ud(o.Position), anc = { o.AnchorPoint.X, o.AnchorPoint.Y }, bt = d.p.BackgroundTransparency or 0, bg = c3(o.BackgroundColor3), z = o.ZIndex, rot = o.Rotation, clip = o.ClipsDescendants or d.cls == "ScrollingFrame", order = o.LayoutOrder, ch = {} }
	local a = d.p.AutomaticSize and d.p.AutomaticSize.Name or "None"; if a ~= "None" then n.auto = a == "XY" and "XY" or a end
	if d.cls == "TextLabel" or d.cls == "TextButton" or d.cls == "TextBox" then local t = o.Text; if d.cls == "TextBox" and t == "" then t = o.PlaceholderText end; if t ~= "" then n.text = t; n.ts = o.TextSize; n.big = o.Font.Name == "LuckiestGuy"; n.tc = c3(o.TextColor3); n.wrap = o.TextWrapped; n.scaled = o.TextScaled; n.xa = o.TextXAlignment.Name; n.ya = o.TextYAlignment.Name; if d.p.TextXAlignment == nil then n.xa = "Center" end; if d.p.TextYAlignment == nil then n.ya = "Center" end; if n.ts == 0 then n.ts = 14 end; if o.TextTransparency >= 1 then n.text = nil end end end
	if d.cls == "ViewportFrame" and d.p.CurrentCamera then n.view = { parts = parts(o), cam = { d.p.CurrentCamera.CFrame:GetComponents() }, fov = d.p.CurrentCamera.FieldOfView }; n.dark = d.p.ImageColor3 and d.p.ImageColor3.R < 0.1 end
	for _, c in o:GetChildren() do local k = D[c].cls
		if k == "UICorner" then n.round = { c.CornerRadius.Scale, c.CornerRadius.Offset }
		elseif k == "UIStroke" then local s = { t = c.Thickness, c = c3(c.Color) }; if D[c].p.ApplyStrokeMode == nil and n.text then n.out = s else n.stroke = s end
		elseif k == "UIGradient" then if D[c].p.Transparency == nil then local ks = c.Color.Keypoints; n.grad = { a = c3(ks[1].Value), b = c3(ks[#ks].Value), r = c.Rotation } else n.bt = 0.75 end
		elseif k == "UIScale" then n.scale = c.Scale elseif k == "UIPadding" then n.pad = { c.PaddingLeft.Offset, c.PaddingRight.Offset, c.PaddingTop.Offset, c.PaddingBottom.Offset }
		elseif k == "UITextSizeConstraint" then n.maxts = c.MaxTextSize
		elseif k == "UIListLayout" then n.list = { gap = c.Padding.Offset, dir = D[c].p.FillDirection and c.FillDirection.Name or "Vertical", ha = D[c].p.HorizontalAlignment and c.HorizontalAlignment.Name or "Left", va = D[c].p.VerticalAlignment and c.VerticalAlignment.Name or "Top" }
		elseif k == "UIGridLayout" then n.grid = { cx = c.CellSize.X.Offset, cy = c.CellSize.Y.Offset, gx = c.CellPadding.X.Offset, gy = c.CellPadding.Y.Offset }
		elseif E.isa(k, "GuiObject") and c.Visible then table.insert(n.ch, node(c)) end end
	return n end
function M.save(S, HUD, path, cam, opt) opt = opt or {}
	local v = S.cam.ViewportSize; local J = { w = v.X, h = v.Y, k = HUD.k, inset = opt.inset or 0, guis = {}, fov = opt.fov or 60, sky = opt.sky or "#9ad8ff" }
	if cam then J.cam = { cam:GetComponents() }; J.world = parts(S.ws, cam.Position + cam.LookVector * 45, opt.far or 85) end
	for _, g in { HUD.gui, HUD.over } do if g.Enabled then table.insert(J.guis, { inset = g.IgnoreGuiInset, root = node(g.Root) }) end end
	local t = serde.encode("json", J); E.task.spawn(function() end); fs.writeFile(path, t)
end
return M
