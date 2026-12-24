--!nocheck
-- Small helper that makes smooth cartoon shapes out of parts
local B = {}
local CONE, RING = "rbxassetid://1033714", "rbxassetid://3270017"
local V, CF, A = Vector3.new, CFrame.new, CFrame.Angles
local function col(n)
	if typeof(n) == "Color3" then return n end
	return Color3.fromRGB(bit32.band(bit32.rshift(n, 16), 255), bit32.band(bit32.rshift(n, 8), 255), bit32.band(n, 255))
end
B.col = col
-- kinds: box, ball, cyl (standing up), cone (point up), ring (lying flat), wedge
function B.part(parent, kind, size, cf, color, o)
	o = o or {}
	local p = Instance.new(if kind == "wedge" then "WedgePart" else "Part")
	p.Anchored = not o.loose
	p.CanCollide = o.solid == true
	p.CanQuery = o.solid == true
	p.CanTouch = false
	p.CastShadow = o.shadow ~= false
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Material = o.mat or Enum.Material.SmoothPlastic
	p.Color = col(color)
	p.Transparency = o.tr or 0
	p.Reflectance = o.refl or 0
	p.Name = o.name or "P"
	if kind == "cyl" then
		p.Shape = Enum.PartType.Cylinder
		p.Size = V(size.Y, size.X, size.X)
		cf = cf * A(0, 0, math.pi / 2)
	else
		p.Size = V(math.max(size.X, 0.05), math.max(size.Y, 0.05), math.max(size.Z, 0.05))
		if kind == "ball" then
			if math.abs(size.X - size.Y) < 0.001 and math.abs(size.X - size.Z) < 0.001 and not o.mesh then
				p.Shape = Enum.PartType.Ball
			else
				local m = Instance.new("SpecialMesh")
				m.MeshType = Enum.MeshType.Sphere
				m.Parent = p
			end
		elseif kind == "cone" then
			local m = Instance.new("SpecialMesh")
			m.MeshType = Enum.MeshType.FileMesh
			m.MeshId = CONE
			m.Scale = V(size.X / 2.01, size.Y / 0.75, size.Z / 2.01)
			m.Parent = p
		elseif kind == "ring" then
			local m = Instance.new("SpecialMesh")
			m.MeshType = Enum.MeshType.FileMesh
			m.MeshId = RING
			m.Scale = V(size.X / 1.16, size.Z / 1.16, size.Y / 0.16)
			m.Parent = p
			p.Size = V(math.max(size.X, 0.05), math.max(size.Z, 0.05), math.max(size.Y, 0.05))
			cf = cf * A(math.pi / 2, 0, 0)
		end
	end
	p.CFrame = cf
	p.Parent = parent
	return p
end
-- weld a part onto another one (for things a character wears)
function B.weld(p, to)
	p.Anchored = false
	p.Massless = true
	local w = Instance.new("WeldConstraint")
	w.Part0, w.Part1 = to, p
	w.Parent = p
	return p
end
-- an object = a model whose parts all move together around one point
function B.obj(name)
	local m = Instance.new("Model")
	m.Name = name or "Obj"
	return { model = m, parts = {}, offs = {}, anims = {}, n = 0 }
end
function B.add(o, kind, size, cf, color, opt)
	local p = B.part(o.model, kind, size, cf, color, opt)
	o.n += 1
	o.parts[o.n] = p
	o.offs[o.n] = p.CFrame
	return p, o.n
end
-- really change the size of every part (only does work when the size changed)
function B.scale(o, k)
	if o.k == k or (not o.k and k == 1) then return end
	o.k = k
	if not o.sizes then
		o.sizes, o.meshes = {}, {}
		for i = 1, o.n do
			local p = o.parts[i]
			o.sizes[i] = p.Size
			local m = p:FindFirstChildOfClass("SpecialMesh")
			if m and m.MeshType == Enum.MeshType.FileMesh then o.meshes[i] = { m, m.Scale } end
		end
	end
	for i = 1, o.n do
		o.parts[i].Size = o.sizes[i] * k
		if o.meshes[i] then o.meshes[i][1].Scale = o.meshes[i][2] * k end
	end
end
local buf = {}
function B.place(o, cf, sx, sy, scale)
	sx, sy = (sx or 1) * (o.k or 1), (sy or 1) * (o.k or 1)
	local plain = sx == 1 and sy == 1
	local parts, offs = o.parts, o.offs
	local out = table.create(o.n)
	for i = 1, o.n do
		local f = offs[i]
		if not plain then
			local q = f.Position
			f = f - q + Vector3.new(q.X * sx, q.Y * sy, q.Z * sx)
		end
		out[i] = cf * f
	end
	if o.model.Parent and workspace.BulkMoveTo and o.model:IsDescendantOf(workspace) then
		workspace:BulkMoveTo(parts, out, Enum.BulkMoveMode.FireCFrameChanged)
	else
		for i = 1, o.n do parts[i].CFrame = out[i] end
	end
	return buf
end
function B.gui(parent, cls, props)
	local g = Instance.new(cls)
	for k, v in props do g[k] = v end
	g.Parent = parent
	return g
end
return B
