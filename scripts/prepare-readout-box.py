"""Convert supplied binary STL parts to indexed GLB without simplifying triangles.
Usage: python3 scripts/prepare-readout-box.py /path/to/Readout_Box_STLs
Requires numpy. Original STL coordinates are recentered, units remain millimetres.
"""
import sys, json, struct, hashlib
from pathlib import Path
import numpy as np
source = Path(sys.argv[1])
output = Path(__file__).resolve().parents[1] / 'public/assets/readout-box-v2.glb'
blob = bytearray(); views = []; accessors = []; meshes = []; nodes = []; metadata = {}
def array(data, target, component, kind, bounds=False):
    while len(blob) % 4: blob.append(0)
    raw = data.tobytes(); view = len(views)
    views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(raw), target=target)); blob.extend(raw)
    acc = dict(bufferView=view, componentType=component, count=len(data), type=kind)
    if bounds: acc.update(min=data.min(0).tolist(), max=data.max(0).tolist())
    accessors.append(acc); return len(accessors)-1
for name in ['box','lid','latch']:
    path = source / f'Readout_{name}.stl'; raw = path.read_bytes()
    data = np.frombuffer(raw, dtype=np.dtype([('n','<f4',3),('v','<f4',(3,3)),('a','<u2')]), offset=84)
    vertices = data['v'].reshape(-1,3).copy(); center = (vertices.min(0)+vertices.max(0))/2
    vertices -= center
    packed, indices = np.unique(vertices,axis=0,return_inverse=True)
    pos = array(packed[:,:3].astype('<f4'),34962,5126,'VEC3',True)
    ix = array(indices.astype('<u4'),34963,5125,'SCALAR')
    meshes.append(dict(name=name,primitives=[dict(attributes=dict(POSITION=pos),indices=ix)]))
    nodes.append(dict(name=name,mesh=len(meshes)-1))
    metadata[name]=dict(source=path.name,sha256=hashlib.sha256(raw).hexdigest(),sourceCenter_mm=center.tolist(),triangles=len(data))
model=dict(asset=dict(version='2.0',generator='gLOWCOST indexed STL conversion'),scene=0,scenes=[dict(nodes=list(range(3)))],nodes=nodes,meshes=meshes,buffers=[dict(byteLength=len(blob))],bufferViews=views,accessors=accessors,extras=metadata)
js=json.dumps(model,separators=(',',':')).encode(); js+=b' '*((-len(js))%4);blob+=b'\0'*((-len(blob))%4)
output.write_bytes(struct.pack('<III',0x46546c67,2,28+len(js)+len(blob))+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(blob),0x004e4942)+blob)
print(f'{output.name}: {len(output.read_bytes()):,} bytes; all source triangles retained')
