# PROTOTYPE - NOT FOR PRODUCTION
# Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?
# Date: 2026-12-05
# Builds the parts every car shares in Blender (tyre, alloy rim, brake disc, caliper, the driver
# and the steering wheel) and writes them to ../assets/models.js for the game, plus a preview render.
# Run: blender -b --python build_parts.py -- <out models.js> [<preview.png> [<turn in degrees>]]
# Coordinates are the game's: y up, z forward, x to the car's right. Wheel parts are built for a
# tyre of outer radius 1 and width 1 on the x axis (face outward at +x); the game scales them.
import bpy, bmesh, math, json, base64, struct, sys
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else 'models.js'
PREVIEW = argv[1] if len(argv) > 1 else ''
bpy.ops.wm.read_factory_settings(use_empty=True)
TAU = math.pi * 2

# ---- Materials: names the game maps to its own materials; colours only for the preview ----
MATDEF = {
    'rubber': (0.02, 0.02, 0.022, 0.0, 0.85), 'alloy': (0.75, 0.77, 0.8, 1.0, 0.18), 'rimDark': (0.05, 0.05, 0.06, 0.8, 0.4),
    'accent': (0.1, 0.9, 1.0, 0.0, 0.3), 'disc': (0.45, 0.45, 0.47, 1.0, 0.35), 'caliper': (0.8, 0.05, 0.1, 0.2, 0.3),
    'helmet': (0.9, 0.1, 0.6, 0.3, 0.25), 'visor': (0.05, 0.6, 0.9, 0.9, 0.05), 'stripe': (0.1, 0.9, 1.0, 0.2, 0.3),
    'suit': (0.12, 0.12, 0.16, 0.0, 0.7), 'carbon': (0.03, 0.03, 0.035, 0.4, 0.35), 'strap': (0.6, 0.05, 0.08, 0.0, 0.6),
    'metal': (0.8, 0.8, 0.82, 1.0, 0.2), 'glove': (0.05, 0.05, 0.06, 0.0, 0.6), 'grip': (0.04, 0.04, 0.045, 0.0, 0.9),
}
MAT = {}
for name, (r, g, b, met, rough) in MATDEF.items():
    m = bpy.data.materials.new(name); m.use_nodes = True; p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (r, g, b, 1); p.inputs['Metallic'].default_value = met; p.inputs['Roughness'].default_value = rough
    if name in ('accent', 'stripe'): p.inputs['Emission Color'].default_value = (r, g, b, 1); p.inputs['Emission Strength'].default_value = 2.0
    MAT[name] = m

class Part:  # a bmesh being built, with a list of material names; face.material_index points into it
    def __init__(self, name): self.name = name; self.bm = bmesh.new(); self.mats = []
    def mi(self, mat):
        if mat not in self.mats: self.mats.append(mat)
        return self.mats.index(mat)
    def face(self, vs, mat, smooth=True):
        f = self.bm.faces.new(vs); f.material_index = self.mi(mat); f.smooth = smooth; return f
    def done(self, sharp_deg=None):
        me = bpy.data.meshes.new(self.name); self.bm.normal_update(); self.bm.to_mesh(me); self.bm.free()
        for m in self.mats: me.materials.append(MAT[m])
        if sharp_deg is not None: me.set_sharp_from_angle(angle=math.radians(sharp_deg))
        ob = bpy.data.objects.new(self.name, me); bpy.context.collection.objects.link(ob); return ob

def lathe(P, prof, steps, mat, rfun=None, inward=False, a0=0.0, a1=TAU, closed=True):
    """Turn a profile [(x, r)] about the x axis. Faces point away from the axis unless inward."""
    n = steps if closed else steps + 1; rings = []
    for s in range(n):
        a = a0 + (a1 - a0) * s / steps; ring = []
        for j, (x, r) in enumerate(prof):
            rr = rfun(s, a, j, x, r) if rfun else r
            ring.append(P.bm.verts.new((x, rr * math.cos(a), rr * math.sin(a))))
        rings.append(ring)
    for s in range(steps):
        A, B = rings[s], rings[(s + 1) % n]
        for j in range(len(prof) - 1):
            q = (A[j], B[j], B[j + 1], A[j + 1])
            P.face(q[::-1] if inward else q, mat)
    return rings

def box(P, center, size, mat, rot=None, smooth=False):
    """A box: center, size (x, y, z), optional rotation matrix about its center."""
    cx, cy, cz = center; hx, hy, hz = size[0] / 2, size[1] / 2, size[2] / 2; R = rot or Matrix.Identity(3)
    corners = [Vector(((-1) ** (i >> 2 & 1) * hx * -1, (-1) ** (i >> 1 & 1) * hy * -1, (-1) ** (i & 1) * hz * -1)) for i in range(8)]
    vs = [P.bm.verts.new(tuple(Vector((cx, cy, cz)) + R @ c)) for c in corners]
    for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): P.face([vs[i] for i in f], mat, smooth)

def ellipsoid(P, center, radii, mat, seg=24, rings=12, keep=None):
    """A UV ellipsoid; keep(direction) may drop faces to cut a patch out of it."""
    cx, cy, cz = center; verts = []
    for i in range(rings + 1):
        th = math.pi * i / rings; row = []
        for j in range(seg):
            ph = TAU * j / seg; d = Vector((math.sin(th) * math.cos(ph), math.cos(th), math.sin(th) * math.sin(ph)))
            row.append((P.bm.verts.new((cx + d.x * radii[0], cy + d.y * radii[1], cz + d.z * radii[2])), d))
        verts.append(row)
    for i in range(rings):
        for j in range(seg):
            a, b, c, d = verts[i][j], verts[i][(j + 1) % seg], verts[i + 1][(j + 1) % seg], verts[i + 1][j]
            mid = (a[1] + b[1] + c[1] + d[1]).normalized()
            if keep and not keep(mid): continue
            if i == 0: P.face((a[0], d[0], c[0]), mat)
            elif i == rings - 1: P.face((a[0], d[0], b[0]), mat)
            else: P.face((a[0], d[0], c[0], b[0]), mat)

def tube(P, p0, p1, r0, r1, mat, seg=12, caps=True):
    """A tapered tube from p0 to p1, with rounded ends."""
    p0, p1 = Vector(p0), Vector(p1); ax = (p1 - p0).normalized()
    up = Vector((0, 1, 0)) if abs(ax.y) < 0.9 else Vector((1, 0, 0)); u = ax.cross(up).normalized(); v = ax.cross(u)
    ring = lambda c, r: [P.bm.verts.new(tuple(c + (u * math.cos(TAU * k / seg) + v * math.sin(TAU * k / seg)) * r)) for k in range(seg)]
    A, B = ring(p0, r0), ring(p1, r1)
    for k in range(seg): P.face((A[k], A[(k + 1) % seg], B[(k + 1) % seg], B[k]), mat)
    if caps:
        ellipsoid(P, tuple(p0), (r0, r0, r0), mat, seg=seg, rings=8); ellipsoid(P, tuple(p1), (r1, r1, r1), mat, seg=seg, rings=8)

def torus(P, center, R, r, mat, seg=40, sides=10, plane='xy'):
    cx, cy, cz = center; rows = []
    for i in range(seg):
        a = TAU * i / seg; row = []
        for j in range(sides):
            b = TAU * j / sides; d = R + r * math.cos(b); w = r * math.sin(b)
            p = (d * math.cos(a), d * math.sin(a), w) if plane == 'xy' else (d * math.cos(a), w, d * math.sin(a)) if plane == 'xz' else (w, d * math.cos(a), d * math.sin(a))
            row.append(P.bm.verts.new((cx + p[0], cy + p[1], cz + p[2])))
        rows.append(row)
    for i in range(seg):
        for j in range(sides):
            a, b = rows[i][j], rows[i][(j + 1) % sides]; c, d = rows[(i + 1) % seg][(j + 1) % sides], rows[(i + 1) % seg][j]
            P.face((a, d, c, b), mat)

# ================================================================ the tyre
STEPS = 96
tyre = Part('tyre')
prof = [(-0.44, 0.62), (-0.5, 0.66), (-0.535, 0.76), (-0.535, 0.86), (-0.505, 0.93), (-0.455, 0.975), (-0.385, 1.0), (-0.21, 1.0), (-0.17, 0.968), (-0.12, 0.968),
        (-0.08, 1.0), (0.08, 1.0), (0.12, 0.968), (0.17, 0.968), (0.21, 1.0), (0.385, 1.0), (0.455, 0.975), (0.505, 0.93), (0.535, 0.86), (0.535, 0.76), (0.5, 0.66), (0.44, 0.62), (-0.44, 0.62)]
def tread(s, a, j, x, r):  # staggered blocks: a groove every sixth step, shifted across the width so they run as chevrons
    if r < 0.999: return r
    return 0.966 if (s + int(abs(x) * 18)) % 6 == 0 else r
lathe(tyre, prof, STEPS, 'rubber', tread)
# raised sidewall bands on both faces
for sx in (-1, 1): lathe(tyre, [(sx * 0.538, 0.79), (sx * 0.548, 0.80), (sx * 0.548, 0.83), (sx * 0.538, 0.84)][::(1 if sx > 0 else -1)], STEPS, 'rubber')
O_tyre = tyre.done(sharp_deg=38)

# ================================================================ the rim: barrel, lip, ten spokes, hub, nuts
rim = Part('rim')
lathe(rim, [(-0.42, 0.6), (0.36, 0.6)], 48, 'rimDark', inward=True)
lathe(rim, [(0.34, 0.6), (0.4, 0.6), (0.43, 0.62), (0.415, 0.645), (0.37, 0.64)], 64, 'alloy')
lathe(rim, [(0.36, 0.545), (0.38, 0.6)], 64, 'alloy')
for k in range(5):
    for off in (-0.13, 0.13):  # a pair of spokes per arm
        a = TAU * k / 5 + off
        for (r0, r1, x0, x1) in ((0.12, 0.57, 0.425, 0.36),):
            n = 6
            pts = []
            for t in range(n + 1):
                u = t / n; r = r0 + (r1 - r0) * u; x = x0 + (x1 - x0) * u - 0.02 * math.sin(math.pi * u)
                w = 0.05 - 0.018 * u; ang = a - off * u * 0.6  # the pair meets at the hub
                c, s_ = math.cos(ang), math.sin(ang); tx, ty = -s_, c
                pts.append([(x + 0.03, r * c + tx * w / 2, r * s_ + ty * w / 2), (x + 0.03, r * c - tx * w / 2, r * s_ - ty * w / 2),
                            (x - 0.03, r * c - tx * w / 2, r * s_ - ty * w / 2), (x - 0.03, r * c + tx * w / 2, r * s_ + ty * w / 2)])
            V = [[rim.bm.verts.new(p) for p in ring] for ring in pts]
            for t in range(n):
                for e in range(4):
                    rim.face((V[t][e], V[t][(e + 1) % 4], V[t + 1][(e + 1) % 4], V[t + 1][e]), 'alloy')
lathe(rim, [(0.39, 0.0), (0.44, 0.0), (0.45, 0.1), (0.44, 0.15), (0.40, 0.16)], 32, 'alloy')
lathe(rim, [(0.451, 0.0), (0.451, 0.055)], 24, 'accent')
for k in range(5):
    a = TAU * k / 5 + 0.3; y, z = 0.1 * math.cos(a), 0.1 * math.sin(a)
    tube(rim, (0.43, y, z), (0.465, y, z), 0.02, 0.02, 'metal', seg=6, caps=False)
lathe(rim, [(0.42, 0.62), (0.425, 0.625)], 64, 'accent')  # a thin lit line round the lip
O_rim = rim.done(sharp_deg=35)

# ================================================================ brake disc (turns) and caliper (steers)
disc = Part('disc')
lathe(disc, [(0.05, 0.2), (0.05, 0.47), (0.12, 0.47), (0.12, 0.2), (0.05, 0.2)], 48, 'disc')
lathe(disc, [(0.11, 0.14), (0.2, 0.14), (0.2, 0.21), (0.11, 0.21), (0.11, 0.14)], 24, 'rimDark')
O_disc = disc.done(sharp_deg=30)
cal = Part('caliper')
lathe(cal, [(0.0, 0.36), (0.0, 0.53), (0.17, 0.53), (0.17, 0.36), (0.0, 0.36)], 10, 'caliper', a0=math.radians(55), a1=math.radians(125), closed=False)
O_cal = cal.done(sharp_deg=30)

# ================================================================ the driver, from the hips up
HY = 0.42  # helmet centre; the game's crests are placed from it
drv = Part('driver')
ellipsoid(drv, (0, -0.03, 0), (0.28, 0.25, 0.2), 'suit', 28, 14)                       # torso
for sx in (-1, 1):
    ellipsoid(drv, (sx * 0.25, 0.1, 0.0), (0.11, 0.1, 0.11), 'suit', 16, 8)              # shoulders
    tube(drv, (sx * 0.27, 0.09, 0.03), (sx * 0.31, -0.06, 0.25), 0.072, 0.064, 'suit')   # upper arm
    tube(drv, (sx * 0.31, -0.06, 0.25), (sx * 0.19, 0.03, 0.43), 0.062, 0.052, 'suit')   # forearm
    tube(drv, (sx * 0.205, 0.022, 0.415), (sx * 0.195, 0.028, 0.425), 0.058, 0.058, 'stripe', 12, caps=False)  # cuff
    ellipsoid(drv, (sx * 0.17, 0.045, 0.465), (0.062, 0.058, 0.085), 'glove', 14, 8)     # glove round the rim
    box(drv, (sx * 0.11, 0.0, 0.192), (0.05, 0.36, 0.02), 'strap', Matrix.Rotation(sx * 0.12, 3, 'Z'))  # harness
box(drv, (0, -0.07, 0.205), (0.09, 0.07, 0.03), 'metal')                                 # buckle
box(drv, (0, 0.02, 0.2), (0.022, 0.3, 0.01), 'stripe')                                   # zip line
tube(drv, (0, 0.12, 0), (0, 0.24, 0.01), 0.075, 0.07, 'suit', 12, caps=False)            # neck
torus(drv, (0, 0.165, -0.01), 0.13, 0.03, 'carbon', 32, 8, plane='xz')                  # head-and-neck support: a ring on the shoulders
for sx in (-1, 1): tube(drv, (sx * 0.12, 0.17, 0.06), (sx * 0.1, 0.12, 0.17), 0.028, 0.024, 'carbon', 8)  # its arms down the chest
box(drv, (0, 0.0, -0.198), (0.06, 0.34, 0.012), 'stripe')                                 # a stripe down the back
HS = 0.8  # the helmet at 0.8 of the old drawn size: closer to a person's proportions; the game scales crests to match
hs = (0.25 * HS, 0.245 * HS, 0.275 * HS)
def visor_patch(d): return d.z > 0.42 and -0.18 < d.y < 0.33
def stripe_patch(d): return abs(d.x) < 0.09 and d.y > 0.05 and not visor_patch(d) and d.z < 0.55
ellipsoid(drv, (0, HY, 0), hs, 'helmet', 36, 18, keep=lambda d: not visor_patch(d))   # shell, open where the visor sits
ellipsoid(drv, (0, HY, 0.004), (hs[0] * 1.012, hs[1] * 1.012, hs[2] * 1.012), 'visor', 36, 18, keep=visor_patch)
ellipsoid(drv, (0, HY, 0), (hs[0] * 1.008, hs[1] * 1.008, hs[2] * 1.008), 'stripe', 36, 18, keep=stripe_patch)
ellipsoid(drv, (0, HY - 0.02, 0.005), (hs[0] * 0.92, hs[1] * 0.92, hs[2] * 0.92), 'suit', 20, 10, keep=visor_patch)  # dark inside behind the visor
box(drv, (0, HY - 0.15, 0.185), (0.12, 0.04, 0.05), 'carbon', Matrix.Rotation(0.5, 3, 'X'))  # chin vent
O_drv = drv.done(sharp_deg=55)

# ================================================================ the steering wheel (turns about its own z)
st = Part('steer')
torus(st, (0, 0, 0), 0.17, 0.024, 'grip', 40, 10)
for a in (0, math.pi, -math.pi / 2):
    box(st, (math.cos(a) * 0.09, math.sin(a) * 0.09, 0), (0.12, 0.035, 0.025), 'carbon', Matrix.Rotation(a, 3, 'Z'))
box(st, (0, 0, -0.01), (0.12, 0.08, 0.04), 'carbon'); box(st, (0, 0.012, 0.012), (0.09, 0.035, 0.006), 'accent')
for sx in (-1, 1): box(st, (sx * 0.05, -0.02, 0.012), (0.018, 0.018, 0.008), 'stripe')
O_st = st.done(sharp_deg=40)
STEER_AT = (0.0, 0.05, 0.5); STEER_TILT = -0.42  # the wheel's centre and its lean back toward the driver (about x)

# ================================================================ export
def pack(fmt, arr): return base64.b64encode(struct.pack('<%d%s' % (len(arr), fmt), *arr)).decode('ascii')
def export(ob):
    me = ob.data; me.calc_loop_triangles(); cn = me.corner_normals; uvl = me.uv_layers.active.data if me.uv_layers.active else None
    key2i, pos, nor, uv, groups, idx = {}, [], [], [], [], []
    by = {}
    for t in me.loop_triangles: by.setdefault(t.material_index, []).append(t)
    for mi in sorted(by):
        start = len(idx)
        for t in by[mi]:
            for l in t.loops:
                vi = me.loops[l].vertex_index; n = cn[l].vector; key = (vi, round(n.x, 3), round(n.y, 3), round(n.z, 3))
                if key not in key2i:
                    key2i[key] = len(pos) // 3; co = me.vertices[vi].co; pos += [co.x, co.y, co.z]; nor += [n.x, n.y, n.z]
                    u = uvl[l].uv if uvl else (0, 0); uv += [u[0], u[1]]
                idx.append(key2i[key])
        groups.append({'start': start, 'count': len(idx) - start, 'mat': me.materials[mi].name})
    print('export', ob.name, 'verts', len(pos) // 3, 'tris', len(idx) // 3)
    return {'pos': pack('f', pos), 'nor': pack('f', nor), 'uv': pack('f', uv), 'idx': pack('I', idx), 'groups': groups}
models = {o.name: export(o) for o in (O_tyre, O_rim, O_disc, O_cal, O_drv, O_st)}
models['steer']['at'] = STEER_AT; models['steer']['tilt'] = STEER_TILT; models['driver']['helmetY'] = HY; models['driver']['helmetScale'] = HS
head = ('// PROTOTYPE - NOT FOR PRODUCTION\n// Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?\n// Date: 2026-12-05\n'
        '// Parts modelled in Blender by blender/build_parts.py: tyre, rim, brake disc, caliper, driver, steering\n// wheel. Base64 typed arrays (position, normal, uv, index) with material groups; karts.js builds meshes from them.\n')
with open(OUT, 'w') as f: f.write(head + 'window.MODELS = ' + json.dumps(models) + ';\n')
print('wrote', OUT)

# ================================================================ preview render (Blender's own z-up: turn the game's y-up parts upright)
if PREVIEW:
    root = bpy.data.objects.new('root', None); bpy.context.collection.objects.link(root); root.rotation_euler = (math.pi / 2, 0, 0)
    for ob, loc, sc in ((O_tyre, (-1.6, 0, 0), 0.8), (O_rim, (-1.6, 0, 0), 0.8), (O_disc, (-1.6, 0, 0), 0.8), (O_cal, (-1.6, 0, 0), 0.8), (O_drv, (0.9, -0.4, 0), 2.2)):
        ob.parent = root; ob.location = loc; ob.scale = (sc, sc, sc)
    O_st.parent = root; O_st.location = (0.9 + STEER_AT[0] * 2.2, -0.4 + STEER_AT[1] * 2.2, STEER_AT[2] * 2.2); O_st.rotation_euler = (STEER_TILT, 0, 0); O_st.scale = (2.2, 2.2, 2.2)
    root.rotation_euler = (math.pi / 2, 0, math.radians(float(argv[2]) if len(argv) > 2 else -150))
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam)
    cam.location = (0.2, -5.2, 1.3); cam.rotation_euler = (math.radians(80), 0, 0); cam.data.lens = 40; bpy.context.scene.camera = cam
    for (loc, en, col) in (((3, -3, 4), 900, (1, 0.95, 0.9)), ((-4, -2, 2), 400, (0.3, 0.9, 1.0)), ((0, 4, 3), 600, (1, 0.3, 0.8))):
        L = bpy.data.objects.new('L', bpy.data.lights.new('L', 'AREA')); L.data.energy = en; L.data.size = 3; L.data.color = col; L.location = loc
        L.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(L)
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.02, 0.025, 0.04, 1); bpy.context.scene.world = w
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.device = 'CPU'; sc.render.resolution_x = 1200; sc.render.resolution_y = 640
    sc.render.filepath = PREVIEW; bpy.ops.render.render(write_still=True); print('preview', PREVIEW)
