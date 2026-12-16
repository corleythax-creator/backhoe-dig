# Corley's Island: packs the player's reshapeable body and wardrobe (tools/player/build_player.py's dump) for the game's
# character creator (js/look.js). Writes into models/player/:
#   player.json  the skeleton (names, parents, rest frames), the shapes (body points moved, sparse, and the joints'
#                moves), every piece's slot, name, sizes and textures, the skins and eye colours
#   body.bin     the base mesh's points (helpers too), the shapes' moves, the body's corners, triangles and skin weights
#   <piece>.bin  a piece's corners, triangles, skin weights and its MHCLO fit (js/look.js lkFit hangs it on the
#                reshaped body as MPFB does); the hi-vis vest is cut from the T-shirt and the hard hat is made here
#   tex/*.webp   the pictures: skins and eyes in colour; pieces that take a colour as their shading alone (lkTint),
#                stored as linear data: brightness / its mean / 2
# Run: python3 tools/player/pack_player.py RAW_DIR models/player
import sys, os, json, math, struct
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wardrobe as W

RAW, DST = sys.argv[1], sys.argv[2]
os.makedirs(os.path.join(DST, "tex"), exist_ok=True)
meta = json.load(open(os.path.join(RAW, "meta.json")))
B = np.load(os.path.join(RAW, "body.npz"))
SIDS = meta["states"]
# the height shapes are left out: the creator's Height scales the whole person (js/look.js)
DROP = {"short", "tall"}
MHDATA = os.path.dirname(os.path.dirname(os.path.dirname(meta["pieces"]["eyes"]["mhclo"])))


def hexrgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255


class Bin:
    def __init__(self):
        self.parts, self.n, self.idx = [], 0, {}

    def add(self, key, arr):
        arr = np.ascontiguousarray(arr)
        pad = (-self.n) % 4
        if pad:
            self.parts.append(b"\0" * pad)
            self.n += pad
        self.idx[key] = [self.n, str(arr.dtype), list(arr.shape)]
        b = arr.tobytes()
        self.parts.append(b)
        self.n += len(b)

    def save(self, path):
        open(path, "wb").write(b"".join(self.parts))
        return self.idx


def corners(tris, uvs):
    """unique (point, uv) corners and triangles over them"""
    t = tris.reshape(-1)
    u = np.round(uvs.reshape(-1, 2) * 65535).astype(np.int64)
    u = np.clip(u, 0, 65535)
    key = t.astype(np.int64) * (1 << 34) + u[:, 0] * (1 << 17) + u[:, 1]
    uk, first, inv = np.unique(key, return_index=True, return_inverse=True)
    pt = t[first]
    uv = uvs.reshape(-1, 2)[first]
    return pt, uv, inv.reshape(-1, 3)


def idx_arr(a, n):
    return a.astype(np.uint16 if n < 65536 else np.uint32)


def put_mesh(bn, tris, uvs):
    pt, uv, tri = corners(tris, uvs)
    bn.add("pt", idx_arr(pt, pt.max() + 1))
    bn.add("uv", np.clip(np.round(uv * 65535), 0, 65535).astype(np.uint16))
    bn.add("tri", idx_arr(tri, len(pt)))
    return len(pt), len(tri)


def put_weights(bn, bidx, bw):
    bn.add("bi", bidx.astype(np.uint8))
    q = np.round(bw * 255).astype(np.int32)
    # the four still add up to 255 after rounding
    q[:, 0] += 255 - q.sum(1)
    q[q.sum(1) == 0, 0] = 0
    bn.add("bw", np.clip(q, 0, 255).astype(np.uint8))


# ---------- the body and its shapes ----------
S = B["states"]
base = S[0]
bn = Bin()
bn.add("base", base.astype(np.float32))
shapes = {}
for i, sid in enumerate(SIDS):
    if i == 0 or sid in DROP:
        continue
    d = S[i] - base
    rel = W.MACRO_STATES.get(sid, {}).get("_rel")
    if rel:
        d = S[i] - S[SIDS.index(rel)]
    mag = np.abs(d).max(1)
    nz = np.nonzero(mag > 2e-4)[0]
    sc = float(np.abs(d[nz]).max()) / 127 if len(nz) else 1.0
    bn.add("s_" + sid + "_i", nz.astype(np.uint16))
    bn.add("s_" + sid + "_d", np.clip(np.round(d[nz] / sc), -127, 127).astype(np.int8))
    J = B["joints"][i] - (B["joints"][SIDS.index(rel)] if rel else B["joints"][0])
    shapes[sid] = {"scale": sc, "n": int(len(nz)), "joints": np.round(J[:, 0], 5).tolist()}
    print("shape", sid, len(nz), round(sc * 127, 4))
nc, nt = put_mesh(bn, B["tris"], B["uvs"])
put_weights(bn, B["bidx"][:13380], B["bw"][:13380])
body = {"bin": bn.save(os.path.join(DST, "body.bin")), "corners": nc, "tris": nt}
print("body", nc, nt, os.path.getsize(os.path.join(DST, "body.bin")))


def open_img(src):
    """a picture; ones Pillow can't read (a few packs' PNGs) through ffmpeg"""
    try:
        im = Image.open(src)
        im.load()
        return im
    except Exception:
        import subprocess, tempfile
        tmp = tempfile.mktemp(suffix=".png")
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", src, tmp], check=True)
        return Image.open(tmp)


def save_tex(src, name, size, tint=False, alpha=False, uvs=None):
    """a piece's picture at size px; tint: stored as its shading alone (linear data)"""
    im = open_img(src)
    has_a = im.mode in ("RGBA", "LA", "P") and alpha
    im = im.convert("RGBA" if has_a else "RGB")
    if max(im.size) > size:
        im = im.resize((size, size), Image.LANCZOS)
    a = np.asarray(im, float) / 255
    if tint:
        rgb = a[..., :3]
        L = rgb @ np.array([0.299, 0.587, 0.114])
        al = a[..., 3] if has_a else np.ones(L.shape)
        if uvs is not None:
            # the cloth's own brightness: the median where the piece's corners and triangle middles fall
            # (a picture's unused area can be anything: the hoodie's is white round near-black cloth)
            q = np.concatenate([uvs.reshape(-1, 2), uvs.mean(axis=1)])
            h, w = L.shape
            xs = np.clip((q[:, 0] % 1) * w, 0, w - 1).astype(int)
            ys = np.clip((1 - q[:, 1] % 1) * h, 0, h - 1).astype(int)
            m = float(np.median(L[ys, xs]))
        else:
            m = L[al > 0.5].mean() if (al > 0.5).any() else L.mean()
        k = np.clip(L / max(m, 0.04), 0, 1.98) / 2
        g = np.dstack([k, k, k] + ([al] if has_a else []))
        im = Image.fromarray((g * 255 + 0.5).astype(np.uint8), "RGBA" if has_a else "RGB")
    out = os.path.join(DST, "tex", name + ".webp")
    im.save(out, quality=84 if not tint else 88, method=6, lossless=False, exact=has_a)
    return "tex/" + name + ".webp"


# ---------- the pieces ----------
by_piece = {}
for h in W.HAIR:
    by_piece["hair_" + h["id"]] = dict(slot="hair", id=h["id"], name=h["name"], tint="#3b2a1e", g=h["g"])
for c in W.CLOTHES:
    by_piece["c_" + c["id"]] = dict(slot=c["slot"], id=c["id"], name=c["name"], tint=c["tint"], g=c["g"],
                                    legs=bool(c.get("covers_legs")))
by_piece["eyes"] = dict(slot="eyes", id="eyes", name="Eyes")
by_piece["brows_m"] = dict(slot="brows", id="brows_m", name="Heavier", tint="#3b2a1e")
by_piece["brows_f"] = dict(slot="brows", id="brows_f", name="Finer", tint="#3b2a1e")
by_piece["lashes"] = dict(slot="lashes", id="lashes", name="Lashes")

pieces = {}
off_world = {}
for pid, pm in meta["pieces"].items():
    if pid not in by_piece:
        continue
    P = np.load(os.path.join(RAW, pid + ".npz"))
    info = dict(by_piece[pid])
    bn = Bin()
    nc, nt = put_mesh(bn, P["tris"], P["uvs"])
    bn.add("ref", P["ref"].astype(np.uint16))
    bn.add("rw", P["rw"].astype(np.float32))
    bn.add("off", P["off"].astype(np.float32))
    put_weights(bn, P["bidx"], P["bw"])
    if len(P["dele"]):
        bn.add("dele", P["dele"].astype(np.uint16))
    info["bin"] = bn.save(os.path.join(DST, pid + ".bin"))
    info.update(corners=nc, tris=nt, points=int(len(P["ref"])), scale=pm["scale"], z=pm["z_depth"])
    tx = pm["tex"]
    tintable = info.get("tint") is not None
    hairy = info["slot"] in ("hair", "brows", "lashes")
    if "diffuse" in tx:
        try:
            open_img(tx["diffuse"])
        except Exception:
            print("unreadable picture", tx["diffuse"])
            tx = {}
    if "diffuse" in tx:
        size = 256 if info["slot"] in ("brows", "lashes", "eyes", "glasses") else 1024 if info["slot"] in ("hair", "top", "outer", "bottom") else 512
        info["alpha"] = hairy or info["slot"] in ("glasses", "eyes")
        info["map"] = save_tex(tx["diffuse"], pid, size, tint=tintable, alpha=info["alpha"], uvs=P["uvs"])
    info["lin"] = tintable
    # how far out from the skin the piece sits round the chest (the hi-vis vest goes over it, js/look.js)
    if info["slot"] in ("top", "outer"):
        ref = P["ref"][:, 0]
        z = base[ref, 2]
        chest = (z > 1.15) & (z < 1.4)
        offn = np.linalg.norm(P["off"], axis=1) * 0.1
        info["thick"] = round(float(np.percentile(offn[chest], 75)) if chest.any() else 0.01, 4)
    lic = pm.get("license") or "CC0"
    info["credit"] = {"asset": os.path.basename(os.path.dirname(pm["mhclo"])), "license": lic, "author": pm.get("author")}
    pieces[pid] = info
    print("piece", pid, nc, nt, os.path.getsize(os.path.join(DST, pid + ".bin")), info.get("thick"))

# ---------- the hi-vis vest: the T-shirt above the belt, without sleeves, painted ----------
T = np.load(os.path.join(RAW, "c_tee.npz"))
co = T["co"]          # fitted at the base, the base mesh's space (metres, z up)
J0 = B["joints"][0]
bone = {n: i for i, n in enumerate(meta["bones"])}
pel = J0[bone["pelvis"], 0, 2]
sh = J0[bone["upperarm_l"], 0]
hem, xa, zv = pel + 0.06, abs(sh[0]) - 0.035, sh[2] - 0.15


def vest_in(X, Y, Z):
    """inside the vest: above the hem, inside the armholes, out of the V at the front of the neck"""
    return (Z > hem) & (np.abs(X) < xa) & ~((Y < 0) & (Z > zv + np.abs(X) * 2.6))


# the triangles with any corner inside; the edge itself is cut by the picture's alpha (smooth, not stepped)
cv = co[T["tris"]]
keep = vest_in(cv[..., 0], cv[..., 1], cv[..., 2]).any(1)
vt, vuv = T["tris"][keep], T["uvs"][keep]
bn = Bin()
nc, nt = put_mesh(bn, vt, vuv)
info = dict(by_piece["c_hivis"])
info["bin"] = bn.save(os.path.join(DST, "c_hivis.bin"))
info.update(corners=nc, tris=nt, of="c_tee", z=60)
# its picture, painted from where each texel sits on the body
N = 1024
img = np.zeros((N, N, 3))
alp = np.zeros((N, N))
fill = np.zeros((N, N), bool)
zb1, zb2 = pel + 0.12, pel + 0.27
xs = abs(sh[0]) * 0.55
rng = np.random.default_rng(3)
noise = rng.normal(0, 1, (N, N))
for k in range(len(vt)):
    uv = vuv[k] * (N - 1)
    uv = np.column_stack([uv[:, 0], (N - 1) - uv[:, 1]])
    wp = co[vt[k]]
    x0, y0 = np.maximum(np.floor(uv.min(0)).astype(int) - 1, 0)
    x1, y1 = np.minimum(np.ceil(uv.max(0)).astype(int) + 1, N - 1)
    xx, yy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
    a, b, c = uv
    d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    if abs(d) < 1e-9:
        continue
    l1 = ((b[1] - c[1]) * (xx - c[0]) + (c[0] - b[0]) * (yy - c[1])) / d
    l2 = ((c[1] - a[1]) * (xx - c[0]) + (a[0] - c[0]) * (yy - c[1])) / d
    l3 = 1 - l1 - l2
    m = (l1 > -0.04) & (l2 > -0.04) & (l3 > -0.04)
    if not m.any():
        continue
    p = l1[..., None] * wp[0] + l2[..., None] * wp[1] + l3[..., None] * wp[2]
    X, Y, Z = p[..., 0], p[..., 1], p[..., 2]
    band = (np.abs(Z - zb1) < 0.025) | (np.abs(Z - zb2) < 0.025) | ((np.abs(np.abs(X) - xs) < 0.025) & (Z > zb2 - 0.02))
    zip_ = (np.abs(X) < 0.006) & (Y < 0)
    col = np.empty(p.shape)
    col[:] = (0.80, 0.93, 0.12)
    col[band] = (0.88, 0.89, 0.87)
    col[zip_] = (0.18, 0.19, 0.18)
    g = np.clip((zb1 + 0.05 - Z) * 1.5, 0, 0.1)
    col *= (1 - g)[..., None]
    img[yy[m], xx[m]] = col[m]
    alp[yy[m], xx[m]] = vest_in(X, Y, Z)[m]
    fill[yy[m], xx[m]] = True
img *= (1 + 0.035 * noise)[..., None]
for _ in range(6):
    acc, cnt = np.zeros_like(img), np.zeros((N, N))
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        acc += np.roll(np.roll(img * fill[..., None], dy, 0), dx, 1)
        cnt += np.roll(np.roll(fill, dy, 0), dx, 1)
    grow = ~fill & (cnt > 0)
    img[grow] = acc[grow] / cnt[grow][:, None]
    fill |= grow
rgba = np.dstack([np.clip(img, 0, 1), alp])
Image.fromarray((rgba * 255).astype(np.uint8), "RGBA").save(os.path.join(DST, "tex", "c_hivis.webp"), quality=84, method=6, exact=True)
info["map"] = "tex/c_hivis.webp"
info["lin"] = False
info["alpha"] = True
info["credit"] = {"asset": "made here from elvs_crude_t-shirt_male", "license": "CC0", "author": None}
pieces["c_hivis"] = info

# ---------- the hard hat: a shell with a ridge and a peak, made round the head at the base ----------
hw = np.zeros(len(B["bidx"]))
hb = bone["head"]
for k in range(4):
    hw += np.where(B["bidx"][:, k] == hb, B["bw"][:, k], 0)
H = base[:13380][hw[:13380] > 0.9]
hx = (H[:, 0].max() - H[:, 0].min()) / 2
hy = (H[:, 1].max() - H[:, 1].min()) / 2
hc = np.array([(H[:, 0].max() + H[:, 0].min()) / 2, (H[:, 1].max() + H[:, 1].min()) / 2, H[:, 2].max()])
R, Sg = 40, 14
ax_, ay_, az_ = hx + 0.022, hy + 0.024, 0.12
rim_z = hc[2] + 0.045 - az_
pts, rings = [], []
for i in range(Sg + 1):
    ph = (i / Sg) * math.pi / 2
    ring = []
    for j in range(R):
        th = j / R * 2 * math.pi
        sx, sy = math.sin(th), -math.cos(th)
        rr = math.sin(ph)
        x, y = ax_ * rr * sx, ay_ * rr * sy
        z = rim_z + az_ * math.cos(ph) + 0.007 * math.exp(-(x / 0.014) ** 2) * math.cos(ph) ** 0.5
        ring.append(len(pts))
        pts.append((hc[0] + x, hc[1] + y, z))
    rings.append(ring)
for k, (out, dz) in enumerate([(0.012, -0.004), (0.016, -0.008)]):
    ring = []
    for j in range(R):
        th = j / R * 2 * math.pi
        sx, sy = math.sin(th), -math.cos(th)
        fr = max(0.0, math.cos(th)) ** 2.5
        o = out + 0.045 * fr * (k + 1) / 2
        ring.append(len(pts))
        pts.append((hc[0] + (ax_ + o) * sx, hc[1] + (ay_ + o) * sy, rim_z + dz - 0.012 * fr * k))
    rings.append(ring)
top = len(pts)
pts.append((hc[0], hc[1], rim_z + az_ + 0.007))
tri = []
for j in range(R):
    tri.append((top, rings[1][(j + 1) % R], rings[1][j]))
for i in range(1, len(rings) - 1):
    for j in range(R):
        a, b = rings[i][j], rings[i][(j + 1) % R]
        c, d = rings[i + 1][(j + 1) % R], rings[i + 1][j]
        tri += [(a, c, d), (a, b, c)]
pts = np.array(pts, np.float32)
tri = np.array(tri, np.int32)
# the triangles' winding: outward from the head's middle
cen = hc - np.array([0, 0, 0.06])
fc = pts[tri].mean(1)
nrm = np.cross(pts[tri[:, 1]] - pts[tri[:, 0]], pts[tri[:, 2]] - pts[tri[:, 0]])
flip = (nrm * (fc - cen)).sum(1) < 0
tri[flip] = tri[flip][:, ::-1]
bn = Bin()
bn.add("pos", pts)
bn.add("tri", tri.astype(np.uint16))
info = dict(by_piece["c_hardhat"])
info["bin"] = bn.save(os.path.join(DST, "c_hardhat.bin"))
info.update(points=len(pts), tris=len(tri), rigid="head", rim=float(rim_z), hc=hc.round(5).tolist(), hx=float(hx), hy=float(hy))
info["credit"] = {"asset": "made here", "license": "CC0", "author": None}
pieces["c_hardhat"] = info

# ---------- skins and eyes ----------
skins = []
for s in W.SKINS:
    d = os.path.join(MHDATA, "skins", s["skin"])
    mat = [f for f in os.listdir(d) if f.endswith(".mhmat")][0]
    tex = None
    for line in open(os.path.join(d, mat), encoding="utf8", errors="ignore"):
        w = line.split()
        if len(w) > 1 and w[0] == "diffuseTexture":
            tex = os.path.join(d, os.path.basename(w[1]))
    e = {k: s[k] for k in ("id", "name", "g") if k in s}
    e.update(tone=s.get("tone"), age=s.get("age"), map=save_tex(tex, "skin_" + s["id"], 1024))
    skins.append(e)
eyes = []
for e in W.EYES:
    eyes.append({"id": e, "map": save_tex(os.path.join(MHDATA, "eyes", "materials", e + "_eye.png"), "eye_" + e, 512, alpha=True)})

# the skeleton's rest frames (base mesh space, z up) and parents
out = {"format": "corley-player/1", "bones": meta["bones"], "parents": meta["parents"],
       "rest": [np.array(meta["rest"][b], float)[:3].round(6).tolist() for b in meta["bones"]],
       "body": body, "shapes": shapes, "pieces": pieces, "skins": skins, "eyes": eyes}
json.dump(out, open(os.path.join(DST, "player.json"), "w"), separators=(",", ":"))
tot = sum(os.path.getsize(os.path.join(DST, f)) for f in os.listdir(DST) if os.path.isfile(os.path.join(DST, f)))
tot += sum(os.path.getsize(os.path.join(DST, "tex", f)) for f in os.listdir(os.path.join(DST, "tex")))
print("WROTE", DST, round(tot / 1e6, 2), "MB")
