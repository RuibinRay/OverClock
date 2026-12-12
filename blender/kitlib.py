# PROTOTYPE - NOT FOR PRODUCTION
# Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?
# Date: 2026-12-05
# Shared helpers for the Blender build scripts: building meshes in the game's frame (y up, z forward),
# baking ambient occlusion into vertex colours, and writing parts in the game's model format.
import bpy, bmesh, math, base64, struct
from mathutils import Vector, Matrix
TAU = math.pi * 2
MAT = {}

def material(name, rgb=(0.7, 0.7, 0.7), metal=0.0, rough=0.6, emit=0.0):
    if name in MAT: return MAT[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*rgb, 1); p.inputs['Metallic'].default_value = metal; p.inputs['Roughness'].default_value = rough
    if emit: p.inputs['Emission Color'].default_value = (*rgb, 1); p.inputs['Emission Strength'].default_value = emit
    MAT[name] = m; return m

class Part:
    def __init__(self, name): self.name = name; self.bm = bmesh.new(); self.mats = []
    def mi(self, mat):
        if mat not in self.mats: self.mats.append(mat)
        return self.mats.index(mat)
    def face(self, vs, mat, smooth=False):
        f = self.bm.faces.new(vs); f.material_index = self.mi(mat); f.smooth = smooth; return f
    def done(self, sharp_deg=None):
        me = bpy.data.meshes.new(self.name); self.bm.normal_update(); self.bm.to_mesh(me); self.bm.free()
        for m in self.mats: me.materials.append(MAT.get(m) or material(m))
        if sharp_deg is not None: me.set_sharp_from_angle(angle=math.radians(sharp_deg))
        ob = bpy.data.objects.new(self.name, me); bpy.context.collection.objects.link(ob); return ob

def box(P, center, size, mat, rot=None):
    cx, cy, cz = center; hx, hy, hz = size[0] / 2, size[1] / 2, size[2] / 2; R = rot or Matrix.Identity(3); C = Vector((cx, cy, cz))
    pts = [(-hx, -hy, -hz), (hx, -hy, -hz), (hx, hy, -hz), (-hx, hy, -hz), (-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz)]
    v = [P.bm.verts.new(tuple(C + R @ Vector(p))) for p in pts]
    for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 5), (0, 4, 7, 3)): P.face([v[i] for i in f], mat)

def beam(P, p0, p1, w, mat, h=None):
    """A square bar from p0 to p1, w thick (h tall if given)."""
    p0, p1 = Vector(p0), Vector(p1); d = p1 - p0; L = d.length; ax = d.normalized()
    up = Vector((0, 1, 0)) if abs(ax.y) < 0.95 else Vector((1, 0, 0)); u = ax.cross(up).normalized(); v = ax.cross(u)
    R = Matrix((u, v, ax)).transposed(); box(P, tuple((p0 + p1) / 2), (w, h or w, L), mat, R)

def cyl(P, center, r, h, mat, seg=12, axis='y', r2=None, caps=True):
    cx, cy, cz = center; r2 = r if r2 is None else r2; A, B = [], []
    for k in range(seg):
        a = TAU * k / seg; c, s = math.cos(a), math.sin(a)
        if axis == 'y': A.append((cx + c * r, cy - h / 2, cz + s * r)); B.append((cx + c * r2, cy + h / 2, cz + s * r2))
        elif axis == 'z': A.append((cx + c * r, cy + s * r, cz - h / 2)); B.append((cx + c * r2, cy + s * r2, cz + h / 2))
        else: A.append((cx - h / 2, cy + c * r, cz + s * r)); B.append((cx + h / 2, cy + c * r2, cz + s * r2))
    A = [P.bm.verts.new(p) for p in A]; B = [P.bm.verts.new(p) for p in B]
    for k in range(seg): P.face((A[k], A[(k + 1) % seg], B[(k + 1) % seg], B[k])[::(-1 if axis == 'y' else 1)], mat, smooth=True)
    if caps:
        P.face(A[::(1 if axis == 'y' else -1)], mat); P.face(B[::(-1 if axis == 'y' else 1)], mat)

def skin(name, verts, edges, radii, mat, levels=2, root=0):
    """An organic body grown over a skeleton by the Skin modifier, smoothed by subdivision.
    verts: skeleton points (game frame); radii: (across, up) thickness at each point."""
    me = bpy.data.meshes.new(name); me.from_pydata(verts, edges, []); ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    ob.modifiers.new('skin', 'SKIN')
    for i, r in enumerate(radii): me.skin_vertices[0].data[i].radius = r
    me.skin_vertices[0].data[root].use_root = True
    sub = ob.modifiers.new('sub', 'SUBSURF'); sub.levels = levels; sub.render_levels = levels
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier='skin'); bpy.ops.object.modifier_apply(modifier='sub')
    ob.data.materials.append(MAT.get(mat) or material(mat))
    for p in ob.data.polygons: p.use_smooth = True
    return ob

def blob(P, c, r, mat, sub=2, rough=0.22, seed=0.0):
    """A lumpy ball: an icosphere pushed in and out by noise. c: centre, r: (x, y, z) radii."""
    from mathutils import noise
    res = bmesh.ops.create_icosphere(P.bm, subdivisions=sub, radius=1.0, matrix=Matrix.Identity(4), calc_uvs=False)
    vs = res['verts']; mi = P.mi(mat)
    for v in vs:
        d = v.co.normalized(); k = 1 + rough * noise.noise(d * 2.2 + Vector((seed, seed * 1.7, seed * 0.3)))
        v.co = Vector((c[0] + d.x * r[0] * k, c[1] + d.y * r[1] * k, c[2] + d.z * r[2] * k))
    for f in {f for v in vs for f in v.link_faces}: f.material_index = mi; f.smooth = True

def join(obs, name):
    """Several objects into one, keeping each one's materials."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); obs[0].name = name; obs[0].data.name = name; return obs[0]

def tint(ob, fn):
    """A per-vertex colour from fn(position, normal) -> (r, g, b): the creature's markings, the moss on a stone."""
    me = ob.data
    if 'tint' not in me.color_attributes: me.color_attributes.new('tint', 'BYTE_COLOR', 'POINT')
    t = me.color_attributes['tint']
    for v in me.vertices: c = fn(v.co, v.normal); t.data[v.index].color = (c[0], c[1], c[2], 1.0)

def bake_ao(ob, samples=24):
    """Ambient occlusion into a per-vertex colour, with the object alone in the scene."""
    others = [o for o in bpy.context.scene.objects if o is not ob]
    for o in others: o.hide_render = True
    try:
        me = ob.data
        if 'ao' not in me.color_attributes: me.color_attributes.new('ao', 'BYTE_COLOR', 'POINT')
        me.color_attributes.active_color = me.color_attributes['ao']
        sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.device = 'CPU'
        bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
        bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        ok = True
    except Exception as e:
        print('ao bake failed for', ob.name, e); ok = False
    for o in others: o.hide_render = False
    return ok

def pack(fmt, arr): return base64.b64encode(struct.pack('<%d%s' % (len(arr), fmt), *arr)).decode('ascii')

def export(ob):
    """The mesh as the game reads it: positions, normals, uvs, optional AO colours, indices, material groups."""
    me = ob.data; me.calc_loop_triangles(); cn = me.corner_normals; uvl = me.uv_layers.active.data if me.uv_layers.active else None
    ao = me.color_attributes.get('ao'); tn = me.color_attributes.get('tint')
    key2i, pos, nor, uv, col, idx, groups, by = {}, [], [], [], [], [], [], {}
    for t in me.loop_triangles: by.setdefault(t.material_index, []).append(t)
    for mi in sorted(by):
        start = len(idx)
        for t in by[mi]:
            for l in t.loops:
                vi = me.loops[l].vertex_index; n = cn[l].vector; key = (vi, round(n.x, 3), round(n.y, 3), round(n.z, 3))
                if key not in key2i:
                    key2i[key] = len(pos) // 3; c = me.vertices[vi].co; pos += [c.x, c.y, c.z]; nor += [n.x, n.y, n.z]
                    u = uvl[l].uv if uvl else (0, 0); uv += [u[0], u[1]]
                    if ao or tn:
                        g = 1.0
                        if ao: a = ao.data[vi].color; g = max(0.0, min(1.0, (a[0] + a[1] + a[2]) / 3)); g = 0.45 + 0.55 * math.sqrt(g)  # softened: corner-sampled occlusion is harsh, so it only darkens creases
                        t = tn.data[vi].color if tn else (1, 1, 1)
                        col += [int(max(0, min(1, t[k] * g)) * 255) for k in range(3)]
                idx.append(key2i[key])
        groups.append({'start': start, 'count': len(idx) - start, 'mat': me.materials[mi].name})
    out = {'pos': pack('f', pos), 'nor': pack('f', nor), 'uv': pack('f', uv), 'idx': pack('I', idx), 'groups': groups}
    if col: out['col'] = pack('B', col)
    print('export', ob.name, 'verts', len(pos) // 3, 'tris', len(idx) // 3)
    return out
