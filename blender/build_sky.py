# PROTOTYPE - NOT FOR PRODUCTION
# Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?
# Date: 2026-12-06
# The Sky Land kit, modelled in Blender: floating-island rock in layered strata with hanging roots (one
# for the islands, one stretched under the road), cottages, a domed shrine, windswept trees, lantern
# posts, and an airship whose propellers are their own piece so they can turn. Writes ../assets/skykit.js.
# Run: blender -b --python build_sky.py -- <out skykit.js> [<preview.png>]
import bpy, bmesh, math, json, sys, os
from mathutils import Vector, Matrix, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kitlib import *

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else 'skykit.js'; PREVIEW = argv[1] if len(argv) > 1 else ''
bpy.ops.wm.read_factory_settings(use_empty=True)
for n, rgb, met, rough, emit in (('stone', (0.5, 0.45, 0.4), 0, 0.92, 0), ('moss', (0.3, 0.5, 0.25), 0, 0.95, 0), ('bark', (0.35, 0.26, 0.18), 0, 0.85, 0), ('leaf', (0.3, 0.55, 0.3), 0, 0.75, 0),
                                 ('iron', (0.16, 0.17, 0.19), 0.7, 0.5, 0), ('metal', (0.55, 0.57, 0.6), 0.6, 0.4, 0), ('paint', (0.6, 0.2, 0.2), 0.1, 0.6, 0),
                                 ('glowpanel', (1.0, 0.8, 0.45), 0, 0.4, 4), ('glowcap', (0.4, 1.0, 0.9), 0, 0.4, 5), ('canvas', (0.85, 0.82, 0.74), 0, 0.7, 0)):
    material(n, rgb, met, rough, emit)
import random
rnd = random.Random(11)
OUTS, META = {}, {}

def strata(P, R, D, bands, seed, roots=0):
    """Floating-island rock: a domed mossy top, then bands of rock stepping inward to a point, roots hanging."""
    segs = 22; rings = []
    for k in range(bands):
        t0, t1 = k / bands, (k + 1) / bands
        for t, inset in ((t0, 1.0), (t1 * 0.94 + t0 * 0.06, 0.9)):  # the top of a band, then its undercut
            base = R * max(0.05, (1 - t) ** 0.7) * inset; ring = []
            for j in range(segs):
                a = TAU * j / segs; n = noise.noise(Vector((math.cos(a) * 1.4, t * 3.0 + seed, math.sin(a) * 1.4)))
                r = base * (1 + 0.2 * n); ring.append(P.bm.verts.new((r * math.cos(a), -D * t, r * math.sin(a))))
            rings.append(ring)
    for k in range(len(rings) - 1):
        A, B = rings[k], rings[k + 1]
        for j in range(segs): P.face((A[j], A[(j + 1) % segs], B[(j + 1) % segs], B[j]), 'stone', smooth=True)
    top = P.bm.verts.new((0, R * 0.04, 0)); A = rings[0]
    for j in range(segs): P.face((top, A[(j + 1) % segs], A[j]), 'moss', smooth=True)
    tip = P.bm.verts.new((R * 0.05, -D * 1.02, -R * 0.03)); B = rings[-1]
    for j in range(segs): P.face((B[j], B[(j + 1) % segs], tip), 'stone', smooth=True)
    for k in range(roots):  # roots hanging off the undercuts
        a = rnd.random() * TAU; t = rnd.uniform(0.1, 0.5); rr0 = R * (1 - t) ** 0.7 * 0.85; x, z = rr0 * math.cos(a), rr0 * math.sin(a); y = -D * t; L = D * rnd.uniform(0.2, 0.5)
        beam(P, (x, y, z), (x * 0.95 + rnd.uniform(-0.3, 0.3) * R * 0.05, y - L * 0.55, z * 0.95), R * 0.012 + 0.02, 'bark'); beam(P, (x * 0.95, y - L * 0.55, z * 0.95), (x * 0.9, y - L, z * 0.9), R * 0.008 + 0.015, 'bark')
BANDS = ((0.86, 0.58, 0.34), (0.58, 0.32, 0.22), (0.92, 0.78, 0.58), (0.70, 0.44, 0.28))  # sandstone strata: ochre, rust, pale, umber; strong enough to stay warm under the sky map's blue light
rockband = lambda co, n, D: tuple(c * (0.88 + 0.22 * noise.noise(co * 0.4)) for c in (BANDS[int(math.floor(-co.y / D * 9 + 0.6 * noise.noise(co * 0.15))) % 4] if n.y < 0.6 and co.y < -0.05 * D else (0.34, 0.70, 0.26)))  # the top and its lip are turf

P = Part('sky_island'); strata(P, 10, 18, 7, 0.3, roots=14); ob = P.done(55); tint(ob, lambda co, n: rockband(co, n, 18)); OUTS['sky_island'] = ob
P = Part('sky_under'); strata(P, 1, 1, 5, 2.1, roots=6); ob = P.done(55); tint(ob, lambda co, n: rockband(co, n, 1)); OUTS['sky_under'] = ob

P = Part('sky_house')  # a cottage: stone plinth, timber walls, lit windows, a pitched roof in the owner's colour, a chimney
box(P, (0, 0.25, 0), (4.6, 0.5, 5.6), 'stone'); box(P, (0, 2.0, 0), (4.0, 3.0, 5.0), 'bark')
for sx in (-1, 1):
    for sz in (-1, 1): box(P, (sx * 2.0, 2.0, sz * 2.5), (0.25, 3.05, 0.25), 'iron')
for z in (-1.3, 1.3):
    for sx in (-1, 1): box(P, (sx * 2.02, 2.2, z), (0.06, 0.9, 0.8), 'glowpanel')
box(P, (0.9, 2.2, 2.52), (0.8, 0.9, 0.06), 'glowpanel'); box(P, (-0.8, 1.55, 2.52), (0.9, 1.9, 0.08), 'iron')
for sx in (-1, 1): box(P, (sx * 1.25, 4.35, 0), (3.0, 0.18, 5.8), 'paint', Matrix.Rotation(sx * -0.62, 3, 'Z'))
for sz in (-1, 1):
    v = [P.bm.verts.new(p) for p in ((-2.0, 3.5, sz * 2.5), (2.0, 3.5, sz * 2.5), (0, 5.05, sz * 2.5))]; P.face(v if sz > 0 else v[::-1], 'bark')
box(P, (1.2, 5.0, -1.4), (0.6, 1.8, 0.6), 'stone'); box(P, (1.2, 5.95, -1.4), (0.75, 0.12, 0.75), 'iron')
ob = P.done(30); tint(ob, lambda co, n: (0.78 + 0.1 * noise.noise(co), 0.56, 0.36)); OUTS['sky_house'] = ob

P = Part('sky_shrine')  # a round shrine: steps, six columns, a ring beam, a domed roof, a light floating inside
cyl(P, (0, 0.3, 0), 3.2, 0.6, 'stone', 18); cyl(P, (0, 0.75, 0), 2.8, 0.3, 'stone', 18)
for k in range(6): a = k * TAU / 6; cyl(P, (math.cos(a) * 2.3, 2.5, math.sin(a) * 2.3), 0.2, 3.2, 'stone', 10)
cyl(P, (0, 4.25, 0), 2.7, 0.35, 'stone', 18); cyl(P, (0, 5.3, 0), 2.6, 1.8, 'paint', 18, r2=0.3); cyl(P, (0, 6.5, 0), 0.08, 0.8, 'iron', 6)
blob(P, (0, 2.4, 0), (0.55, 0.55, 0.55), 'glowcap', 2, 0.05)
ob = P.done(35); tint(ob, lambda co, n: (0.68, 0.64, 0.58) if n.y < 0.6 else (0.4, 0.55, 0.32)); OUTS['sky_shrine'] = ob

tr = skin('sky_tree', [(0, 0, 0), (0.3, 2.2, 0.1), (1.1, 4.0, 0.3), (2.2, 5.2, 0.5)], [(0, 1), (1, 2), (2, 3)], [(0.35, 0.35), (0.26, 0.26), (0.2, 0.2), (0.12, 0.12)], 'bark')
tint(tr, lambda co, n: (0.42, 0.33, 0.24))
P = Part('sky_tree_crown')  # windswept: the crown pushed off to one side
for k in range(5): blob(P, (1.6 + rnd.uniform(-0.6, 1.4), 5.2 + rnd.uniform(-0.4, 0.8), rnd.uniform(-1.0, 1.0)), (1.7, 0.9, 1.4), 'leaf', 2, 0.3, k * 2.3)
cr = P.done(60); tint(cr, lambda co, n: tuple(c * (0.85 + 0.3 * noise.noise(co * 0.8)) for c in (0.32, 0.58, 0.36)))
OUTS['sky_tree'] = join([tr, cr], 'sky_tree')

P = Part('sky_lantern')  # a lantern post: a stone foot, an iron post and arm, the lantern hung from it
box(P, (0, 0.2, 0), (0.7, 0.4, 0.7), 'stone'); cyl(P, (0, 1.8, 0), 0.08, 3.2, 'iron', 8); beam(P, (0, 3.3, 0), (0, 3.3, 0.9), 0.07, 'iron')
beam(P, (0, 3.3, 0.85), (0, 2.95, 0.85), 0.02, 'iron'); blob(P, (0, 2.6, 0.85), (0.28, 0.38, 0.28), 'glowcap', 2, 0.05); cyl(P, (0, 2.95, 0.85), 0.24, 0.1, 'iron', 8)
ob = P.done(40); OUTS['sky_lantern'] = ob

# ---- The airship: front +z, the gondola at the origin, the envelope above it ---------------------------------
P = Part('airship')
prof = [(-16, 0.4), (-13, 2.6), (-9, 4.1), (-4, 4.9), (1, 5.1), (6, 4.8), (10.5, 3.9), (14, 2.3), (15.8, 0.5)]
segs = 24; rings = []
for z, r in prof:
    rings.append([P.bm.verts.new((r * math.cos(TAU * j / segs), 7 + r * math.sin(TAU * j / segs), z)) for j in range(segs)])
for k in range(len(rings) - 1):
    A, B = rings[k], rings[k + 1]
    for j in range(segs): P.face((A[j], A[(j + 1) % segs], B[(j + 1) % segs], B[j]), 'canvas', smooth=True)
tail = P.bm.verts.new((0, 7, -16.4)); nose = P.bm.verts.new((0, 7, 16.1))
for j in range(segs): P.face((rings[0][j], tail, rings[0][(j + 1) % segs]), 'canvas', smooth=True); P.face((rings[-1][(j + 1) % segs], nose, rings[-1][j]), 'canvas', smooth=True)
for z, r in prof[1:-1]: cyl(P, (0, 7, z), r * 1.012, 0.18, 'iron', segs, 'z', caps=False)  # ribs
for sx in (-1, 1): box(P, (sx * 5.05, 7.0, -1.5), (0.1, 0.5, 18), 'glowpanel')  # a lit band down each side
for a in (0, math.pi / 2, math.pi, 3 * math.pi / 2):  # tail fins
    d = Vector((math.cos(a), math.sin(a), 0)); c = Vector((0, 7, -13)) + d * 3.4
    box(P, tuple(c), (0.25 if abs(d.x) < 0.5 else 3.6, 3.6 if abs(d.x) < 0.5 else 0.25, 5.0), 'paint')
box(P, (0, 0, 0), (2.8, 1.9, 9.5), 'bark'); box(P, (0, -0.95, 0), (3.0, 0.15, 9.7), 'iron')
for sx in (-1, 1): box(P, (sx * 1.42, 0.2, 0), (0.06, 0.6, 7.5), 'glowpanel')
box(P, (0, 0.3, 4.9), (2.4, 1.0, 0.4), 'glowpanel'); box(P, (0, 1.05, 0), (2.4, 0.2, 8.8), 'iron')
for sx in (-1, 1):
    for z in (-3.5, 0, 3.5): beam(P, (sx * 1.2, 1.0, z), (sx * 2.2, 2.6, z), 0.12, 'iron')
    cyl(P, (sx * 4.2, 3.5, -2.6), 0.75, 2.8, 'metal', 12, 'z', r2=0.55); beam(P, (sx * 1.4, 0.8, -2.6), (sx * 3.7, 3.4, -2.6), 0.14, 'iron'); beam(P, (sx * 4.2, 4.2, -2.6), (sx * 3.4, 5.6, -2.6), 0.14, 'iron')
ob = P.done(40); tint(ob, lambda co, n: (0.86, 0.83, 0.75) if math.floor((math.atan2(co.y - 7, co.x) + math.pi) / TAU * 12) % 2 else (0.78, 0.74, 0.66)); OUTS['airship'] = ob
META['airship'] = {'props': [[4.2, 3.5, -4.15], [-4.2, 3.5, -4.15]]}
P = Part('airship_prop')  # a propeller: hub and three blades, turning about z
cyl(P, (0, 0, 0), 0.22, 0.4, 'iron', 10, 'z')
for k in range(3): box(P, (math.sin(k * TAU / 3) * 0.75, math.cos(k * TAU / 3) * 0.75, 0), (0.22, 1.4, 0.06), 'metal', Matrix.Rotation(-k * TAU / 3, 3, 'Z'))
OUTS['airship_prop'] = P.done(40)

# ---- Bake, export, preview --------------------------------------------------------------------------------
for name, ob in OUTS.items(): bake_ao(ob, 16)
kit = {}
for name, ob in OUTS.items():
    e = export(ob)
    if name in META: e.update(META[name])
    kit[('craft:' if name.startswith('airship') else 'kit:') + name] = e
head = ('// PROTOTYPE - NOT FOR PRODUCTION\n// Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?\n// Date: 2026-12-06\n'
        '// The Sky Land kit, modelled in Blender by blender/build_sky.py: island rock, cottages, a shrine, trees and lanterns\n// as "kit:<name>"; the airship and its propeller as "craft:<name>". Adds to window.MODELS.\n')
with open(OUT, 'w') as f: f.write(head + 'window.MODELS = Object.assign(window.MODELS || {}, ' + json.dumps(kit) + ');\n')
print('wrote', OUT, os.path.getsize(OUT))
if PREVIEW:
    root = bpy.data.objects.new('root', None); bpy.context.collection.objects.link(root); root.rotation_euler = (math.pi / 2, 0, math.radians(-25))
    layout = {'sky_island': (-14, 0, 0), 'sky_under': (4, 0, 0), 'sky_house': (10, 0, 8), 'sky_shrine': (2, 0, 10), 'sky_tree': (-4, 0, 10), 'sky_lantern': (6, 0, 12), 'airship': (16, 8, -12), 'airship_prop': (16 + 4.2, 8 + 3.5, -12 - 4.15)}
    for name, ob in OUTS.items(): ob.parent = root; x, y, z = layout[name]; ob.location = (x, y, z)
    OUTS['sky_under'].scale = (6, 8, 6)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam)
    cam.location = (4, -58, 18); cam.rotation_euler = (Vector((2, 0, 2)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 34; bpy.context.scene.camera = cam
    for loc, en in (((20, -20, 40), 30000), ((-30, -10, 20), 9000), ((0, 30, 25), 9000)):
        L = bpy.data.objects.new('L', bpy.data.lights.new('L', 'AREA')); L.data.energy = en; L.data.size = 20; L.location = loc
        L.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(L)
    for ob in OUTS.values():
        for m in ob.data.materials:
            if m and m.node_tree and m.name in ('stone', 'moss', 'bark', 'leaf', 'canvas'):
                nt = m.node_tree; p = nt.nodes.get('Principled BSDF'); a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'tint'; nt.links.new(a.outputs['Color'], p.inputs['Base Color'])
    w = bpy.data.worlds.new('w'); w.color = (0.1, 0.12, 0.16); bpy.context.scene.world = w
    sc = bpy.context.scene; sc.cycles.samples = 32; sc.render.resolution_x = 1500; sc.render.resolution_y = 800; sc.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True); print('preview', PREVIEW)
