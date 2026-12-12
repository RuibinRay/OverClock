# PROTOTYPE - NOT FOR PRODUCTION
# Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?
# Date: 2026-12-06
# The rainforest kit and its animals, modelled in Blender: buttress-rooted giants, palms, ferns, mossy
# boulders, fallen logs, glowing fungus, temple ruins; and a raptor, a tyrant and a long-neck grown over
# skeletons by the Skin modifier, in pieces (legs, neck, head, jaw, tail) the game can move. Markings and
# moss are vertex colours, multiplied by baked occlusion. Writes ../assets/junglekit.js.
# Run: blender -b --python build_jungle.py -- <out junglekit.js> [<preview.png>]
import bpy, bmesh, math, json, sys, os
from mathutils import Vector, Matrix, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kitlib import *

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else 'junglekit.js'; PREVIEW = argv[1] if len(argv) > 1 else ''
bpy.ops.wm.read_factory_settings(use_empty=True)
for n, rgb, met, rough, emit in (('bark', (0.3, 0.22, 0.15), 0, 0.9, 0), ('leaf', (0.2, 0.45, 0.18), 0, 0.7, 0), ('moss', (0.25, 0.42, 0.15), 0, 0.95, 0),
                                 ('stone', (0.45, 0.44, 0.4), 0, 0.92, 0), ('hide', (0.4, 0.4, 0.35), 0, 0.7, 0), ('eye', (1.0, 0.7, 0.1), 0, 0.3, 5),
                                 ('glowcap', (0.3, 1.0, 0.8), 0, 0.4, 4), ('stem', (0.85, 0.85, 0.75), 0, 0.7, 0), ('tooth', (0.92, 0.9, 0.82), 0, 0.5, 0)):
    material(n, rgb, met, rough, emit)
import random
rnd = random.Random(7)
OUTS = {}  # name -> object, in the order they are written

def blob(P, c, r, mat, sub=2, rough=0.22, seed=0.0):
    """A lumpy ball: an icosphere pushed in and out by noise. c: centre, r: (x, y, z) radii."""
    res = bmesh.ops.create_icosphere(P.bm, subdivisions=sub, radius=1.0, matrix=Matrix.Identity(4), calc_uvs=False)
    vs = res['verts']; mi = P.mi(mat)
    for v in vs:
        d = v.co.normalized(); k = 1 + rough * noise.noise(d * 2.2 + Vector((seed, seed * 1.7, seed * 0.3)))
        v.co = Vector((c[0] + d.x * r[0] * k, c[1] + d.y * r[1] * k, c[2] + d.z * r[2] * k))
    for f in {f for v in vs for f in v.link_faces}: f.material_index = mi; f.smooth = True

def frond(P, base, yaw, length, rise, droop, width, mat, segs=7):
    """A frond: a midrib arching up then down, leaflets angled off both sides."""
    b = Vector(base); fx, fz = math.sin(yaw), math.cos(yaw); side = Vector((fz, 0, -fx)); pts = []
    for k in range(segs + 1):
        t = k / segs; pts.append(b + Vector((fx * length * t, rise * math.sin(t * math.pi * 0.6) - droop * t * t, fz * length * t)))
    for k in range(segs):
        a, c = pts[k], pts[k + 1]; w = width * math.sin((k + 0.5) / segs * math.pi) + 0.02
        for sd in (-1, 1):  # a leaflet: a thin blade out to the side and back, sagging a little
            tip = (a + c) / 2 + side * sd * w + Vector((0, -w * 0.35, 0)) - (c - a) * 0.3
            v = [P.bm.verts.new(tuple(a)), P.bm.verts.new(tuple(c)), P.bm.verts.new(tuple(tip))]
            P.face(v if sd > 0 else v[::-1], mat, smooth=True)
        beam(P, tuple(a), tuple(c), 0.035 * (1 - k / segs) + 0.01, mat)

def done(P, name, sharp=50, fn=None):
    ob = P.done(sharp)
    if fn: tint(ob, fn)
    OUTS[name] = ob; return ob

leafy = lambda base: (lambda co, n: tuple(max(0, min(1, base[i] * (0.8 + 0.4 * noise.noise(co * 0.7 + Vector((i, 0, 0)))))) for i in range(3)))
mossy = lambda rock, moss_c, lvl=0.45: (lambda co, n: moss_c if n.y > lvl + 0.2 * noise.noise(co * 0.9) else tuple(rock[i] * (0.85 + 0.3 * noise.noise(co * 1.3)) for i in range(3)))

# ---- Plants -------------------------------------------------------------------------------------------
def giant(name, H, crown):
    """A rainforest giant: buttress roots, a straight trunk, a few limbs, a broad lumpy crown, hanging vines."""
    P = Part(name)
    trunk = skin(name + '_trunk', [(0, 0, 0), (0, H * 0.35, 0), (0, H * 0.75, 0), (0, H * 0.92, 0)], [(0, 1), (1, 2), (2, 3)], [(1.3, 1.3), (0.95, 0.95), (0.75, 0.75), (0.55, 0.55)], 'bark')
    parts = [trunk]
    for k in range(5):  # buttress roots: thin fins flaring out from the base
        a = k * TAU / 5 + 0.3; d = Vector((math.sin(a), 0, math.cos(a)))
        fin = skin(name + '_fin%d' % k, [(0, 3.5, 0), tuple(d * 1.6 + Vector((0, 1.2, 0))), tuple(d * 3.2 + Vector((0, 0.05, 0)))], [(0, 1), (1, 2)], [(0.25, 0.9), (0.2, 0.7), (0.12, 0.25)], 'bark', levels=1)
        parts.append(fin)
    for k in range(4):  # limbs reaching up into the crown
        a = k * TAU / 4 + 0.8; d = Vector((math.sin(a), 0, math.cos(a)))
        limb = skin(name + '_limb%d' % k, [(0, H * 0.62, 0), tuple(d * crown * 0.45 + Vector((0, H * 0.8, 0))), tuple(d * crown * 0.7 + Vector((0, H * 0.9, 0)))], [(0, 1), (1, 2)], [(0.4, 0.4), (0.28, 0.28), (0.15, 0.15)], 'bark', levels=1)
        parts.append(limb)
    for k in range(9):
        a = rnd.random() * TAU; d = rnd.uniform(0, 0.85) * crown
        blob(P, (math.sin(a) * d, H * rnd.uniform(0.86, 1.02), math.cos(a) * d), (crown * rnd.uniform(0.32, 0.45), crown * rnd.uniform(0.18, 0.26), crown * rnd.uniform(0.32, 0.45)), 'leaf', 2, 0.3, k * 3.1)
    for k in range(10):  # vines
        a = rnd.random() * TAU; d = rnd.uniform(0.4, 0.95) * crown; L = rnd.uniform(H * 0.25, H * 0.6); x, z = math.sin(a) * d, math.cos(a) * d
        beam(P, (x, H * 0.85, z), (x + rnd.uniform(-0.3, 0.3), H * 0.85 - L, z + rnd.uniform(-0.3, 0.3)), 0.07, 'moss')
    leaves = done(P, name + '_crown', 60, leafy((0.28, 0.55, 0.22)))
    for o in parts: tint(o, lambda co, n: (0.42 + 0.1 * noise.noise(co * 2), 0.34 + 0.1 * noise.noise(co * 2.1), 0.26) if n.y < 0.55 else (0.3, 0.45, 0.2))
    ob = join([leaves] + parts, name); OUTS.pop(name + '_crown'); OUTS[name] = ob; return ob
giant('jtree', 22, 9)
giant('jtree2', 30, 7)

P = Part('jpalm')  # a palm: a curving ringed trunk and a head of drooping fronds
pts = [(0, 0, 0), (0.2, 3, 0.1), (0.6, 6, 0.3), (1.1, 8.6, 0.5)]
palm_trunk = skin('jpalm_trunk', pts, [(0, 1), (1, 2), (2, 3)], [(0.42, 0.42), (0.34, 0.34), (0.28, 0.28), (0.3, 0.3)], 'bark')
tint(palm_trunk, lambda co, n: (0.5, 0.42, 0.3) if (co.y * 2.4) % 1 < 0.6 else (0.36, 0.3, 0.22))  # the rings left by old fronds
for k in range(11): frond(P, (1.1, 8.7, 0.5), k * TAU / 11 + rnd.uniform(-0.15, 0.15), rnd.uniform(4.2, 5.4), 1.0, rnd.uniform(2.2, 3.4), 0.75, 'leaf')
blob(P, (1.1, 8.55, 0.5), (0.55, 0.45, 0.55), 'bark', 1, 0.2)
palm_head = done(P, 'jpalm_head', 70, leafy((0.32, 0.6, 0.24)))
OUTS.pop('jpalm_head'); OUTS['jpalm'] = join([palm_head, palm_trunk], 'jpalm')

P = Part('jfern')  # a fern: a ring of fronds from one crown
for k in range(8): frond(P, (0, 0.1, 0), k * TAU / 8 + rnd.uniform(-0.2, 0.2), rnd.uniform(1.3, 1.8), 0.7, rnd.uniform(0.4, 0.8), 0.32, 'leaf', 6)
done(P, 'jfern', 70, leafy((0.3, 0.62, 0.26)))

P = Part('jrock')  # a boulder with moss on its shoulders
blob(P, (0, 0.6, 0), (1.3, 0.9, 1.1), 'stone', 2, 0.35, 1.7)
done(P, 'jrock', 40, mossy((0.5, 0.49, 0.45), (0.28, 0.45, 0.2)))

lg = skin('jlog', [(-3, 0.45, 0), (0, 0.5, 0.2), (3, 0.42, -0.1)], [(0, 1), (1, 2)], [(0.5, 0.5), (0.55, 0.55), (0.45, 0.45)], 'bark', levels=1)
tint(lg, mossy((0.42, 0.34, 0.25), (0.3, 0.48, 0.2))); OUTS['jlog'] = lg

P = Part('jshroom')  # three glowing mushrooms
for (x, z, h, r) in ((0, 0, 1.0, 0.45), (0.45, 0.2, 0.7, 0.32), (-0.3, 0.35, 0.55, 0.26)):
    cyl(P, (x, h / 2, z), r * 0.22, h, 'stem', 8); blob(P, (x, h, z), (r, r * 0.45, r), 'glowcap', 1, 0.1)
done(P, 'jshroom', 60)

# ---- Ruins -----------------------------------------------------------------------------------------------
P = Part('ruin_temple')  # a stepped temple: four tiers, a stair up the front, a shrine on top
for k, (w, h) in enumerate(((16, 2.2), (12.5, 2.2), (9, 2.2), (6, 2.0))):
    y = sum(q[1] for q in ((16, 2.2), (12.5, 2.2), (9, 2.2), (6, 2.0))[:k])
    box(P, (0, y + h / 2, 0), (w, h, w), 'stone')
    for sx in (-1, 1): box(P, (sx * (w / 2 - 0.6), y + h + 0.25, w / 2 - 0.6), (0.9, 0.5, 0.9), 'stone')  # broken corner blocks
for k in range(22): box(P, (0, 0.2 + k * 0.4, 8.2 - k * 0.37), (3.2, 0.4, 0.6), 'stone')  # the stair
box(P, (0, 10.3, 0), (4.2, 3.2, 4.2), 'stone'); box(P, (0, 9.7, 2.12), (1.6, 2.2, 0.1), 'bark')  # shrine and its dark doorway
box(P, (0, 12.1, 0), (4.8, 0.5, 4.8), 'stone')
for k in range(6): blob(P, (rnd.uniform(-7, 7), rnd.uniform(0.5, 6), rnd.uniform(-7, 7)), (1.2, 0.5, 1.2), 'leaf', 1, 0.3, k)  # growth on the steps
done(P, 'ruin_temple', 30, mossy((0.55, 0.53, 0.47), (0.3, 0.46, 0.2), 0.8))

P = Part('ruin_pillar')  # a broken column with carved bands
cyl(P, (0, 0.3, 0), 0.95, 0.6, 'stone', 12); cyl(P, (0, 2.9, 0), 0.7, 4.8, 'stone', 12)
for y in (1.2, 3.0, 4.8): cyl(P, (0, y, 0), 0.76, 0.22, 'stone', 12)
blob(P, (0.1, 5.45, 0.1), (0.7, 0.35, 0.7), 'stone', 1, 0.5, 2.2)  # the broken top
blob(P, (1.4, 0.3, 0.6), (0.6, 0.35, 0.5), 'stone', 1, 0.4, 4.4)   # a fallen piece
done(P, 'ruin_pillar', 35, mossy((0.55, 0.53, 0.47), (0.3, 0.46, 0.2)))

P = Part('ruin_arch')  # a gateway: two piers and a lintel, one end cracked away
for sx in (-1, 1): box(P, (sx * 3.2, 3.2, 0), (1.6, 6.4, 1.6), 'stone'); box(P, (sx * 3.2, 0.3, 0), (2.2, 0.6, 2.2), 'stone')
box(P, (0.4, 7.0, 0), (7.4, 1.3, 1.8), 'stone'); box(P, (-3.6, 7.6, 0), (1.2, 0.4, 1.6), 'stone')
for k in range(5): blob(P, (rnd.uniform(-3, 3), rnd.uniform(5, 7.8), rnd.uniform(-0.6, 0.6)), (0.8, 0.4, 0.6), 'leaf', 1, 0.3, k + 9)
done(P, 'ruin_arch', 30, mossy((0.55, 0.53, 0.47), (0.3, 0.46, 0.2)))

# ---- Animals: facing +z; parts that move are their own objects, built about their pivot ------------------
def hide(dark, light, stripes=0.0, spots=0.0):
    def f(co, n):
        up = max(0.0, min(1.0, 0.5 + n.y * 0.8))  # dark back, pale belly
        c = [light[i] + (dark[i] - light[i]) * up for i in range(3)]
        if stripes and up > 0.5 and math.sin(co.z * stripes) > 0.55: c = [x * 0.6 for x in c]
        if spots and noise.noise(co * spots) > 0.35: c = [x * 0.7 for x in c]
        return tuple(c)
    return f
PIV = {}
def part(name, verts, edges, radii, fn, pivot=(0, 0, 0), levels=2):
    o = skin(name, [tuple(Vector(v) - Vector(pivot)) for v in verts], edges, radii, 'hide', levels); tint(o, fn); PIV[name] = list(pivot); OUTS[name] = o; return o
def eyes(name, at, r):
    P = Part(name)
    for sx in (-1, 1): blob(P, (sx * at[0], at[1], at[2]), (r, r, r), 'eye', 1, 0.0)
    return P.done(40)

# The raptor: body with head and tail; two legs swinging from the hips.
rap = hide((0.22, 0.32, 0.18), (0.72, 0.66, 0.48), stripes=5.5)
body = part('raptor_body', [(0, 1.9, -2.9), (0, 1.86, -1.8), (0, 1.76, -0.5), (0, 1.82, 0.45), (0, 2.08, 0.95), (0, 2.5, 1.32), (0, 2.5, 1.95), (0.28, 1.58, 0.78), (0.3, 1.66, 1.05), (-0.28, 1.58, 0.78), (-0.3, 1.66, 1.05)],
            [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (5, 6), (3, 7), (7, 8), (3, 9), (9, 10)],
            [(0.05, 0.05), (0.18, 0.2), (0.34, 0.42), (0.3, 0.38), (0.15, 0.17), (0.2, 0.22), (0.1, 0.12), (0.06, 0.06), (0.04, 0.04), (0.06, 0.06), (0.04, 0.04)], rap)
ey = eyes('raptor_eyes', (0.17, 2.6, 1.5), 0.06); OUTS['raptor_body'] = join([body, ey], 'raptor_body')
for sx, nm in ((1, 'raptor_legR'), (-1, 'raptor_legL')):
    hip = (sx * 0.3, 1.6, -0.35)
    part(nm, [(sx * 0.3, 1.6, -0.35), (sx * 0.34, 1.02, 0.02), (sx * 0.34, 0.46, -0.36), (sx * 0.34, 0.06, -0.14), (sx * 0.34, 0.04, 0.26)], [(0, 1), (1, 2), (2, 3), (3, 4)],
         [(0.22, 0.26), (0.12, 0.13), (0.07, 0.07), (0.06, 0.05), (0.05, 0.03)], rap, pivot=hip)

# The tyrant: body with legs and arms; the tail, the head and its jaw move.
tyr = hide((0.3, 0.22, 0.17), (0.62, 0.5, 0.38), stripes=1.4, spots=0.8)
tb = part('tyrant_body', [(0, 6.8, -2.0), (0, 6.6, 1.4), (0, 7.5, 3.1), (0, 8.35, 4.0), (1.3, 6.0, -1.3), (1.42, 3.6, 0.5), (1.42, 1.3, -1.0), (1.42, 0.3, 0.3), (1.42, 0.2, 1.4), (-1.3, 6.0, -1.3), (-1.42, 3.6, 0.5), (-1.42, 1.3, -1.0), (-1.42, 0.3, 0.3), (-1.42, 0.2, 1.4), (0.9, 6.0, 2.3), (1.0, 5.4, 3.0), (-0.9, 6.0, 2.3), (-1.0, 5.4, 3.0)],
          [(0, 1), (1, 2), (2, 3), (0, 4), (4, 5), (5, 6), (6, 7), (7, 8), (0, 9), (9, 10), (10, 11), (11, 12), (12, 13), (1, 14), (14, 15), (1, 16), (16, 17)],
          [(1.9, 2.2), (1.8, 2.2), (1.2, 1.3), (0.95, 1.0), (1.0, 1.2), (0.65, 0.7), (0.42, 0.42), (0.5, 0.3), (0.32, 0.18), (1.0, 1.2), (0.65, 0.7), (0.42, 0.42), (0.5, 0.3), (0.32, 0.18), (0.22, 0.22), (0.15, 0.15), (0.22, 0.22), (0.15, 0.15)], tyr)
part('tyrant_tail', [(0, 6.7, -2.6), (0, 6.4, -6.5), (0, 6.0, -10.5), (0, 5.8, -13.0)], [(0, 1), (1, 2), (2, 3)], [(1.6, 1.8), (1.0, 1.1), (0.45, 0.45), (0.1, 0.1)], tyr, pivot=(0, 6.7, -2.6))
hd = part('tyrant_head', [(0, 8.5, 4.0), (0, 8.7, 5.4), (0, 8.55, 6.9), (0, 8.4, 7.6)], [(0, 1), (1, 2), (2, 3)], [(0.85, 0.9), (0.8, 0.85), (0.55, 0.55), (0.35, 0.35)], tyr, pivot=(0, 8.5, 4.0))
he = eyes('tyrant_eyes', (0.72, 0.75, 1.35), 0.13)
Pt = Part('tyrant_teeth')
for k in range(7):
    for sx in (-1, 1): cyl(Pt, (sx * 0.5, -0.28, 1.6 + k * 0.42), 0.0, 0.38, 'tooth', 6, r2=0.07)  # upper teeth point down
OUTS['tyrant_head'] = join([hd, he, Pt.done(40)], 'tyrant_head')
jw = part('tyrant_jaw', [(0, 7.95, 4.6), (0, 7.85, 6.4), (0, 7.9, 7.3)], [(0, 1), (1, 2)], [(0.6, 0.35), (0.48, 0.3), (0.3, 0.2)], hide((0.55, 0.45, 0.34), (0.7, 0.6, 0.48)), pivot=(0, 7.95, 4.6))
Pj = Part('tyrant_jawteeth')
for k in range(6):
    for sx in (-1, 1): cyl(Pj, (sx * 0.42, 0.33, 0.3 + k * 0.4), 0.06, 0.3, 'tooth', 6, r2=0.0)  # lower teeth point up
OUTS['tyrant_jaw'] = join([jw, Pj.done(40)], 'tyrant_jaw')

# The long-neck: body on four legs; the neck (with the head) and the tail move.
sau = hide((0.22, 0.27, 0.22), (0.5, 0.5, 0.42), spots=0.5)
part('sauro_body', [(0, 7.4, -2.6), (0, 7.7, 2.6), (1.6, 6.6, 2.6), (1.7, 3.4, 2.8), (1.7, 0.2, 2.6), (-1.6, 6.6, 2.6), (-1.7, 3.4, 2.8), (-1.7, 0.2, 2.6), (1.7, 6.5, -2.4), (1.8, 3.2, -2.6), (1.8, 0.2, -2.3), (-1.7, 6.5, -2.4), (-1.8, 3.2, -2.6), (-1.8, 0.2, -2.3)],
     [(0, 1), (1, 2), (2, 3), (3, 4), (1, 5), (5, 6), (6, 7), (0, 8), (8, 9), (9, 10), (0, 11), (11, 12), (12, 13)],
     [(2.6, 2.8), (2.8, 3.0), (0.95, 1.0), (0.85, 0.85), (0.9, 0.5), (0.95, 1.0), (0.85, 0.85), (0.9, 0.5), (1.0, 1.0), (0.85, 0.85), (0.95, 0.5), (1.0, 1.0), (0.85, 0.85), (0.95, 0.5)], sau)
nk = part('sauro_neck', [(0, 8.6, 3.6), (0, 11.0, 5.9), (0, 14.0, 7.4), (0, 16.9, 8.2), (0, 19.1, 8.6), (0, 19.7, 9.5), (0, 19.45, 10.6)], [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (5, 6)],
          [(1.35, 1.45), (0.95, 1.0), (0.72, 0.75), (0.55, 0.58), (0.45, 0.47), (0.55, 0.55), (0.32, 0.3)], sau, pivot=(0, 8.6, 3.6))
ne = eyes('sauro_eyes', (0.48, 19.85 - 8.6, 9.8 - 3.6), 0.1)
OUTS['sauro_neck'] = join([nk, ne], 'sauro_neck')
part('sauro_tail', [(0, 7.4, -4.6), (0, 6.8, -8.6), (0, 5.9, -12.6), (0, 5.2, -16.6)], [(0, 1), (1, 2), (2, 3)], [(1.8, 1.9), (1.1, 1.15), (0.55, 0.55), (0.12, 0.12)], sau, pivot=(0, 7.4, -4.6))

# ---- Bake, export, preview --------------------------------------------------------------------------------
for name, ob in OUTS.items(): bake_ao(ob, 16)
kit = {}
for name, ob in OUTS.items():
    e = export(ob)
    if name in PIV: e['pivot'] = PIV[name]
    kit[('dino:' if name.split('_')[0] in ('raptor', 'tyrant', 'sauro') else 'kit:') + name] = e
head = ('// PROTOTYPE - NOT FOR PRODUCTION\n// Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?\n// Date: 2026-12-06\n'
        '// The rainforest kit and its animals, modelled in Blender by blender/build_jungle.py: plants, rocks, ruins as\n// "kit:<name>"; the raptor, tyrant and long-neck in moving pieces as "dino:<name>" with each piece\'s pivot.\n')
with open(OUT, 'w') as f: f.write(head + 'window.MODELS = Object.assign(window.MODELS || {}, ' + json.dumps(kit) + ');\n')
print('wrote', OUT, os.path.getsize(OUT))
if PREVIEW:
    root = bpy.data.objects.new('root', None); bpy.context.collection.objects.link(root); root.rotation_euler = (math.pi / 2, 0, math.radians(-30))
    layout = {'jtree': (-30, 0), 'jtree2': (-14, 0), 'jpalm': (-3, 0), 'jfern': (3, 6), 'jrock': (6, 6), 'jlog': (10, 6), 'jshroom': (0, 6), 'ruin_temple': (24, -6), 'ruin_pillar': (12, 0), 'ruin_arch': (14, 8),
              'raptor_body': (-6, 14), 'raptor_legR': (-6, 14), 'raptor_legL': (-6, 14), 'tyrant_body': (4, 18), 'tyrant_tail': (4, 18), 'tyrant_head': (4, 18), 'tyrant_jaw': (4, 18),
              'sauro_body': (-22, 18), 'sauro_neck': (-22, 18), 'sauro_tail': (-22, 18)}
    for name, ob in OUTS.items():
        x, z = layout.get(name, (0, 0)); pv = PIV.get(name, [0, 0, 0]); ob.parent = root; ob.location = (x + pv[0], pv[1], -z + pv[2])
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam)
    cam.location = (4, -62, 26); cam.rotation_euler = (Vector((0, 0, 8)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 34; bpy.context.scene.camera = cam
    for loc, en in (((20, -20, 40), 30000), ((-30, -10, 20), 9000), ((0, 30, 25), 9000)):
        L = bpy.data.objects.new('L', bpy.data.lights.new('L', 'AREA')); L.data.energy = en; L.data.size = 20; L.location = loc
        L.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(L)
    for ob in OUTS.values():  # show the baked colours in the preview
        for m in ob.data.materials:
            if m and m.node_tree and m.name in ('bark', 'leaf', 'moss', 'stone', 'hide'):
                nt = m.node_tree; p = nt.nodes.get('Principled BSDF'); a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'tint'; nt.links.new(a.outputs['Color'], p.inputs['Base Color'])
    w = bpy.data.worlds.new('w'); w.color = (0.12, 0.14, 0.16); bpy.context.scene.world = w
    sc = bpy.context.scene; sc.cycles.samples = 32; sc.render.resolution_x = 1500; sc.render.resolution_y = 800; sc.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True); print('preview', PREVIEW)
