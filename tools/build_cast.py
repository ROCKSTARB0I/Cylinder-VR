# Builds the Cylinder VR cast: ten new people. The body starts from MakeHuman's CC0 base mesh; faces, builds and colours are ours.
#   Blender -b --factory-startup --python tools/build_cast.py -- <name> <out dir> <preview dir>
import bpy, bmesh, os, sys, math
from mathutils import Vector
import addon_utils
MOD = "bl_ext.user_default.mpfb"
if MOD not in bpy.context.preferences.addons: addon_utils.enable(MOD, default_set=True)
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
NAME, OUT, PREV = sys.argv[sys.argv.index("--") + 1:][:3]
DATA = os.environ.get("MPFB_DATA", "/Volumes/RUFF DOGS/BonelabModding/mpfb-user/data")
TARGETS = os.path.expanduser("~/Library/Application Support/Blender/4.2/extensions/user_default/mpfb/data/targets")
def P(g, age, mus, wt, h, race, skin, hair, brow, clothes, face, tint=(1, 1, 1), hairtint=(1, 1, 1), eyes="brown", shoes="shoes01", wear=(.8, .8, .8), under=None, stubble=0):
    return dict(macro={"gender": g, "age": age, "muscle": mus, "weight": wt, "proportions": .55, "height": h, "cupsize": .45, "firmness": .5,
        "race": dict(zip(("asian", "caucasian", "african"), race))}, skin=skin, hair=hair, brow=brow, clothes=clothes, face=face, tint=tint, hairtint=hairtint, eyes=eyes, shoes=shoes, wear=wear, under=under, stubble=stubble)
def LR(**k): return {f"{a.replace('__', '/' + s + '-', 1).replace('_', '-')}": w for a, w in k.items() for s in "lr"}
CAST = {
 "marek": P(1, .68, .72, .62, .62, (0, 1, 0), "middleage_caucasian_male", "short04", "eyebrow008", "male_elegantsuit01",
   {"head/head-square": .7, "chin/chin-width-incr": .5, "chin/chin-cleft-incr": .5, "nose/nose-hump-incr": .55, "nose/nose-scale-horiz-incr": .35, "nose/nose-base-down": .3, "mouth/mouth-upperlip-volume-decr": .5, "eyebrows/eyebrows-trans-down": .55, "forehead/forehead-scale-vert-incr": .3, **LR(cheek__cheek_bones_incr=.5, eyes__eye_scale_decr=.25, eyes__eye_bag_incr=.5)}, hairtint=(1.25, 1.2, 1.15), eyes="blue", stubble=.55, wear=(.5, .5, .55)),
 "teo": P(1, .52, .5, .4, .5, (.15, .55, .3), "young_caucasian_male2", "short01", "eyebrow010", "male_casualsuit05",
   {"head/head-oval": .5, "chin/chin-triangle": .4, "nose/nose-scale-horiz-incr": .3, "nose/nose-point-up": .2, "mouth/mouth-lowerlip-volume-incr": .4, "mouth/mouth-scale-horiz-incr": .3, "eyebrows/eyebrows-trans-up": .2, **LR(cheek__cheek_bones_incr=.6, cheek__cheek_volume_decr=.5, ears__ear_wing_incr=.5)}, tint=(.86, .74, .64), hairtint=(.55, .45, .42), stubble=.4),
 "priya": P(0, .54, .42, .42, .42, (.35, .5, .15), "young_caucasian_female", "braid01", "eyebrow004", "toigo_fisherman_sweater",
   {"head/head-oval": .7, "chin/chin-width-decr": .4, "nose/nose-hump-incr": .25, "nose/nose-point-width-decr": .3, "mouth/mouth-upperlip-volume-incr": .3, "mouth/mouth-lowerlip-volume-incr": .3, "eyebrows/eyebrows-trans-down": .2, **LR(eyes__eye_scale_incr=.3, eyes__eye_corner2_up=.35)}, tint=(.74, .57, .45), hairtint=(.6, .5, .48), under="female_sportsuit01", wear=(.45, .5, .55)),
 "walt": P(1, .8, .5, .8, .5, (0, 0, 1), "old_african_male", None, "eyebrow007", "male_worksuit01",
   {"head/head-round": .4, "head/head-fat-incr": .4, "chin/chin-jaw-drop-incr": .4, "nose/nose-scale-horiz-incr": .4, "nose/nose-volume-incr": .35, "mouth/mouth-lowerlip-volume-incr": .3, "neck/neck-double-incr": .5, "eyebrows/eyebrows-angle-up": .3, **LR(eyes__eye_bag_incr=.7, eyes__eye_eyefold_down=.4)}, hairtint=(1.3, 1.3, 1.3), stubble=.35, wear=(.62, .6, .56)),
 "ines": P(0, .62, .6, .4, .58, (.05, .1, .85), "middleage_african_female", "afro01", "eyebrow006", "male_casualsuit01",
   {"head/head-invertedtriangular": .5, "chin/chin-prominent-incr": .3, "nose/nose-scale-horiz-decr": .2, "mouth/mouth-cupidsbow-incr": .5, "forehead/forehead-nubian-incr": .3, "eyebrows/eyebrows-angle-up": .25, **LR(cheek__cheek_bones_incr=.7, eyes__eye_corner2_up=.3)}, hairtint=(.5, .42, .38), wear=(.5, .36, .33)),
 "sofia": P(0, .56, .45, .45, .5, (0, 1, 0), "young_caucasian_female2", "long01", "eyebrow003", "female_elegantsuit01",
   {"head/head-diamond": .5, "chin/chin-cleft-incr": .3, "nose/nose-hump-incr": .35, "nose/nose-scale-vert-incr": .2, "mouth/mouth-scale-horiz-incr": .3, "mouth/mouth-lowerlip-volume-incr": .3, "eyebrows/eyebrows-angle-up": .3, **LR(cheek__cheek_bones_incr=.6, eyes__eye_corner2_up=.3)}, tint=(.95, .87, .8), hairtint=(.55, .42, .38), eyes="green", wear=(.8, .62, .6)),
 "kenji": P(1, .58, .5, .4, .45, (1, 0, 0), "young_asian_male", "short01", "eyebrow009", "male_casualsuit06",
   {"head/head-rectangular": .5, "chin/chin-width-incr": .2, "nose/nose-scale-horiz-incr": .15, "mouth/mouth-upperlip-volume-incr": .2, "forehead/forehead-scale-vert-incr": .2, **LR(cheek__cheek_bones_incr=.5, cheek__cheek_volume_decr=.3, eyes__eye_bag_incr=.3)}, hairtint=(.35, .33, .35), stubble=.15, wear=(.16, .16, .18)),
 "declan": P(1, .6, .6, .55, .6, (0, 1, 0), "young_caucasian_male", "short04", "eyebrow001", "male_casualsuit03",
   {"head/head-oval": .3, "head/head-fat-incr": .25, "chin/chin-prominent-incr": .5, "nose/nose-point-up": .4, "nose/nose-volume-incr": .3, "mouth/mouth-upperlip-volume-decr": .4, "eyebrows/eyebrows-trans-down": .3, **LR(ears__ear_wing_incr=.7, cheek__cheek_volume_incr=.3)}, tint=(1.0, .9, .86), hairtint=(1.5, .72, .42), eyes="blue", stubble=.7, wear=(.55, .6, .5)),
 "naomi": P(0, .57, .5, .62, .48, (0, .1, .9), "young_african_female", "braid01", "eyebrow005", "toigo_fisherman_sweater",
   {"head/head-round": .6, "chin/chin-width-incr": .2, "nose/nose-volume-incr": .3, "mouth/mouth-lowerlip-volume-incr": .5, "mouth/mouth-upperlip-volume-incr": .4, "eyebrows/eyebrows-trans-up": .2, **LR(cheek__cheek_volume_incr=.5, eyes__eye_scale_incr=.3)}, hairtint=(.5, .42, .42), under="female_sportsuit01", wear=(.95, .95, .4)),
 "hana": P(0, .53, .4, .35, .35, (1, 0, 0), "young_asian_female", "ponytail01", "eyebrow012", "male_casualsuit05",
   {"head/head-triangular": .4, "chin/chin-width-decr": .4, "nose/nose-point-width-decr": .2, "mouth/mouth-scale-horiz-decr": .2, "mouth/mouth-cupidsbow-incr": .5, "eyebrows/eyebrows-trans-up": .3, **LR(eyes__eye_scale_incr=.3, cheek__cheek_volume_incr=.2)}, hairtint=(.2, .18, .2), wear=(.6, .55, .75)),
}
C = CAST[NAME]
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
body = HumanService.create_human(macro_detail_dict=C["macro"], scale=0.1, detailed_helpers=True)
body.name = "Body"
for n, w in C["face"].items():
    f = f"{TARGETS}/{n}.target.gz"
    if os.path.exists(f): TargetService.load_target(body, f, weight=w)
    else: print("MISSING_TARGET", n)
rig = HumanService.add_builtin_rig(body, "game_engine"); rig.name = "Rig"
def glob1(d, ext):
    return next(os.path.join(d, f) for f in sorted(os.listdir(d)) if f.endswith(ext))
def part(kind, sub, name):
    before = set(bpy.data.objects)
    HumanService.add_mhclo_asset(glob1(f"{DATA}/{sub}/{name}", ".mhclo"), body, asset_type=kind, subdiv_levels=0, material_type="MAKESKIN")
    o = next(iter(x for x in bpy.data.objects if x not in before and x.type == "MESH")); return o
parts = {"Eyes": part("Eyes", "eyes", "high-poly"), "Brows": part("Eyebrows", "eyebrows", C["brow"]), "Lashes": part("Eyelashes", "eyelashes", "eyelashes02"),
         "Teeth": part("Teeth", "teeth", "teeth_base"), "Clothes": part("Clothes", "clothes", C["clothes"]), "Shoes": part("Clothes", "clothes", C["shoes"])}
if C["hair"]: parts["Hair"] = part("Hair", "hair", C["hair"])
if C["under"]: parts["Under"] = part("Clothes", "clothes", C["under"])
for k, o in parts.items(): o.name = k
TargetService.bake_targets(body)
# face poses, kept as morphs for the game: talking, blinking, fear, flinch
U = f"{TARGETS}/expression/units/caucasian"
MORPH = {"jaw": [("mouth-open", 1)], "blink": [("eye-left-closure", 1), ("eye-right-closure", 1)], "fear": [("eyebrows-left-inner-up", 1), ("eyebrows-right-inner-up", 1), ("eye-left-opened-up", .8), ("eye-right-opened-up", .8), ("mouth-corner-puller", .3)],
         "flinch": [("eye-left-closure", 1), ("eye-right-closure", 1), ("eyebrows-left-down", 1), ("eyebrows-right-down", 1), ("mouth-retraction", .9), ("nose-compression", .6)], "smirk": [("mouth-corner-puller", .8), ("eyebrows-left-up", .4)]}
if not body.data.shape_keys: body.shape_key_add(name="Basis")
import gzip
def offsets(n):
    f = f"{U}/{n}.target.gz"
    if not os.path.exists(f): print("MISSING_EXPR", n); return {}
    d = {}
    for l in gzip.open(f, "rt"):
        p = l.split()
        if len(p) == 4 and p[0].isdigit(): d[int(p[0])] = Vector((float(p[1]), -float(p[3]), float(p[2]))) * .1
    return d
base = [v.co.copy() for v in body.data.shape_keys.key_blocks[0].data]
for m, units in MORPH.items():
    k = body.shape_key_add(name=m, from_mix=False); k.value = 0
    for n, w in units:
        for i, d in offsets(n).items(): k.data[i].co += d * w
# drop helper geometry and skin hidden under clothes
gi = {g.name: g.index for g in body.vertex_groups}; kill = {i for n, i in gi.items() if n.startswith("Delete")}; keep = gi["body"]
bm = bmesh.new(); bm.from_mesh(body.data); dl = bm.verts.layers.deform.active
bmesh.ops.delete(bm, geom=[v for v in bm.verts if keep not in v[dl] or any(i in v[dl] for i in kill)], context="VERTS"); bm.to_mesh(body.data); bm.free()
for m in list(body.modifiers):
    if m.type != "ARMATURE": body.modifiers.remove(m)
def tex(o, png, tint, size, alpha=False, rough=.8, nrm=None):
    img = bpy.data.images.load(png); img.scale(size, size) if max(img.size) > size else None
    import numpy as np
    a = np.empty(len(img.pixels), dtype=np.float32); img.pixels.foreach_get(a); a = a.reshape(-1, 4); a[:, :3] = np.clip(a[:, :3] * np.array(tint), 0, 1)
    out = bpy.data.images.new(o.name + "Tex", img.size[0], img.size[1], alpha=alpha); out.pixels.foreach_set(a.ravel()); out.file_format = "PNG" if alpha else "JPEG"
    out.filepath_raw = f"{PREV}/{NAME}_{o.name}.{'png' if alpha else 'jpg'}"; out.save()
    m = bpy.data.materials.new(o.name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]; t = nt.nodes.new("ShaderNodeTexImage"); t.image = out
    nt.links.new(t.outputs[0], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = rough
    if alpha: nt.links.new(t.outputs[1], b.inputs["Alpha"]); m.blend_method = "CLIP"
    if nrm:
        n = nt.nodes.new("ShaderNodeTexImage"); n.image = bpy.data.images.load(nrm); n.image.scale(1024, 1024); n.image.colorspace_settings.name = "Non-Color"; q = nt.nodes.new("ShaderNodeNormalMap"); nt.links.new(n.outputs[0], q.inputs[1]); nt.links.new(q.outputs[0], b.inputs["Normal"])
    o.data.materials.clear(); o.data.materials.append(m)
    for p in o.data.polygons: p.material_index = 0; p.use_smooth = True
def skin_detail(o, path):
    """Pores, creases and stubble: a normal map made from the photo skin's own fine shading plus pores, and beard shadow round the mouth."""
    import numpy as np
    img = o.data.materials[0].node_tree.nodes["Image Texture"].image; W, H = img.size
    a = np.empty(W * H * 4, dtype=np.float32); img.pixels.foreach_get(a); a = a.reshape(H, W, 4); r = np.random.default_rng(sum(map(ord, NAME)))
    def blur(x, n):
        for ax in (0, 1):
            c = np.cumsum(np.pad(x, [(n + 1, n) if i == ax else (0, 0) for i in (0, 1)], mode="edge"), axis=ax); x = (np.take(c, range(2 * n + 1, c.shape[ax]), ax) - np.take(c, range(0, c.shape[ax] - 2 * n - 1), ax)) / (2 * n + 1)
        return x
    lum = a[..., :3].mean(-1); pores = blur(r.random((H, W), dtype=np.float32), 1); pores = np.minimum(0, (pores - pores.mean()) / pores.std() + .35)
    if C["stubble"]:
        t = parts["Teeth"]; m = sum((v.co for v in t.data.vertices), Vector()) / len(t.data.vertices); mask = np.zeros((H, W), np.float32); uv = o.data.uv_layers.active.data
        w = []
        for v in o.data.vertices:
            d = v.co - m; q = (d.x / .072) ** 2 + ((d.z + .022) / .055) ** 2 + ((d.y + .01) / .085) ** 2; lip = (d.x / .031) ** 2 + ((d.z - .001) / .012) ** 2
            w.append(max(0, min(1, (1 - q) * 2.2)) * max(0, min(1, (lip - 1) * 1.5)))
        for p in o.data.polygons:
            ws = [w[i] for i in p.vertices]
            if max(ws) <= 0: continue
            c = [(uv[i].uv.x * W, uv[i].uv.y * H) for i in p.loop_indices]
            for k in range(1, len(c) - 1):
                (x0, y0), (x1, y1), (x2, y2) = c[0], c[k], c[k + 1]; D = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
                if abs(D) < 1e-6: continue
                X, Y = np.meshgrid(np.arange(int(min(x0, x1, x2)), int(max(x0, x1, x2)) + 2), np.arange(int(min(y0, y1, y2)), int(max(y0, y1, y2)) + 2))
                b0 = ((y1 - y2) * (X - x2) + (x2 - x1) * (Y - y2)) / D; b1 = ((y2 - y0) * (X - x2) + (x0 - x2) * (Y - y2)) / D; b2 = 1 - b0 - b1; ins = (b0 > -.01) & (b1 > -.01) & (b2 > -.01)
                mask[Y[ins] % H, X[ins] % W] = (b0 * ws[0] + b1 * ws[k] + b2 * ws[k + 1])[ins]
        hairs = np.clip((blur(r.random((H, W), dtype=np.float32), 1) - .5) * 5 + .55, 0, 1); s_ = (mask * C["stubble"])[..., None]
        a[..., :3] *= 1 - s_ * (.28 + .5 * hairs[..., None]) * np.array([.8, .72, .62]); pores = pores - mask * hairs * .8
    h = (lum - blur(lum, 6)) * 9 + pores * .085; gx = np.roll(h, 1, 1) - np.roll(h, -1, 1); gy = np.roll(h, 1, 0) - np.roll(h, -1, 0); n = np.stack([gx * .55, gy * .55, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    img.pixels.foreach_set(np.clip(a, 0, 1).ravel().astype(np.float32)); img.save()
    q = np.ones((H, W, 4), np.float32); q[..., :3] = n * .5 + .5; o2 = bpy.data.images.new("SkinN", W, H); o2.colorspace_settings.name = "Non-Color"; o2.pixels.foreach_set(q.ravel()); o2.file_format = "PNG"; o2.filepath_raw = f"{PREV}/{NAME}_n.png"; o2.save()
    nt = o.data.materials[0].node_tree; t = nt.nodes.new("ShaderNodeTexImage"); t.image = o2; m = nt.nodes.new("ShaderNodeNormalMap"); nt.links.new(t.outputs[0], m.inputs[1]); nt.links.new(m.outputs[0], nt.nodes["Principled BSDF"].inputs["Normal"])
def png(d, pat): return next((os.path.join(d, f) for f in sorted(os.listdir(d)) if f.endswith(".png") and pat in f.lower()), None)
tex(body, png(f"{DATA}/skins/{C['skin']}", "diffuse"), C["tint"], 2048, rough=.58); skin_detail(body, None)
if C["hair"]: tex(parts["Hair"], png(f"{DATA}/hair/{C['hair']}", "diffuse"), C["hairtint"], 1024, True, .6)
tex(parts["Brows"], glob1(f"{DATA}/eyebrows/{C['brow']}", ".png"), C["hairtint"], 256, True)
tex(parts["Lashes"], glob1(f"{DATA}/eyelashes/eyelashes02", ".png"), (.3, .3, .3), 256, True)
tex(parts["Teeth"], glob1(f"{DATA}/teeth/teeth_base", ".png"), (.85, .8, .72), 512, rough=.3)
e = [f for f in os.listdir(f"{DATA}/eyes/materials") if f.endswith(".png")]; tex(parts["Eyes"], f"{DATA}/eyes/materials/" + next((f for f in e if f.startswith(C["eyes"])), e[0]), (1, 1, 1), 512, True, .08)
for k, n in (("Clothes", C["clothes"]), ("Shoes", C["shoes"]), ("Under", C["under"])):
    if not n: continue
    d = f"{DATA}/clothes/{n}"; tex(parts[k], png(d, "diffuse") or png(d, "knit.png"), C["wear"] if k == "Clothes" else (.45, .45, .45), 1024 if k == "Clothes" else 512, rough=.88, nrm=(png(d, "normal") or png(d, "norm")) if k == "Clothes" else None)
if C["under"]:                                          # only its trousers show; the top half would poke through the jumper
    z = min(v.co.z for v in parts["Clothes"].data.vertices) + .05; bm = bmesh.new(); bm.from_mesh(parts["Under"].data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > z], context="VERTS"); bm.to_mesh(parts["Under"].data); bm.free()
for o in parts.values():
    for m in list(o.modifiers):
        if m.type != "ARMATURE": o.modifiers.remove(m)
bpy.context.view_layer.update()
tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH"}
bpy.ops.export_scene.gltf(filepath=f"{OUT}/{NAME}.glb", export_format="GLB", export_yup=True, export_skins=True, export_morph=True, export_morph_normal=False, export_animations=False, export_image_format="WEBP", export_image_quality=88)
print("CAST_OK", NAME, tris, "bytes", os.path.getsize(f"{OUT}/{NAME}.glb"), "bones", len(rig.data.bones), [b.name for b in rig.data.bones][:14])
# portrait
s = bpy.context.scene; head = rig.matrix_world @ rig.data.bones["head"].head_local if "head" in rig.data.bones else Vector((0, 0, 1.6))
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); s.collection.objects.link(cam); s.camera = cam; cam.data.lens = 70
cam.location = head + Vector((.22, -.78, .1)); cam.rotation_euler = (head + Vector((0, 0, .02)) - cam.location).to_track_quat("-Z", "Y").to_euler()
for p, e, z in (((-1, -1.2, 1.1), 45, .5), ((1.3, .6, .9), 60, .3), ((.9, -1.4, .1), 10, .8)):
    l = bpy.data.lights.new("l", "AREA"); l.energy = e; l.size = z; o = bpy.data.objects.new("l", l); s.collection.objects.link(o); o.location = head + Vector(p); o.rotation_euler = (-Vector(p)).to_track_quat("-Z", "Y").to_euler()
s.render.engine = "CYCLES"; s.cycles.samples = 14; s.cycles.use_denoising = True; s.render.resolution_x = 480; s.render.resolution_y = 600; s.view_settings.view_transform = "Filmic"; s.render.filepath = f"{PREV}/{NAME}.png"
bpy.ops.render.render(write_still=True); print("PREVIEW_OK")
