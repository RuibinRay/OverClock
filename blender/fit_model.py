# PROTOTYPE - NOT FOR PRODUCTION
# Question: Is holding a drift to charge and spend boost, while trading items with seven rivals, fun for a whole cup?
# Date: 2026-12-05
# Fits a car made by image-to-3D (a GLB from Higgsfield) to the game: turns it to face forward, scales
# it to kart size on the ground, cuts its triangles for the browser, and writes its mesh and textures
# as one entry of window.MODELS (JSON) plus a preview render.
# Run: blender -b --python fit_model.py -- <in.glb> <id> <out.json> <preview.png> [yaw degrees] [size m] [max tris] [car|fit]
# car: the long side along the road and size is its length. fit: as modelled, size is its largest dimension.
import bpy, bmesh, math, json, base64, struct, sys, os, tempfile
from mathutils import Vector, Matrix

a = sys.argv[sys.argv.index('--') + 1:]
GLB, ID, OUT, PREVIEW = a[0], a[1], a[2], a[3]
YAW = float(a[4]) if len(a) > 4 else 0.0
LENGTH = float(a[5]) if len(a) > 5 else 3.8
MAXTRIS = int(a[6]) if len(a) > 6 else 16000
MODE = a[7] if len(a) > 7 else 'car'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in bpy.context.scene.objects: o.select_set(o.type == 'MESH')
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1: bpy.ops.object.join()
car = bpy.context.view_layer.objects.active
for o in list(bpy.context.scene.objects):  # drop empties and whatever came with the file
    if o is not car: bpy.data.objects.remove(o, do_unlink=True)
car.parent = None
bpy.ops.object.select_all(action='DESELECT'); car.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# Face -Y (the game's +z once converted), lie along Y, stand on z = 0, centred, LENGTH long.
me = car.data
xs = [v.co.x for v in me.vertices]; ys = [v.co.y for v in me.vertices]
if MODE == 'car' and (max(xs) - min(xs)) > (max(ys) - min(ys)): me.transform(Matrix.Rotation(math.pi / 2, 4, 'Z'))  # the long side along y
if YAW: me.transform(Matrix.Rotation(math.radians(YAW), 4, 'Z'))
co = [v.co for v in me.vertices]; lo = Vector((min(c.x for c in co), min(c.y for c in co), min(c.z for c in co))); hi = Vector((max(c.x for c in co), max(c.y for c in co), max(c.z for c in co)))
s = LENGTH / ((hi.y - lo.y) if MODE == 'car' else max(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z))
me.transform(Matrix.Translation(Vector((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z))))
me.transform(Matrix.Scale(s, 4))
me.update()

# Fewer triangles: the game shows eight of these at once.
me.calc_loop_triangles(); tris = len(me.loop_triangles)
if tris > MAXTRIS:
    d = car.modifiers.new('dec', 'DECIMATE'); d.ratio = MAXTRIS / tris; d.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier='dec')
me = car.data; me.calc_loop_triangles(); print('tris', tris, '->', len(me.loop_triangles))

# Textures: follow the links into the Principled BSDF: base colour, normal map, and the packed
# occlusion/roughness/metalness picture glTF uses (G roughness, B metalness, as three.js reads it).
def upstream_image(sock, depth=0):
    if not sock.is_linked or depth > 4: return None
    n = sock.links[0].from_node
    if n.type == 'TEX_IMAGE': return n.image
    for inp in n.inputs:
        im = upstream_image(inp, depth + 1)
        if im: return im
    return None
tex = {}
mat = me.materials[0] if me.materials else None
if mat and mat.node_tree:
    p = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if p:
        for key, sock, size in (('map', 'Base Color', 1024), ('normal', 'Normal', 1024), ('orm', 'Roughness', 512)):
            im = upstream_image(p.inputs[sock])
            if not im: continue
            im2 = im.copy(); im2.scale(min(size, im2.size[0]), min(size, im2.size[1]))
            path = os.path.join(tempfile.gettempdir(), '%s_%s.%s' % (ID, key, 'jpg'))
            im2.filepath_raw = path; im2.file_format = 'JPEG'
            im2.save(filepath=path, quality=86)
            with open(path, 'rb') as f: tex[key] = 'data:image/jpeg;base64,' + base64.b64encode(f.read()).decode('ascii')
            print('texture', key, im.size[0], 'x', im.size[1], '->', im2.size[0], os.path.getsize(path), 'bytes')

# Export in the game's frame: (x, y, z)game = (x, z, -y)blender, a turn, not a mirror.
def pack(fmt, arr): return base64.b64encode(struct.pack('<%d%s' % (len(arr), fmt), *arr)).decode('ascii')
me.calc_loop_triangles(); cn = me.corner_normals; uvl = me.uv_layers.active.data if me.uv_layers.active else None
key2i, pos, nor, uv, idx = {}, [], [], [], []
for t in me.loop_triangles:
    for l in t.loops:
        vi = me.loops[l].vertex_index; n = cn[l].vector; u = uvl[l].uv if uvl else (0, 0)
        key = (vi, round(n.x, 3), round(n.y, 3), round(n.z, 3), round(u[0], 4), round(u[1], 4))
        if key not in key2i:
            key2i[key] = len(pos) // 3; c = me.vertices[vi].co
            pos += [c.x, c.z, -c.y]; nor += [n.x, n.z, -n.y]; uv += [u[0], u[1]]
        idx.append(key2i[key])
co = [v.co for v in me.vertices]
dims = {'w': max(c.x for c in co) - min(c.x for c in co), 'h': max(c.z for c in co), 'l': max(c.y for c in co) - min(c.y for c in co)}
entry = {'pos': pack('f', pos), 'nor': pack('f', nor), 'uv': pack('f', uv), 'idx': pack('I', idx), 'groups': [{'start': 0, 'count': len(idx), 'mat': 'body'}], 'hyper': True, 'tex': tex, 'dims': dims}
with open(OUT, 'w') as f: json.dump(entry, f)
print('wrote', OUT, 'verts', len(pos) // 3, 'tris', len(idx) // 3, 'dims', dims)

# Preview: from the front-left and above, in the game's sense of front (Blender -y).
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam)
K = max(dims['w'], dims['l'], dims['h']) / 3.8  # frame the preview to the object's size
cam.location = (-4.6 * K, -6.2 * K, 3.0 * K + dims['h'] * 0.2); cam.rotation_euler = (Vector((0, 0, dims['h'] * 0.42)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 45; bpy.context.scene.camera = cam
for (loc, en) in (((4, -4, 6), 1200), ((-5, 2, 4), 600), ((0, 6, 3), 500)):
    loc = tuple(c * K for c in loc); en = en * K * K
    L = bpy.data.objects.new('L', bpy.data.lights.new('L', 'AREA')); L.data.energy = en; L.data.size = 4 * K; L.location = loc
    L.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(L)
w = bpy.data.worlds.new('w'); w.color = (0.05, 0.06, 0.08); bpy.context.scene.world = w
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 32; sc.cycles.device = 'CPU'; sc.render.resolution_x = 900; sc.render.resolution_y = 560
sc.render.filepath = PREVIEW; bpy.ops.render.render(write_still=True); print('preview', PREVIEW)
