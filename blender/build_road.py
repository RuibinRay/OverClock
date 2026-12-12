# PROTOTYPE - NOT FOR PRODUCTION
# Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?
# Date: 2026-12-12
# The trackside kit, modelled in Blender: a tunnel rib (pilasters, haunches, a ceiling beam, lamp strips),
# a jet fan hung from the tunnel roof, a tyre wall faced with a belt for the outside of bends, and a crash
# cushion of water barrels for the nose of an island. Writes ../assets/roadkit.js.
# Run: blender -b --python build_road.py -- <out roadkit.js> [<preview.png>]
# Frame: y up, z along the road, x across it. The rib and the fan sit on the road's centre line.
import bpy, bmesh, math, json, sys, os
from mathutils import Vector, Matrix, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kitlib import *

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else 'roadkit.js'; PREVIEW = argv[1] if len(argv) > 1 else ''
bpy.ops.wm.read_factory_settings(use_empty=True)
for n, rgb, met, rough, emit in (('concrete', (0.62, 0.62, 0.6), 0, 0.85, 0), ('rubber', (0.05, 0.05, 0.055), 0, 0.9, 0), ('iron', (0.16, 0.17, 0.19), 0.7, 0.5, 0),
                                 ('metal', (0.55, 0.57, 0.6), 0.6, 0.4, 0), ('paint', (0.9, 0.7, 0.1), 0.1, 0.5, 0), ('fabric', (0.8, 0.1, 0.1), 0, 0.7, 0),
                                 ('glowpanel', (1.0, 0.9, 0.7), 0, 0.4, 4)):
    material(n, rgb, met, rough, emit)
OUTS, META = {}, {}
W, TH = 11.56, 7.4  # the tunnel's half-width at its walls and its height, as the game builds it

# ---- Tunnel rib: a concrete frame the road runs through, a lamp strip on each haunch -------------------
P = Part('rd_rib')
D = 0.7  # depth along the road
for sx in (-1, 1):
    box(P, (sx * (W - 0.2), 3.0, 0), (0.75, 6.0, D), 'concrete')  # pilaster, standing 0.35 proud of the wall
    box(P, (sx * (W - 0.12), 0.18, 0), (0.95, 0.36, D + 0.12), 'concrete')  # its plinth
    # the haunch: a slab from the pilaster's top to the beam, at 45 degrees
    a, b = Vector((sx * (W - 0.45), 6.0, 0)), Vector((sx * (W - 1.85), TH - 0.55, 0))
    mid = (a + b) / 2; L = (b - a).length; ang = math.atan2(b.y - a.y, b.x - a.x)
    box(P, tuple(mid), (L + 0.5, 0.7, D), 'concrete', Matrix.Rotation(ang, 3, 'Z'))
    lamp_c = mid + Vector((-sx * 0.22, -0.26, 0)).normalized() * 0.0 + Vector((sx * 0.25, -0.3, 0))
    box(P, tuple(lamp_c), (L * 0.6, 0.08, 0.26), 'glowpanel', Matrix.Rotation(ang, 3, 'Z'))  # a lamp strip under the haunch
    for y in (1.2, 4.6): box(P, (sx * (W - 0.6), y, 0), (0.08, 0.5, 0.5), 'iron')  # anchor plates
box(P, (0, TH - 0.3, 0), (2 * (W - 1.6), 0.6, D), 'concrete')  # the ceiling beam
box(P, (0, TH - 0.62, 0), (2 * (W - 2.2), 0.06, 0.14), 'iron')  # a cable tray under it
ob = P.done(30)
tint(ob, lambda co, n: tuple(c * (0.9 + 0.12 * noise.noise(co * 0.7)) * (0.82 if co.y < 0.4 else 1.0) for c in (0.66, 0.66, 0.63)))  # grime at the foot
OUTS['rd_rib'] = ob

# ---- Jet fan: hung from the roof by two hangers; origin at the roof -------------------------------------
P = Part('rd_fan')
cyl(P, (0, -1.2, 0), 0.62, 3.0, 'metal', 20, 'z')
for z in (-1.55, 1.55): cyl(P, (0, -1.2, z), 0.7, 0.18, 'metal', 20, 'z')  # flared mouths
for z in (-1.66, 1.66):
    for k in range(3): cyl(P, (0, -1.2, z), 0.6 - k * 0.18, 0.04, 'iron', 16, 'z', caps=False)  # grille rings
    box(P, (0, -1.2, z), (1.2, 0.05, 0.05), 'iron'); box(P, (0, -1.2, z), (0.05, 1.2, 0.05), 'iron')
cyl(P, (0, -1.2, 0), 0.2, 3.1, 'iron', 10, 'z')  # the motor's spine
for z in (-0.9, 0.9): box(P, (0, -0.32, z), (0.12, 0.64, 0.12), 'iron'); box(P, (0, -0.03, z), (0.9, 0.06, 0.4), 'iron')  # hangers and roof plates
box(P, (0.66, -1.2, 0), (0.04, 0.2, 1.2), 'glowpanel')  # a status light
ob = P.done(40); tint(ob, lambda co, n: (0.6, 0.62, 0.64)); OUTS['rd_fan'] = ob

# ---- Tyre wall: six stacks of five, bolted, faced with a belt; local +z faces the road ----------------
def tyre(P, c, mat='rubber'):
    """One tyre lying flat: a lathed rounded section, outer radius 0.31, inner 0.18, 0.2 high."""
    prof = [(0.18, 0.02), (0.25, 0.0), (0.31, 0.05), (0.31, 0.15), (0.25, 0.2), (0.18, 0.18)]
    seg = 11; rings = []
    for (r, y) in prof:
        rings.append([P.bm.verts.new((c[0] + r * math.cos(TAU * j / seg), c[1] + y, c[2] + r * math.sin(TAU * j / seg))) for j in range(seg)])
    for k in range(len(rings)):
        A, B = rings[k], rings[(k + 1) % len(rings)]
        for j in range(seg): P.face((A[j], A[(j + 1) % seg], B[(j + 1) % seg], B[j])[::-1], mat, smooth=True)
P = Part('rd_tyres')
for i in range(6):
    for j in range(5): tyre(P, (-1.55 + i * 0.62, j * 0.2, 0))
box(P, (0, 0.62, 0.34), (3.9, 0.34, 0.05), 'fabric')  # a belt strapped across the front, in the owner's colour
for x in (-1.55, -0.31, 0.93): box(P, (x + 0.31, 0.62, 0.37), (0.06, 0.36, 0.02), 'iron')  # bolt strips between the stacks
ob = P.done(35); tint(ob, lambda co, n: (0.08, 0.08, 0.09)); OUTS['rd_tyres'] = ob

# ---- Crash cushion: three rows of water barrels, a chevron board on the front; local +z faces traffic ---
P = Part('rd_barrels')
for row, n in ((0, 3), (1, 3), (2, 2)):
    for k in range(n):
        x = (k - (n - 1) / 2) * 0.95; z = 1.0 - row * 0.95
        cyl(P, (x, 0.5, z), 0.42, 1.0, 'paint', 16)
        cyl(P, (x, 1.03, z), 0.36, 0.06, 'iron', 16)  # the lid
        cyl(P, (x, 0.72, z), 0.43, 0.08, 'iron', 16, caps=False)  # a band
box(P, (0, 0.75, 1.48), (2.6, 0.8, 0.06), 'glowpanel')  # the chevron board, lit in the owner's colour
box(P, (0, 0.75, 1.44), (2.7, 0.9, 0.04), 'iron')
ob = P.done(35); tint(ob, lambda co, n: (0.5, 0.5, 0.5)); OUTS['rd_barrels'] = ob

# ---- Bake, export, preview --------------------------------------------------------------------------------
for name, ob in OUTS.items(): bake_ao(ob, 16)
kit = {}
for name, ob in OUTS.items():
    e = export(ob)
    if name in META: e.update(META[name])
    kit['kit:' + name] = e
head = ('// PROTOTYPE - NOT FOR PRODUCTION\n// Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?\n// Date: 2026-12-12\n'
        '// The trackside kit, modelled in Blender by blender/build_road.py: tunnel rib, jet fan, tyre wall and crash cushion\n// as "kit:<name>". Adds to window.MODELS.\n')
with open(OUT, 'w') as f: f.write(head + 'window.MODELS = Object.assign(window.MODELS || {}, ' + json.dumps(kit) + ');\n')
print('wrote', OUT, os.path.getsize(OUT))
if PREVIEW:
    root = bpy.data.objects.new('root', None); bpy.context.collection.objects.link(root); root.rotation_euler = (math.pi / 2, 0, 0)
    layout = {'rd_rib': (0, 0, 0), 'rd_fan': (0, TH, 3), 'rd_tyres': (-6, 0, -6), 'rd_barrels': (5, 0, -6)}
    for name, ob in OUTS.items(): ob.parent = root; x, y, z = layout[name]; ob.location = (x, y, z)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam)
    cam.location = (7, -26, 6); cam.rotation_euler = (Vector((0, 0, 3)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 26; bpy.context.scene.camera = cam
    for loc, en in (((10, -20, 20), 20000), ((-20, -10, 10), 6000), ((0, 20, 15), 6000)):
        L = bpy.data.objects.new('L', bpy.data.lights.new('L', 'AREA')); L.data.energy = en; L.data.size = 14; L.location = loc
        L.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(L)
    for ob in OUTS.values():
        for m in ob.data.materials:
            if m and m.node_tree and m.name in ('concrete', 'rubber'):
                nt = m.node_tree; p = nt.nodes.get('Principled BSDF'); a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'tint'; nt.links.new(a.outputs['Color'], p.inputs['Base Color'])
    w = bpy.data.worlds.new('w'); w.color = (0.1, 0.12, 0.16); bpy.context.scene.world = w
    sc = bpy.context.scene; sc.cycles.samples = 32; sc.render.resolution_x = 1500; sc.render.resolution_y = 800; sc.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True); print('preview', PREVIEW)
