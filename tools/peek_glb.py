import json
import os
import struct

root = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "models", "compressed_model")
for name in sorted(os.listdir(root)):
    path = os.path.join(root, name)
    with open(path, "rb") as f:
        struct.unpack("<4sII", f.read(12))
        clen, _ctype = struct.unpack("<I4s", f.read(8))
        js = json.loads(f.read(clen))
    prim = js["meshes"][0]["primitives"][0]
    pos = js["accessors"][prim["attributes"]["POSITION"]]
    tris = js["accessors"][prim["indices"]]["count"] // 3 if "indices" in prim else 0
    print(name, "verts", pos["count"], "tris", tris, "images", len(js.get("images", [])))
