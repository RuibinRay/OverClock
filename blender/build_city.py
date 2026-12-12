# PROTOTYPE - NOT FOR PRODUCTION
# Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?
# Date: 2026-12-05
# The city kit: pieces the track builder bolts onto buildings and lines the streets with. Each is
# modelled at real size with ambient occlusion baked into its vertex colours, then written to
# ../assets/citykit.js. Wall pieces: origin where they meet the wall, at their foot, +z away from the
# wall. Standing pieces: origin on the ground at their centre, +z their front.
# Run: blender -b --python build_city.py -- <out citykit.js> [<preview.png>]
import bpy, math, json, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kitlib import *

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else 'citykit.js'; PREVIEW = argv[1] if len(argv) > 1 else ''
bpy.ops.wm.read_factory_settings(use_empty=True)
for n, rgb, met, rough, emit in (('metal', (0.55, 0.57, 0.6), 0.6, 0.45, 0), ('dark', (0.12, 0.13, 0.15), 0.5, 0.5, 0), ('rust', (0.42, 0.27, 0.18), 0.3, 0.8, 0),
                                 ('concrete', (0.47, 0.46, 0.46), 0, 0.9, 0), ('iron', (0.16, 0.17, 0.19), 0.7, 0.5, 0), ('fabric', (0.8, 0.2, 0.3), 0, 0.9, 0),
                                 ('glowpanel', (0.2, 0.9, 1.0), 0, 0.4, 3), ('light', (1.0, 0.93, 0.8), 0, 0.3, 6), ('beacon', (1.0, 0.1, 0.1), 0, 0.3, 6),
                                 ('stripe', (0.95, 0.7, 0.1), 0, 0.5, 0), ('paint', (0.2, 0.45, 0.3), 0.2, 0.55, 0), ('glass', (0.05, 0.08, 0.1), 0.9, 0.05, 0)):
    material(n, rgb, met, rough, emit)
PARTS = []
def finish(P, sharp=40): ob = P.done(sharp); PARTS.append(ob); return ob

# ---- On the walls ---------------------------------------------------------------------------------
P = Part('ac')  # an air-conditioning unit on two brackets
box(P, (0, 0.35, 0.33), (1.0, 0.7, 0.56), 'metal'); cyl(P, (0.12, 0.36, 0.615), 0.26, 0.02, 'dark', 16, 'z')
for k in range(5): box(P, (0.12, 0.16 + k * 0.1, 0.63), (0.56, 0.018, 0.02), 'iron')
for k in range(4): box(P, (-0.36, 0.14 + k * 0.13, 0.62), (0.18, 0.06, 0.02), 'dark')
for sx in (-0.38, 0.38): beam(P, (sx, -0.02, 0.0), (sx, -0.02, 0.62), 0.05, 'iron'); beam(P, (sx, -0.3, 0.0), (sx, -0.02, 0.5), 0.04, 'iron')
box(P, (0.42, 0.05, 0.05), (0.06, 0.06, 0.1), 'rust')
finish(P)

P = Part('balcony')  # a concrete slab with a steel railing
box(P, (0, 0.0, 0.65), (3.0, 0.18, 1.3), 'concrete'); box(P, (0, -0.12, 0.65), (2.9, 0.06, 1.2), 'dark')
for k in range(13): x = -1.44 + k * 0.24; beam(P, (x, 0.09, 1.26), (x, 1.05, 1.26), 0.035, 'iron')
for k in range(5): z = 0.05 + k * 0.3; beam(P, (-1.46, 0.09, z), (-1.46, 1.05, z), 0.035, 'iron'); beam(P, (1.46, 0.09, z), (1.46, 1.05, z), 0.035, 'iron')
beam(P, (-1.48, 1.07, 1.26), (1.48, 1.07, 1.26), 0.06, 'iron'); beam(P, (-1.48, 1.07, 0.0), (-1.48, 1.07, 1.26), 0.06, 'iron'); beam(P, (1.48, 1.07, 0.0), (1.48, 1.07, 1.26), 0.06, 'iron')
cyl(P, (0.9, 0.3, 0.4), 0.2, 0.4, 'rust', 10); box(P, (0.9, 0.62, 0.4), (0.5, 0.3, 0.4), 'paint')  # a pot and something growing in it
box(P, (-0.8, 0.5, 0.3), (0.6, 0.9, 0.4), 'dark')  # a cabinet
finish(P)

P = Part('fescape')  # one floor of fire escape: a grated landing and the stair to the next
box(P, (0, 0, 0.6), (3.2, 0.08, 1.2), 'iron')
for k in range(10): box(P, (-1.45 + k * 0.32, 0.045, 0.6), (0.03, 0.02, 1.16), 'dark')
for x in (-1.58, 1.58): beam(P, (x, 0.04, 1.18), (x, 1.0, 1.18), 0.04, 'iron')
beam(P, (-1.6, 1.0, 1.18), (1.6, 1.0, 1.18), 0.05, 'iron'); beam(P, (-1.6, 0.5, 1.18), (1.6, 0.5, 1.18), 0.03, 'iron')
for x in (-1.6, 1.6): beam(P, (x, 1.0, 0.0), (x, 1.0, 1.18), 0.05, 'iron')
for side in (0.15, 0.95):  # stringers from this landing up to the next
    beam(P, (-1.2, 0.05, side), (1.3, 4.0, side), 0.06, 'iron', 0.16)
for k in range(11): t = (k + 0.5) / 11; box(P, (-1.2 + 2.5 * t, 0.05 + 3.95 * t, 0.55), (0.18, 0.03, 0.78), 'iron')
beam(P, (-1.2, 1.0, 1.0), (1.3, 4.9, 1.0), 0.04, 'iron')
for x in (-1.5, 1.5): beam(P, (x, -0.04, 0.02), (x, -0.5, 1.0), 0.05, 'iron')
finish(P)

P = Part('pipes')  # a run of three pipes up one storey, with brackets and a valve
for x, r, m in ((-0.18, 0.09, 'metal'), (0.06, 0.06, 'rust'), (0.24, 0.05, 'metal')): cyl(P, (x, 2.0, 0.16), r, 4.0, m, 10)
for y in (0.5, 2.5): box(P, (0.03, y, 0.08), (0.6, 0.08, 0.16), 'iron')
cyl(P, (-0.18, 1.4, 0.3), 0.13, 0.2, 'dark', 10, 'z'); cyl(P, (-0.18, 1.4, 0.42), 0.16, 0.03, 'stripe', 12, 'z')
finish(P)

P = Part('awning')  # a shop awning: a sloped canvas on two arms, a valance at the front
q = [Vector((-1.75, 3.3, 0.02)), Vector((1.75, 3.3, 0.02)), Vector((1.75, 2.75, 1.5)), Vector((-1.75, 2.75, 1.5))]
v = [P.bm.verts.new(tuple(p)) for p in q]; P.face(v, 'fabric'); P.face([P.bm.verts.new(tuple(p)) for p in q][::-1], 'fabric')  # two-sided: the back needs its own vertices
for k in range(7):  # ribs under the canvas
    x = -1.7 + k * 3.4 / 6; beam(P, (x, 3.28, 0.04), (x, 2.73, 1.48), 0.025, 'iron')
for side in (-1, 1): q2 = [(side * 1.75, 3.3, 0.02), (side * 1.75, 2.75, 1.5), (side * 1.75, 2.75, 0.02)]; vv = [P.bm.verts.new(p) for p in q2]; ww = [P.bm.verts.new(p) for p in q2]; P.face(vv if side > 0 else vv[::-1], 'fabric'); P.face(ww[::-1] if side > 0 else ww, 'fabric')
box(P, (0, 2.58, 1.5), (3.5, 0.34, 0.03), 'fabric')
for x in (-1.6, 1.6): beam(P, (x, 2.2, 0.0), (x, 2.74, 1.46), 0.04, 'iron')
box(P, (0, 2.95, 0.08), (3.6, 0.6, 0.12), 'dark'); box(P, (0, 2.95, 0.15), (3.3, 0.36, 0.02), 'glowpanel')  # a lit fascia above the door
finish(P)

P = Part('blade')  # a blade sign standing out from the wall: a lit box on two arms
box(P, (0, 1.5, 0.9), (0.24, 3.0, 1.3), 'dark'); box(P, (0.125, 1.5, 0.9), (0.012, 2.8, 1.16), 'glowpanel'); box(P, (-0.125, 1.5, 0.9), (0.012, 2.8, 1.16), 'glowpanel')
for y in (0.3, 2.7): beam(P, (0, y, 0.0), (0, y, 0.3), 0.07, 'iron')
box(P, (0, 3.04, 0.9), (0.3, 0.06, 1.36), 'metal'); box(P, (0, -0.04, 0.9), (0.3, 0.06, 1.36), 'metal')
finish(P)

# ---- On the roofs ---------------------------------------------------------------------------------
P = Part('tank')  # a water tank on a steel stand, with a ladder
cyl(P, (0, 3.3, 0), 1.15, 2.3, 'rust', 16); cyl(P, (0, 4.75, 0), 1.2, 0.6, 'dark', 16, r2=0.12)
for k in range(3): cyl(P, (0, 2.5 + k * 0.8, 0), 1.17, 0.07, 'iron', 16, caps=False)
for a in range(4):
    x, z = math.cos(a * math.pi / 2 + 0.785) * 0.9, math.sin(a * math.pi / 2 + 0.785) * 0.9
    beam(P, (x, 0, z), (x, 2.15, z), 0.12, 'iron')
for a in range(4):
    a0, a1 = a * math.pi / 2 + 0.785, (a + 1) * math.pi / 2 + 0.785
    beam(P, (math.cos(a0) * 0.9, 0.2, math.sin(a0) * 0.9), (math.cos(a1) * 0.9, 1.9, math.sin(a1) * 0.9), 0.05, 'iron')
box(P, (0, 2.12, 0), (2.0, 0.1, 2.0), 'iron')
for x in (-0.2, 0.2): beam(P, (x, 0, 1.25), (x, 4.6, 1.25), 0.04, 'iron')
for k in range(15): beam(P, (-0.2, 0.3 + k * 0.3, 1.25), (0.2, 0.3 + k * 0.3, 1.25), 0.03, 'iron')
finish(P)

P = Part('hvac')  # a rooftop air handler: louvred box with two fans on top
box(P, (0, 0.75, 0), (2.6, 1.5, 1.6), 'metal'); box(P, (0, 0.05, 0), (2.7, 0.1, 1.7), 'dark')
for k in range(9): box(P, (0, 0.25 + k * 0.13, 0.805), (2.3, 0.05, 0.02), 'dark')
for x in (-0.65, 0.65): cyl(P, (x, 1.58, 0), 0.5, 0.16, 'dark', 16); cyl(P, (x, 1.67, 0), 0.46, 0.02, 'iron', 16)
for x in (-0.65, 0.65):
    for k in range(4): a = k * math.pi / 4; box(P, (x, 1.69, 0), (0.85, 0.02, 0.06), 'metal', Matrix.Rotation(a, 3, 'Y'))
cyl(P, (1.4, 0.6, -0.4), 0.18, 1.2, 'metal', 10, 'x')
finish(P)

P = Part('mast')  # an antenna mast: three legs, two dishes, a red beacon
for a in range(3):
    x, z = math.cos(a * TAU / 3) * 0.35, math.sin(a * TAU / 3) * 0.35
    beam(P, (x * 2.2, 0, z * 2.2), (x * 0.4, 9.0, z * 0.4), 0.06, 'iron')
for k in range(8):
    y0, y1 = k * 1.1, (k + 1) * 1.1; s0, s1 = 2.2 - 1.8 * y0 / 9, 2.2 - 1.8 * y1 / 9
    for a in range(3):
        a0, a1 = a * TAU / 3, (a + 1) * TAU / 3
        beam(P, (math.cos(a0) * 0.35 * s0, y0, math.sin(a0) * 0.35 * s0), (math.cos(a1) * 0.35 * s1, y1, math.sin(a1) * 0.35 * s1), 0.03, 'iron')
for y, a in ((5.2, 0.3), (6.6, 2.4)):
    cx, cz = math.cos(a) * 0.55, math.sin(a) * 0.55; cyl(P, (cx, y, cz), 0.5, 0.12, 'metal', 16, 'z', r2=0.1)
cyl(P, (0, 9.6, 0), 0.03, 1.2, 'iron', 6); cyl(P, (0, 10.25, 0), 0.12, 0.2, 'beacon', 8)
finish(P)

# ---- In the street ---------------------------------------------------------------------------------
P = Part('lamp')  # a street lamp: base, tapered pole, an arm out over the road, a lit head
cyl(P, (0, 0.35, 0), 0.26, 0.7, 'dark', 12); cyl(P, (0, 4.2, 0), 0.13, 7.2, 'iron', 12, r2=0.08)
for k in range(10):
    a0, a1 = k / 10 * math.pi / 2, (k + 1) / 10 * math.pi / 2
    beam(P, (0, 7.8 + math.sin(a0) * 0.6, (1 - math.cos(a0)) * 0.6), (0, 7.8 + math.sin(a1) * 0.6, (1 - math.cos(a1)) * 0.6), 0.1, 'iron')
beam(P, (0, 8.4, 0.6), (0, 8.4, 2.7), 0.1, 'iron')
box(P, (0, 8.3, 2.95), (0.5, 0.22, 1.1), 'dark'); box(P, (0, 8.18, 2.95), (0.4, 0.03, 0.95), 'light')
box(P, (0, 2.6, 0.13), (0.3, 0.45, 0.06), 'metal')  # a junction box
finish(P)

P = Part('vending')  # a vending machine with a lit front and rows of cans
box(P, (0, 0.95, 0), (0.95, 1.9, 0.8), 'paint'); box(P, (0, 1.2, 0.41), (0.62, 1.2, 0.02), 'glowpanel')
for r in range(4):
    for c in range(5): box(P, (-0.24 + c * 0.12, 0.75 + r * 0.28, 0.425), (0.08, 0.16, 0.02), 'dark')
box(P, (0.37, 1.1, 0.41), (0.12, 0.6, 0.03), 'metal'); box(P, (0, 0.32, 0.41), (0.6, 0.22, 0.04), 'dark'); box(P, (0, 1.92, 0), (1.0, 0.06, 0.85), 'dark')
finish(P)

P = Part('dumpster')  # a dumpster with a sloped lid on castors
q = [(-0.95, 0.15, -0.55), (0.95, 0.15, -0.55), (0.95, 0.15, 0.5), (-0.95, 0.15, 0.5), (-0.95, 1.25, -0.6), (0.95, 1.25, -0.6), (0.95, 1.05, 0.62), (-0.95, 1.05, 0.62)]
v = [P.bm.verts.new(p) for p in q]
for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 5), (0, 4, 7, 3)): P.face([v[i] for i in f], 'paint')
box(P, (0, 1.2, 0.02), (1.96, 0.06, 1.3), 'dark', Matrix.Rotation(0.16, 3, 'X'))
for x in (-0.75, 0.75):
    for z in (-0.4, 0.4): cyl(P, (x, 0.09, z), 0.09, 0.07, 'dark', 8, 'x')
for k in range(3): box(P, (-0.6 + k * 0.6, 0.65, 0.56), (0.06, 0.8, 0.06), 'dark')
finish(P)

P = Part('jersey')  # a concrete road barrier, three metres, with a reflective band
prof = [(-0.3, 0), (0.3, 0), (0.25, 0.08), (0.08, 0.3), (0.08, 0.82), (-0.08, 0.82), (-0.08, 0.3), (-0.25, 0.08)]
A = [P.bm.verts.new((-1.5, y, z)) for z, y in prof]; B = [P.bm.verts.new((1.5, y, z)) for z, y in prof]
n = len(prof)
for k in range(n): P.face((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]), 'concrete')
P.face(A[::-1], 'concrete'); P.face(B, 'concrete')
for s in (-1, 1): box(P, (0, 0.55, s * 0.082), (2.6, 0.1, 0.01), 'stripe')
finish(P)

P = Part('bollard')  # a steel bollard with a reflective collar
cyl(P, (0, 0.55, 0), 0.12, 1.1, 'iron', 12); cyl(P, (0, 1.12, 0), 0.13, 0.06, 'dark', 12); cyl(P, (0, 0.85, 0), 0.125, 0.12, 'stripe', 12, caps=False)
finish(P)

# ---- Bake, export, preview ----------------------------------------------------------------------------
for ob in PARTS: bake_ao(ob)
kit = {ob.name: export(ob) for ob in PARTS}
head = ('// PROTOTYPE - NOT FOR PRODUCTION\n// Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?\n// Date: 2026-12-05\n'
        '// The city kit, modelled in Blender by blender/build_city.py with baked occlusion in vertex colours: wall pieces,\n// roof pieces and street furniture the track builder places. Adds to window.MODELS under "kit:<name>".\n')
with open(OUT, 'w') as f: f.write(head + 'window.MODELS = Object.assign(window.MODELS || {}, ' + json.dumps({'kit:' + k: v for k, v in kit.items()}) + ');\n')
print('wrote', OUT, os.path.getsize(OUT))
if PREVIEW:
    root = bpy.data.objects.new('root', None); bpy.context.collection.objects.link(root); root.rotation_euler = (math.pi / 2, 0, math.radians(-25))
    for k, ob in enumerate(PARTS): ob.parent = root; ob.location = ((k % 5) * 4.2 - 8.4, 0, -(k // 5) * 6.0)  # local: x across, z (blender y via parent) back
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam)
    cam.location = (2, -30, 16); cam.rotation_euler = (Vector((0, 4, 3)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 38; bpy.context.scene.camera = cam
    for loc, en in (((8, -10, 14), 3000), ((-10, -6, 8), 1200), ((0, 12, 10), 1200)):
        L = bpy.data.objects.new('L', bpy.data.lights.new('L', 'AREA')); L.data.energy = en; L.data.size = 8; L.location = loc
        L.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(L)
    w = bpy.data.worlds.new('w'); w.color = (0.08, 0.09, 0.11); bpy.context.scene.world = w
    sc = bpy.context.scene; sc.cycles.samples = 32; sc.render.resolution_x = 1400; sc.render.resolution_y = 760; sc.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True); print('preview', PREVIEW)
