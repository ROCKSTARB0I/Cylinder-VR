# Models the revolver, part by part, in millimetres. Run: blender -b --python tools/build_gun.py -- assets
# x = left, y = up, z = toward the muzzle. The barrel's centre line is y=0.
import bpy, bmesh, sys, json, math, struct, random
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
out = sys.argv[sys.argv.index('--') + 1]; parts = {}
bpy.ops.wm.read_factory_settings(use_empty=True); C = bpy.context
def obj(bm, name='o'):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); C.collection.objects.link(o); return o
def apply(o):
    dg = C.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me; return o
def curve(pts, n=7):                       # points with a third value of 1 are sharp corners; the rest are rounded through
    P = [(Vector(p[:2]), len(p) > 2) for p in pts]; L = len(P); r = []
    for i in range(L):
        (a, sa), (b, sb), (c, sc), (d, sd) = P[i - 1], P[i], P[(i + 1) % L], P[(i + 2) % L]
        if sb and sc: r.append(b); continue
        t1 = (c - b) * .5 if sb else (c - a) * .5; t2 = (c - b) * .5 if sc else (d - b) * .5
        for k in range(n): t = k / n; r.append((2*t**3 - 3*t*t + 1)*b + (t**3 - 2*t*t + t)*t1 + (3*t*t - 2*t**3)*c + (t**3 - t*t)*t2)
    return r
def slab(pts, w, bev=.6, seg=3, x=0, n=7):   # a flat outline (z, y) given thickness in x
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x - w / 2, p.y, p.x)) for p in curve(pts, n)]); e = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(w, 0, 0)); o = obj(bm)
    return bevel(o, bev, seg)
def bevel(o, w, seg=3, ang=35):
    if w: m = o.modifiers.new('b', 'BEVEL'); m.width = w; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(ang); m.use_clamp_overlap = True; apply(o)
    return o
def lathe(prof, n=64, at=(0, 0)):           # (radius, z) turned round the z axis
    bm = bmesh.new(); rings = [[bm.verts.new((at[0] + r * math.cos(a), at[1] + r * math.sin(a), z)) for a in [i / n * math.tau for i in range(n)]] for r, z in prof]
    for A, B in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1]); return obj(bm)
def cut(o, *tools, op='DIFFERENCE'):
    for t in tools: m = o.modifiers.new('c', 'BOOLEAN'); m.operation = op; m.object = t; m.solver = 'EXACT'; apply(o); bpy.data.objects.remove(t)
    return o
def screw(z, y, x, r=2.6):
    s = -1 if x < 0 else 1; o = lathe([(r, 0), (r, .5), (r * .8, .9)], 24); q = slab([(-r, -.35, 1), (r, -.35, 1), (r, .35, 1), (-r, .35, 1)], 1.2, 0); q.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'Y')); q.data.transform(Matrix.Rotation(random.uniform(-1, 1), 4, 'Z') @ Matrix.Identity(4)); q.data.transform(Matrix.Translation((0, 0, .9))); cut(o, q); o.data.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(s * math.pi / 2, 4, 'Y')); return o
def add(name, mat, *os): parts.setdefault(name, []).extend((o, mat) for o in os)

random.seed(4); AX = -11.8; R6 = [(11.8 * math.sin(i * math.tau / 6), 11.8 * math.cos(i * math.tau / 6)) for i in range(6)]
# frame: a rounded body, a narrower strap down the back of the grip, and a window cut clean through
body = slab([(41, 8.6), (38, 13), (30, 14.2), (-22, 14.2), (-28, 13.4), (-33, 10.8), (-37.5, 3), (-42, -6), (-48, -13), (-53.4, -19), (-53.6, -27), (-56, -42), (-46, -46), (-33, -46), (-26, -42.6), (10, -42.6), (27, -42), (37, -38.6), (41.6, -30), (42.6, -10)], 15.4, 3.1, 6)
strap = slab([(-44, -14), (-51, -17), (-53.6, -22), (-54, -30), (-57, -45), (-62.5, -66), (-68.5, -88), (-71.5, -98), (-66, -101), (-50, -100), (-44, -90), (-42, -70), (-38, -52), (-33, -44)], 11.2, 1.8, 4)
cut(body, slab([(22, -31.6), (22, 7.4, 1), (-22.8, 7.4, 1), (-22.8, -31.6)], 40, 0, n=5)); bevel(body, .45, 2, 50)
cut(body, slab([(-26, 30, 1), (-60, 30, 1), (-60, -8, 1), (-40, -14, 1), (-27.5, -14, 1)], 7.6, 0), slab([(-4, -30, 1), (-26, -30, 1), (-26, -60, 1), (-4, -60, 1)], 7.4, 0), slab([(40, 16, 1), (-20, 16, 1), (-20, 13.3, 1), (40, 13.3, 1)], 3.2, 0))
shield = lathe([(9, -35.5), (13.5, -34), (17, -31.4), (18.7, -28), (18.9, -23.4), (18.5, -22.8)], 72, (0, AX)); cut(shield, slab([(-20, 40, 1), (-60, 40, 1), (-60, -4, 1), (-20, 4.5, 1)], 60, 0), slab([(-26, 30, 1), (-60, 30, 1), (-60, -14, 1), (-27.5, -14, 1)], 7.6, 0)); bevel(shield, .8, 3)
add('frame', 'blue', body, strap, shield)
# adjustable rear sight: long leaf, blade with a square notch, two tiny screws
add('frame', 'blue', slab([(8, 13.9, 1), (-27, 13.9, 1), (-27, 15.8, 1), (6, 15.1, 1)], 6.2, .4), cut(slab([(-26.2, 14, 1), (-29.6, 14, 1), (-29.6, 19.2, 1), (-28, 19.2, 1), (-26.2, 16.6, 1)], 13.4, .35), slab([(-20, 16.6, 1), (-40, 16.6, 1), (-40, 22, 1), (-20, 22, 1)], 3.0, 0)))
# thumb latch, chequered by grooves
lt = slab([(-24.5, -3.5), (-31, -2.6), (-37, -4.6), (-38.4, -9.5), (-35.5, -13.4), (-28, -13.6), (-24.6, -10)], 4.4, 1.3, 4, x=9.2); cut(lt, *[slab([(-36.6 + i * 1.9, 0, 1), (-35.9 + i * 1.9, 0, 1), (-35.9 + i * 1.9, -16, 1), (-36.6 + i * 1.9, -16, 1)], 1.0, 0, x=11.5) for i in range(5)]); add('frame', 'worn', lt)
[add('frame', 'blue', screw(z, y, -7.75)) for z, y in ((33, -34.5), (-29, -37.5), (-39, -9))]
# trigger guard: a flattened loop
path = curve([(12, -40, 1), (14.5, -46), (12, -58), (2, -65.5), (-12, -66), (-24, -61), (-31, -52), (-33, -45, 1)], 10); path = path[:next(i for i, p in enumerate(path) if (p - Vector((-33, -45))).length < .01) + 1]; bm = bmesh.new(); rings = []
for i, p in enumerate(path):
    t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized(); nn = Vector((-t.y, t.x)); w = 5.6 - 1.2 * math.sin(i / len(path) * math.pi); rings.append([bm.verts.new((w * math.copysign(abs(math.cos(a)) ** .6, math.cos(a)), p.y + nn.y * 1.75 * math.copysign(abs(math.sin(a)) ** .8, math.sin(a)), p.x + nn.x * 1.75 * math.copysign(abs(math.sin(a)) ** .8, math.sin(a)))) for a in [k / 18 * math.tau for k in range(18)]])
for A, B in zip(rings, rings[1:]):
    for i in range(18): bm.faces.new((A[i], A[(i + 1) % 18], B[(i + 1) % 18], B[i]))
bm.faces.new(rings[0]); bm.faces.new(rings[-1]); add('frame', 'blue', obj(bm))
# barrel, crown, rib, shroud, front sight
bar = lathe([(9.6, 38), (9.6, 44), (8.9, 46), (8.35, 140), (8.35, 141.4), (7.4, 142.4), (5.6, 141.6)], 72); cut(bar, lathe([(4.55, 24), (4.55, 150)], 40)); add('frame', 'blue', bar)
bm = bmesh.new(); N = 60; rr = [[bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for a in [i / N * math.tau for i in range(N)]] for r, z in ((4.5, 141.7), (4.5, 60))]
for i in range(N): bm.faces.new((rr[0][i], rr[0][(i + 1) % N], rr[1][(i + 1) % N], rr[1][i]))
bore = obj(bm); bore.data.flip_normals(); add('frame', 'dark', bore, lathe([(4.6, 59), (4.6, 60)], 24))
rib = slab([(39, 5, 1), (39, 11.6, 1), (136, 11.2, 1), (140, 9.6, 1), (140, 5, 1)], 6.6, .7, 3); cut(rib, *[slab([(44 + i * 2.1, 14, 1), (44.8 + i * 2.1, 14, 1), (44.4 + i * 2.1, 10.9, 1)], 3.6, 0) for i in range(27)]); add('frame', 'blue', rib)
sh = slab([(39.6, -2, 1), (39.6, -20.6), (45, -21.4), (112, -20.4), (122, -17.5), (128, -10), (129.5, -3, 1)], 13.6, 5.2, 7); cut(sh, slab([(30, -8.4, 1), (30, -15.4, 1), (111, -15.4, 1), (111, -8.4, 1)], 7.4, 0)); add('frame', 'blue', bevel(sh, .3, 2, 55))
fs = slab([(104, 10.6, 1), (109, 12, 1), (128, 18.4, 1), (131.5, 18.4, 1), (133.5, 10.6, 1)], 3.3, .3); cut(fs, *[slab([(110 + i * 1.9, 12.4 + i * .64 + 1.6, 1), (111 + i * 1.9, 12.7 + i * .64 + 1.6, 1), (110.6 + i * 1.9, 11.9 + i * .64, 1)], 5, 0) for i in range(9)]); add('frame', 'blue', fs)
# grips: one full target-style walnut stock, lofted through measured sections (y, front z, back z, half width)
ST = [(-20, -46, -52, 6.4), (-25, -40.5, -52.6, 10.4), (-32, -35.2, -53.8, 13.4), (-41, -32.6, -55.6, 15), (-52, -34.4, -58.6, 15.1), (-64, -38.4, -61.8, 14.7), (-76, -40.6, -65, 14.9), (-88, -41, -68.6, 16), (-97, -40.6, -71.8, 16.9), (-102, -42, -72.4, 16.2), (-104.6, -46, -69.6, 12.6)]
def station(y):                             # smooth through the sections
    i = max(0, min(len(ST) - 2, next((k for k in range(len(ST) - 1) if y >= ST[k + 1][0]), len(ST) - 2))); p = [ST[max(0, min(len(ST) - 1, i + k))] for k in (-1, 0, 1, 2)]; t = (y - p[1][0]) / (p[2][0] - p[1][0]); r = []
    for c in (1, 2, 3): m1, m2 = (p[2][c] - p[0][c]) * .5, (p[3][c] - p[1][c]) * .5; r.append((2*t**3 - 3*t*t + 1) * p[1][c] + (t**3 - 2*t*t + t) * m1 + (3*t*t - 2*t**3) * p[2][c] + (t**3 - t*t) * m2)
    return r
bm = bmesh.new(); rings = []; NY, NA = 46, 56
for i in range(NY + 1):
    y = -20 - 84.6 * i / NY; f, k, w = station(y); c, h = (f + k) / 2, (f - k) / 2; ring = []
    for j in range(NA): a = j / NA * math.tau; e = 2 / 2.35; ring.append(bm.verts.new((w * math.copysign(abs(math.cos(a)) ** e, math.cos(a)), y, c + h * math.copysign(abs(math.sin(a)) ** e, math.sin(a)))))
    rings.append(ring)
for A, B in zip(rings, rings[1:]):
    for j in range(NA): bm.faces.new((A[j], A[(j + 1) % NA], B[(j + 1) % NA], B[j]))
bm.faces.new(rings[0]); bm.faces.new(rings[-1]); add('frame', 'wood', bevel(obj(bm), 1.2, 3, 50))
for s_ in (1, -1): m = lathe([(4.7, -1.2), (4.7, .5), (4.2, .85), (2.6, .55), (.2, .7)], 40); m.data.transform(Matrix.Translation((s_ * 14.1, -35, -44.5)) @ Matrix.Rotation(s_ * math.pi / 2, 4, 'Y')); add('frame', 'brass', m)
m = screw(-53.5, -70, -14.6, 2.7); add('frame', 'worn', m)
# trigger and hammer, modelled about their own pins
add('trigger', 'worn', slab([(-12, -30, 1), (-20, -30, 1), (-21, -38), (-17.5, -46), (-10.5, -53.5), (-8.8, -53.6), (-11, -47), (-12.5, -40)], 7.6, 1.9, 5))
ham = slab([(-29, -10, 1), (-28.2, 5, 1), (-28.6, 8.4), (-33, 12), (-42, 14.6), (-51, 14), (-53.4, 11.6), (-49, 10.6), (-42, 7), (-39, -2), (-41, -14), (-40, -24, 1), (-30, -26, 1)], 6.8, .8, 3)
spur = slab([(-42, 14.4), (-48, 14.6), (-53.4, 13), (-55, 10.8), (-51.5, 10), (-45, 9.6)], 10.4, 1.5, 4); cut(spur, *[slab([(-53.4 + i * 1.3, 12.7 + .28 * i, 1), (-52.9 + i * 1.3, 17, 1), (-53.7 + i * 1.3, 17, 1)], 12, 0) for i in range(7)]); add('hammer', 'worn', spur)
add('hammer', 'worn', ham, lathe([(1.2, -29), (1.2, -26.6), (.7, -25.6)], 16, (0, 0)))
# cylinder: chambers, flutes, stop notches, star
cy = lathe([(17.2, -21), (18.4, -19.8), (18.4, 19.4), (16.8, 21)], 120, (0, AX)); cut(cy, *[lathe([(4.86, -30), (4.86, 30)], 40, (x, AX + y)) for x, y in R6])
for i in range(6):
    a = (i + .5) * math.tau / 6; f = lathe([(.2, -9.4), (2.2, -8.9), (3.9, -7.4), (4.9, -4.6), (5.1, -1.5), (5.1, 30)], 36, (21.2 * math.sin(a), AX + 21.2 * math.cos(a))); cut(cy, f)
    n = slab([(-14.5, -1.5, 1), (-9, -1.5, 1), (-9, 1.5, 1), (-14.5, 1.5, 1)], 3, 0); n.data.transform(Matrix.Translation((0, AX, 0)) @ Matrix.Rotation(-a - .1, 4, 'Z') @ Matrix.Translation((0, 18.6, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'Z')); cut(cy, n)
bevel(cy, .28, 2, 40); star = lathe([(6.6, -21.9), (6.6, -20.8)], 48, (0, AX)); cut(star, *[lathe([(4.86, -30), (4.86, 30)], 32, (x, AX + y)) for x, y in R6]); add('cyl', 'blue', cy); add('cyl', 'worn', star, lathe([(3.6, -23), (3.6, -21.5)], 6, (0, AX)))
for i, (x, y) in enumerate(R6): pass
# crane and ejector rod
add('crane', 'blue', slab([(23.4, -39, 1), (23.4, -5, 1), (29.6, -5, 1), (29.6, -39, 1)], 11, 1.6, 4), lathe([(3.1, 29), (3.1, 100), (3.7, 101), (3.7, 107), (2.8, 108)], 28, (0, AX)))
# one cartridge, centred on its own axis; the rim is at z = -21
add('case', 'brass', lathe([(4.6, -22.3), (5.55, -22), (5.55, -21), (4.5, -20.7), (4.5, -19.9), (4.78, -19.3), (4.76, 7.6), (4.55, 8)], 40)); add('case', 'worn', lathe([(2.25, -22.4), (2.1, -22.55), (.3, -22.45)], 24)); add('slug', 'lead', lathe([(4.5, 7), (4.5, 9), (4.2, 11.5), (3.4, 15.2), (2.4, 17.4), (1.1, 18.3)], 32))

trees = {}
def split(o, L):
    bm = bmesh.new(); bm.from_mesh(o.data)
    for _ in range(5):
        e = [e for e in bm.edges if e.calc_length() > L]
        if not e: break
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > L], cuts=1, use_grid_fill=True)
    bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.004); bm.to_mesh(o.data); bm.free()
blob, info, tris = bytearray(), [], 0
D = [Vector((math.sqrt(1 - ((i + .5) / 26) ** 2) * math.cos(i * 2.39996), math.sqrt(1 - ((i + .5) / 26) ** 2) * math.sin(i * 2.39996), (i + .5) / 26)) for i in range(26)]
for name, L in parts.items():
    for o, _ in L:
        split(o, 9)
        if len(o.data.polygons) > 900: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = .5 if len(o.data.polygons) > 9000 else .72; apply(o)
    bvs = []
    for o, _ in L: bvs.append(BVHTree.FromPolygons([v.co for v in o.data.vertices], [p.vertices[:] for p in o.data.polygons]))
    by = {}
    for o, mat in L: by.setdefault(mat, []).append(o)
    for mat, os in by.items():
        pos, nor, col, idx, seen = [], [], [], [], {}
        for oi, o in enumerate(os):
            me = o.data; me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(38)); cn = me.corner_normals; nb = [[] for _ in me.vertices]
            for e in me.edges: nb[e.vertices[0]].append(e.vertices[1]); nb[e.vertices[1]].append(e.vertices[0])
            occ, conv = [], []
            for v in me.vertices:
                n = v.normal; q = n.to_track_quat('Z', 'Y'); h = 0; p = v.co + n * .06
                for d in D:
                    r = q @ d
                    if any(b.ray_cast(p, r, 14)[0] is not None for b in bvs): h += 1
                occ.append(1 - h / len(D)); conv.append(max(0., min(1., sum(max(-1, min(1, -(me.vertices[j].co - v.co).normalized().dot(n))) for j in nb[v.index]) / max(1, len(nb[v.index])) * 3)) if nb[v.index] else 0)
            for t in me.polygons:
                for li, vi in zip(t.loop_indices, t.vertices):
                    n = cn[li].vector; k = (oi, vi, round(n.x, 2), round(n.y, 2), round(n.z, 2)); i = seen.get(k)
                    if i is None: i = seen[k] = len(pos) // 3; pos.extend(c / 1000 for c in me.vertices[vi].co); nor.extend(max(-127, min(127, round(c * 127))) for c in n); nor.append(0); col.extend((round(occ[vi] * 255), round(conv[vi] * 255), 0, 255))
                    idx.append(i)
        def put(fmt, a):
            while len(blob) % 4: blob.append(0)
            s = len(blob); blob.extend(struct.pack('<%d%s' % (len(a), fmt), *a)); return s
        info.append({'part': name, 'mat': mat, 'n': len(pos) // 3, 'i': len(idx), 'pos': put('f', pos), 'nor': put('b', nor), 'col': put('B', col), 'idx': put('H' if len(pos) // 3 < 65536 else 'I', idx), 'wide': len(pos) // 3 >= 65536}); tris += len(idx) // 3
h = json.dumps(info).encode(); h += b' ' * (-len(h) % 4); open(out + '/gun.bin', 'wb').write(struct.pack('<I', len(h)) + h + blob); print('GUN', tris, 'triangles', len(blob) // 1024, 'KB', [(i['part'], i['mat'], i['i'] // 3) for i in info])
if 'icon' in sys.argv:                      # the app icon: the back of the cylinder with its one round
    def mat(n, c, m, r, e=None):
        x = bpy.data.materials.new(n); x.use_nodes = True; b = x.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = m; b.inputs['Roughness'].default_value = r; return x
    M = {'blue': mat('a', (.2, .21, .23), 1, .3), 'worn': mat('b', (.5, .5, .5), 1, .3), 'brass': mat('c', (.95, .6, .2), 1, .22)}
    keep = [o for o, _ in parts['cyl'] + parts['case']]
    for o in list(bpy.data.objects):
        if o not in keep: bpy.data.objects.remove(o)
    for o, m in parts['cyl'] + parts['case']: o.data.materials.clear(); o.data.materials.append(M[m])
    for o, _ in parts['case']: o.data.transform(Matrix.Translation((R6[0][0], AX + R6[0][1], 0)))
    bg = lathe([(200, 24), (200, 25)], 48, (0, AX)); bg.data.materials.append(mat('d', (.33, .008, .006), 0, .55))
    s = C.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 96; s.cycles.use_denoising = True; s.render.resolution_x = s.render.resolution_y = 512; s.view_settings.look = 'AgX - Medium High Contrast'
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.lens = 85; C.collection.objects.link(cam); cam.location = (0, AX, -150); cam.rotation_euler = (math.pi, 0, math.pi); s.camera = cam; cam.data.sensor_width = 36 ; cam.data.lens = 36 * 129 / 58; cam.data.clip_end = 1000
    for p, e, sz in (((-70, 80, -110), 420000, 60), ((90, -40, -90), 90000, 50), ((0, 60, 10), 200000, 40)):
        l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); l.data.energy = e; l.data.size = sz; l.location = p; l.rotation_euler = (Vector((0, AX, -20)) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); C.collection.objects.link(l)
    s.render.filepath = out + '/../icon-512.png'; bpy.ops.render.render(write_still=True)
