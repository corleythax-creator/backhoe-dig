# Corley's Island: dumps the player's reshapeable body and wardrobe (the character creator, js/look.js) from MakeHuman's
# assets, for tools/player/pack_player.py. One MPFB human (wardrobe.BASE) with the game_engine skeleton wears every piece
# of tools/player/wardrobe.py at once; the script writes, as numpy files:
#   body.npz   the base mesh's points (helpers too: clothes hang on them) at the base and at every shape of
#              wardrobe.MACRO_STATES and DETAIL_STATES, in the base mesh's own space; the body's triangles and UVs and its
#              skin weights; the skeleton's joints at the base and in every shape
#   <piece>.npz each piece's triangles, UVs, skin weights and its MHCLO fit (the three body points each of its points
#              hangs from, their weights, its offset, the measures that scale the offset), the body points it hides
#              (delete_verts), its textures
# Clothes are not refitted per shape here: the game fits them to the reshaped body itself, the way MPFB does
# (ClothesService.fit_clothes_to_human), so a shape costs only the body's points.
#
# Needs Blender 4.2+ with MPFB2 and the asset packs makehuman_system_assets, skins01-03, hair01-03, eyebrows01,
# eyelashes01, shirts01-03, pants01-03, shoes01-03, suits01-05, dress03, hats01-04, glasses01, equipment03 unpacked into
# MPFB's user data folder (https://static.makehumancommunity.org/assets/assetpacks/index.html). Run:
#   blender -b --python tools/player/build_player.py -- OUT_DIR
# then python3 tools/player/pack_player.py OUT_DIR models/player (README "Player look").
import importlib, sys, os, json, math
import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wardrobe as W

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "/tmp/player_raw"
os.makedirs(OUT, exist_ok=True)


def di(p, k):
    for m in list(sys.modules):
        if m.endswith(p):
            return getattr(importlib.import_module(m), k)
    raise ValueError(p)


HS = di("mpfb.services.humanservice", "HumanService")
AS = di("mpfb.services.assetservice", "AssetService")
TS = di("mpfb.services.targetservice", "TargetService")
OS_ = di("mpfb.services.objectservice", "ObjectService")
LS = di("mpfb.services.locationservice", "LocationService")
HOP = di("mpfb.entities.objectproperties", "HumanObjectProperties")
GOP = di("mpfb.entities.objectproperties", "GeneralObjectProperties")
Mhclo = di("mpfb.entities.clothes.mhclo", "Mhclo")

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)

base = HS.create_human(macro_detail_dict=W.BASE)
HS.add_builtin_rig(base, "game_engine")
rig = OS_.find_object_of_type_amongst_nearest_relatives(base, "Skeleton")

# every piece: (piece id, MPFB subdir, asset name, asset type)
PIECES = [("eyes", "eyes", "high-poly", "Eyes"), ("brows_m", "eyebrows", "eyebrow001", "Eyebrows"),
          ("brows_f", "eyebrows", "eyebrow010", "Eyebrows"), ("lashes", "eyelashes", "eyelashes01", "Eyelashes")]
PIECES += [("hair_" + h["id"], "hair", h["asset"], "Hair") for h in W.HAIR]
PIECES += [("c_" + c["id"], "clothes", c["asset"], "Clothes") for c in W.CLOTHES if c["asset"]]
objs = {}
for pid, sub, asset, typ in PIECES:
    f = AS.find_asset_absolute_path(asset + ".mhclo", asset_subdir=sub + "/" + asset) or \
        AS.find_asset_absolute_path(asset + ".mhclo", asset_subdir=sub)
    if not f:
        raise IOError("no " + sub + "/" + asset)
    before = set(bpy.data.objects)
    HS.add_mhclo_asset(f, base, asset_type=typ, subdiv_levels=0, material_type="GAMEENGINE")
    new = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
    assert len(new) == 1, (pid, new)
    objs[pid] = (new[0], f)
    print("PIECE", pid, len(new[0].data.vertices))

NV = len(base.data.vertices)


def body_points():
    """the base mesh's points with every shape key mixed in, in its own space (what fit_clothes_to_human reads)"""
    k = base.shape_key_add(name="tmp_mix", from_mix=True)
    a = np.empty(NV * 3, np.float32)
    k.data.foreach_get("co", a)
    base.shape_key_remove(k)
    return a.reshape(-1, 3)


def joints():
    """each bone's head and tail at rest, in the base mesh's space (the rig refitted to the shape)"""
    inv = base.matrix_world.inverted() @ rig.matrix_world
    return np.array([[(inv @ b.head_local)[:], (inv @ b.tail_local)[:]] for b in rig.data.bones], np.float32)


def refit_rig():
    RS = di("mpfb.services.rigservice", "RigService")
    RS.refit_existing_armature(rig, base)


def set_macros(d):
    for k, v in d.items():
        if k.startswith("_"):
            continue
        if k == "race":
            for r, rv in v.items():
                HOP.set_value(r, rv, entity_reference=base)
        else:
            HOP.set_value(k, v, entity_reference=base)
    TS.reapply_macro_details(base)


states = {"base": (body_points(), joints())}
tdir = LS.get_mpfb_data("targets")
for sid, d in W.MACRO_STATES.items():
    set_macros(dict(W.BASE, **d))
    refit_rig()
    states[sid] = (body_points(), joints())
    print("STATE", sid, float(np.abs(states[sid][0] - states["base"][0]).max()))
set_macros(W.BASE)
refit_rig()
for sid, names in W.DETAIL_STATES.items():
    keys = []
    for n in names:
        path = os.path.join(tdir, n + ".target.gz")
        keys.append(TS.load_target(base, path, weight=1.0, name="det_" + os.path.basename(n)))
    refit_rig()
    states[sid] = (body_points(), joints())
    print("STATE", sid, float(np.abs(states[sid][0] - states["base"][0]).max()))
    for k in list(base.data.shape_keys.key_blocks):
        if k.name.startswith("det_"):
            base.shape_key_remove(k)
refit_rig()
chk = body_points()
print("BACK TO BASE", float(np.abs(chk - states["base"][0]).max()))


def tris_uvs(me):
    me.calc_loop_triangles()
    nt = len(me.loop_triangles)
    tv = np.empty(nt * 3, np.int32)
    me.loop_triangles.foreach_get("vertices", tv)
    tl = np.empty(nt * 3, np.int32)
    me.loop_triangles.foreach_get("loops", tl)
    uv = np.empty(len(me.loops) * 2, np.float32)
    me.uv_layers.active.data.foreach_get("uv", uv)
    return tv.reshape(-1, 3), uv.reshape(-1, 2)[tl].reshape(-1, 3, 2)


BONES = [b.name for b in rig.data.bones]
BI = {n: i for i, n in enumerate(BONES)}


def weights(o):
    """the four strongest bones of each point, by the game_engine skeleton's order"""
    gi = {g.index: BI.get(g.name, -1) for g in o.vertex_groups}
    n = len(o.data.vertices)
    idx = np.zeros((n, 4), np.int32)
    w = np.zeros((n, 4), np.float32)
    for v in o.data.vertices:
        gs = sorted(((g.weight, gi[g.group]) for g in v.groups if gi.get(g.group, -1) >= 0 and g.weight > 1e-4), reverse=True)[:4]
        for k, (ww, bi) in enumerate(gs):
            idx[v.index, k] = bi
            w[v.index, k] = ww
    s = w.sum(1, keepdims=True)
    w = np.where(s > 0, w / np.maximum(s, 1e-9), 0)
    return idx, w


def textures(o):
    """the image files of the piece's material: base colour, normal map"""
    out = {}
    for m in o.data.materials:
        if not m or not m.use_nodes:
            continue
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image:
                p = bpy.path.abspath(n.image.filepath)
                lab = (n.label or n.name).lower()
                key = "normal" if "normal" in lab or "norm" in os.path.basename(p).lower() else \
                      "diffuse" if "diffuse" in lab or "color" in lab or "base" in lab or "diffuse" not in out else None
                if key and key not in out:
                    out[key] = p
    return out


# the body: the base mesh's own triangles (its first 13,380 points; the rest are helpers, hidden)
bt, buv = tris_uvs(base.data)
keep = (bt < 13380).all(1)
bidx, bw = weights(base)
sids = list(states)
np.savez_compressed(os.path.join(OUT, "body.npz"), tris=bt[keep], uvs=buv[keep], bidx=bidx, bw=bw,
                    states=np.stack([states[s][0] for s in sids]), joints=np.stack([states[s][1] for s in sids]),
                    world=np.array(base.matrix_world, np.float32))
meta = {"states": sids, "bones": BONES, "parents": [BONES.index(b.parent.name) if b.parent else -1 for b in rig.data.bones],
        "rest": {b.name: [list(r) for r in (base.matrix_world.inverted() @ rig.matrix_world @ b.matrix_local)] for b in rig.data.bones},
        "pieces": {}}

for pid, (o, f) in objs.items():
    mh = Mhclo()
    mh.load(f)
    n = len(o.data.vertices)
    ref = np.array([mh.verts[i]["verts"] for i in range(n)], np.int32)
    rw = np.array([mh.verts[i]["weights"] for i in range(n)], np.float32)
    off = np.array([tuple(mh.verts[i]["offsets"]) for i in range(n)], np.float32)
    dele = sorted(set(mh.delverts))
    t, uv = tris_uvs(o.data)
    idx, w = weights(o)
    co = np.empty(n * 3, np.float32)
    o.data.vertices.foreach_get("co", co)
    sc = [list(mh.x_scale) if mh.x_scale else None, list(mh.y_scale) if mh.y_scale else None, list(mh.z_scale) if mh.z_scale else None]
    np.savez_compressed(os.path.join(OUT, pid + ".npz"), tris=t, uvs=uv, bidx=idx, bw=w, ref=ref, rw=rw, off=off,
                        dele=np.array(dele, np.int32), co=co.reshape(-1, 3))
    meta["pieces"][pid] = {"tex": textures(o), "scale": sc, "z_depth": mh.zdepth,
                           "mhclo": f, "uuid": getattr(mh, "uuid", None), "license": getattr(mh, "license", None),
                           "author": getattr(mh, "author", None), "objworld": [list(r) for r in o.matrix_world],
                           "parent": o.parent.name if o.parent else None}
    print("DUMPED", pid, n, len(t), len(dele), meta["pieces"][pid]["tex"])
meta["scale_factor"] = GOP.get_value("scale_factor", entity_reference=base)
json.dump(meta, open(os.path.join(OUT, "meta.json"), "w"), indent=1)
print("DONE", OUT)
