"""Build real-time GLB copies. Original files are never modified."""
import io
import json
import os
import struct
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "models")
DST = os.path.join(ROOT, "models", "runtime")
os.makedirs(DST, exist_ok=True)

JOBS = [
    ("floral toilet 3d model.glb", "toilet.glb", "toilet"),
    ("lavender resin sink 3d model.glb", "sink.glb", "sink"),
    ("rainbow shower head 3d model.glb", "shower.glb", "shower"),
    ("mermaid mirror 3d model.glb", "mirror.glb", "mirror"),
    ("flower bed 3d model.glb", "bed.glb", "bed"),
    ("transparent office 3d model.glb", "desk.glb", "desk"),
    ("pearl pillow 3d model.glb", "pillow.glb", "pillow"),
    ("glass hammer 3d model.glb", "hammer.glb", "hammer"),
    ("miniature room 3d model.glb", "miniature-room.glb", "questionRoom"),
]

DTYPE = {
    5120: np.int8,
    5121: np.uint8,
    5122: np.int16,
    5123: np.uint16,
    5125: np.uint32,
    5126: np.float32,
}
NCOMP = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


def read_glb(path):
    with open(path, "rb") as f:
        magic, version, length = struct.unpack("<4sII", f.read(12))
        if magic != b"glTF":
            raise RuntimeError(path)
        clen, ctype = struct.unpack("<I4s", f.read(8))
        js = json.loads(f.read(clen))
        blen, btype = struct.unpack("<I4s", f.read(8))
        blob = f.read(blen)
    return js, blob


def accessor(js, blob, index):
    acc = js["accessors"][index]
    bv = js["bufferViews"][acc["bufferView"]]
    dtype = DTYPE[acc["componentType"]]
    ncomp = NCOMP[acc["type"]]
    start = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    count = acc["count"]
    item = np.dtype(dtype).itemsize * ncomp
    buf = blob[start:start + count * item]
    arr = np.frombuffer(buf, dtype=dtype)
    if ncomp == 1:
        return np.array(arr, copy=True)
    return np.array(arr.reshape(count, ncomp), copy=True)


def image_bytes(js, blob, index):
    img = js["images"][index]
    bv = js["bufferViews"][img["bufferView"]]
    start = bv.get("byteOffset", 0)
    return blob[start:start + bv["byteLength"]], img.get("mimeType", "image/jpeg")


def resize_image(data):
    im = Image.open(io.BytesIO(data))
    im = im.convert("RGB")
    im.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
    out = io.BytesIO()
    im.save(out, format="JPEG", quality=82, optimize=True)
    return out.getvalue()


def pad4(b):
    return b + b"\x00" * ((4 - (len(b) % 4)) % 4)


def simplify(pos, uv, idx, target_tris=16000, image_bytes=None):
    if idx.size % 3 != 0:
        idx = idx[: idx.size - (idx.size % 3)]
    tri = idx.reshape(-1, 3).astype(np.int64, copy=False)
    if len(tri) > 1500000:
        stride = int(np.ceil(len(tri) / 1500000))
        tri = tri[::stride]
    bmin = pos.min(axis=0)
    extent = np.maximum(pos.max(axis=0) - bmin, 1e-6)
    cell = float(np.max(extent) / 100.0)
    chosen = None
    for attempt in range(7):
        q = np.floor((pos - bmin) / cell).astype(np.int32)
        key = (
            q[:, 0].astype(np.int64) * 73856093
            + q[:, 1].astype(np.int64) * 19349663
            + q[:, 2].astype(np.int64) * 83492791
        )
        uniq, inv = np.unique(key, return_inverse=True)
        mapped = inv[tri]
        keep = (mapped[:, 0] != mapped[:, 1]) & (mapped[:, 1] != mapped[:, 2]) & (mapped[:, 0] != mapped[:, 2])
        mapped = mapped[keep]
        pack = (mapped[:, 0].astype(np.int64) << 42) | (mapped[:, 1].astype(np.int64) << 21) | mapped[:, 2].astype(np.int64)
        _, first = np.unique(pack, return_index=True)
        mapped = mapped[np.sort(first)]
        print(f"    cell={cell:.5f} clusters={len(uniq)} tris={len(mapped)}", flush=True)
        chosen = (uniq, inv, mapped, cell)
        if len(mapped) <= target_tris:
            break
        cell *= max(1.2, (len(mapped) / float(target_tris)) ** 0.5)
    uniq, inv, mapped, cell = chosen
    counts = np.bincount(inv).astype(np.float64)
    acc_pos = np.zeros((len(uniq), 3), np.float64)
    np.add.at(acc_pos, inv, pos)
    acc_pos /= counts[:, None]
    acc_uv = None
    if uv is not None:
        dist = np.linalg.norm(pos - acc_pos[inv], axis=1)
        order = np.lexsort((dist, inv))
        first = np.empty(len(order), dtype=bool)
        first[0] = True
        first[1:] = inv[order][1:] != inv[order][:-1]
        acc_uv = uv[order[first]]
    used = np.unique(mapped.reshape(-1))
    remap = -np.ones(len(uniq), np.int64)
    remap[used] = np.arange(len(used))
    final_pos = acc_pos[used].astype(np.float32)
    final_uv = acc_uv[used].astype(np.float32) if acc_uv is not None else None
    final_tri = remap[mapped].astype(np.uint32)
    v0 = final_pos[final_tri[:, 0]]
    v1 = final_pos[final_tri[:, 1]]
    v2 = final_pos[final_tri[:, 2]]
    fn = np.cross(v1 - v0, v2 - v0)
    normals = np.zeros_like(final_pos, dtype=np.float64)
    np.add.at(normals, final_tri[:, 0], fn)
    np.add.at(normals, final_tri[:, 1], fn)
    np.add.at(normals, final_tri[:, 2], fn)
    lens = np.linalg.norm(normals, axis=1, keepdims=True)
    normals = (normals / np.maximum(lens, 1e-8)).astype(np.float32)
    colors = None
    if image_bytes is not None and uv is not None:
        sampled = sample_colors(image_bytes, uv)
        acc = np.zeros((len(uniq), 3), np.float64)
        np.add.at(acc, inv, sampled)
        acc /= counts[:, None]
        colors = acc[used].astype(np.float32)
    return final_pos, normals, final_uv, final_tri, colors


def sample_colors(jpeg_bytes, uvs):
    image = Image.open(io.BytesIO(jpeg_bytes)).convert("RGB")
    image.thumbnail((512, 512), Image.Resampling.BOX)
    arr = np.asarray(image)
    height, width = arr.shape[:2]
    x = np.clip(np.floor(np.mod(uvs[:, 0], 1) * width).astype(np.int32), 0, width - 1)
    y = np.clip(np.floor((1.0 - np.mod(uvs[:, 1], 1)) * height).astype(np.int32), 0, height - 1)
    color = arr[y, x].astype(np.float32) / 255.0
    return np.where(color <= 0.04045, color / 12.92, ((color + 0.055) / 1.055) ** 2.4).astype(np.float32)


def write_glb(path, pos, nrm, tri, colors=None):
    blob = b""
    views = []
    accessors = []

    def add_view(data, target):
        nonlocal blob
        if len(blob) % 4:
            blob += b"\x00" * (4 - len(blob) % 4)
        offset = len(blob)
        blob += data
        views.append({"buffer": 0, "byteOffset": offset, "byteLength": len(data), "target": target})
        return len(views) - 1

    def add_acc(view, count, ctype, typ, minv=None, maxv=None):
        acc = {"bufferView": view, "componentType": ctype, "count": count, "type": typ}
        if minv is not None:
            acc["min"] = minv
            acc["max"] = maxv
        accessors.append(acc)
        return len(accessors) - 1

    pos_view = add_view(np.ascontiguousarray(pos).tobytes(), 34962)
    add_acc(pos_view, len(pos), 5126, "VEC3", pos.min(0).tolist(), pos.max(0).tolist())
    nrm_view = add_view(np.ascontiguousarray(nrm).tobytes(), 34962)
    add_acc(nrm_view, len(nrm), 5126, "VEC3")
    attrs = {"POSITION": 0, "NORMAL": 1}
    if colors is not None:
        color_view = add_view(np.ascontiguousarray(colors.astype(np.float32)).tobytes(), 34962)
        attrs["COLOR_0"] = add_acc(color_view, len(colors), 5126, "VEC3")
    if len(pos) < 65536:
        idx = tri.astype(np.uint16)
        ctype = 5123
    else:
        idx = tri.astype(np.uint32)
        ctype = 5125
    idx_view = add_view(np.ascontiguousarray(idx).tobytes(), 34963)
    idx_acc = add_acc(idx_view, int(idx.size), ctype, "SCALAR")

    pbr = {"metallicFactor": 0.04, "roughnessFactor": 0.68, "baseColorFactor": [1, 1, 1, 1] if colors is not None else [0.78, 0.82, 0.86, 1]}
    mat = {"doubleSided": True, "pbrMetallicRoughness": pbr}

    gltf = {
        "asset": {"version": "2.0", "generator": "room2room-runtime-decimate"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"name": "runtime", "mesh": 0}],
        "meshes": [{"name": "runtime", "primitives": [{"attributes": attrs, "indices": idx_acc, "material": 0, "mode": 4}]}],
        "materials": [mat],
        "accessors": accessors,
        "bufferViews": views,
        "buffers": [{"byteLength": len(blob)}],
    }
    js = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    js = js + b" " * ((4 - (len(js) % 4)) % 4)
    blob = pad4(blob)
    total = 12 + 8 + len(js) + 8 + len(blob)
    with open(path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, total))
        f.write(struct.pack("<I4s", len(js), b"JSON"))
        f.write(js)
        f.write(struct.pack("<I4s", len(blob), b"BIN\x00"))
        f.write(blob)


FACE = (
    ((1, 0, 0), ((1, 0, 0), (1, 1, 0), (1, 1, 1), (1, 0, 1))),
    ((-1, 0, 0), ((0, 0, 1), (0, 1, 1), (0, 1, 0), (0, 0, 0))),
    ((0, 1, 0), ((0, 1, 1), (1, 1, 1), (1, 1, 0), (0, 1, 0))),
    ((0, -1, 0), ((0, 0, 0), (1, 0, 0), (1, 0, 1), (0, 0, 1))),
    ((0, 0, 1), ((0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1))),
    ((0, 0, -1), ((1, 0, 0), (0, 0, 0), (0, 1, 0), (1, 1, 0))),
)


def voxel_solid(pos, divisions=40):
    if len(pos) > 700000:
        pos = pos[:: int(np.ceil(len(pos) / 700000))]
    bmin = pos.min(axis=0)
    extent = np.maximum(pos.max(axis=0) - bmin, 1e-6)
    cell = float(np.max(extent) / divisions)
    grid = np.clip(np.floor((pos - bmin) / cell).astype(np.int32), 0, divisions)
    seeds = set(map(tuple, np.unique(grid, axis=0).tolist()))
    occupied = set(seeds)
    for x, y, z in seeds:
        occupied.add((x + 1, y, z))
        occupied.add((x - 1, y, z))
        occupied.add((x, y + 1, z))
        occupied.add((x, y - 1, z))
        occupied.add((x, y, z + 1))
        occupied.add((x, y, z - 1))
    verts = []
    norms = []
    tris = []
    step = np.float32(cell)
    for x, y, z in occupied:
        origin = np.array((x, y, z), np.float32) * step + bmin
        for (nx, ny, nz), quad in FACE:
            if (x + nx, y + ny, z + nz) in occupied:
                continue
            base = len(verts)
            normal = (float(nx), float(ny), float(nz))
            for cx, cy, cz in quad:
                verts.append(origin + np.array((cx, cy, cz), np.float32) * step)
                norms.append(normal)
            tris.append((base, base + 1, base + 2))
            tris.append((base, base + 2, base + 3))
    return (
        np.asarray(verts, np.float32),
        np.asarray(norms, np.float32),
        np.asarray(tris, np.uint32),
    )


def main():
    report = []
    for src_name, dst_name, kind in JOBS:
        src = os.path.join(SRC, src_name)
        dst = os.path.join(DST, dst_name)
        print("==", src_name, flush=True)
        js, blob = read_glb(src)
        mesh = js["meshes"][0]
        prim = mesh["primitives"][0]
        attrs = prim["attributes"]
        pos = accessor(js, blob, attrs["POSITION"]).astype(np.float32)
        del blob
        dims = (pos.max(0) - pos.min(0)).tolist()
        out_pos, out_nrm, out_tri = voxel_solid(pos)
        write_glb(dst, out_pos, out_nrm, out_tri, None)
        size = os.path.getsize(dst)
        entry = {
            "original": "models/" + src_name,
            "runtime": "models/runtime/" + dst_name,
            "identifiedAs": kind,
            "originalVertices": int(len(pos)),
            "runtimeVertices": int(len(out_pos)),
            "runtimeTriangles": int(len(out_tri)),
            "dimensions": [round(float(v), 4) for v in dims],
            "meshCount": 1,
            "mergedMesh": True,
            "runtimeMB": round(size / 1024 / 1024, 2),
        }
        report.append(entry)
        print(f"    wrote {dst_name} {entry['runtimeMB']}MB tris={entry['runtimeTriangles']}", flush=True)
        del pos, out_pos, out_nrm, out_tri
    out = os.path.join(ROOT, "asset-inventory.json")
    with open(out, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    print("inventory", out, flush=True)


if __name__ == "__main__":
    main()
