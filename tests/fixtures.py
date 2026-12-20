import bpy
from pathlib import Path
out=Path(__file__).resolve().parents[1]/'.qa'
out.mkdir(exist_ok=True)
bpy.ops.mesh.primitive_plane_add()
for fmt,suffix in [('GLB','glb'),('GLTF_SEPARATE','gltf')]:
    bpy.ops.export_scene.gltf(filepath=str(out/('plane.'+suffix)),export_format=fmt,use_selection=True)
bpy.ops.export_scene.fbx(filepath=str(out/'plane.fbx'),use_selection=True,object_types={'MESH'})
