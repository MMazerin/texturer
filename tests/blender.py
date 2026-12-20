import sys
import shutil
import bpy
from pathlib import Path
root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root / "integrations"))
sys.dont_write_bytecode=True
import texturer_blender as api
api.register()
qa=root/".qa"
for channel in ("BaseColor","Roughness","Metallic","Normal_GL"):
    dst=channel.replace("_GL","_DX")
    shutil.copyfile(qa/f"Texturer_{channel}.png",qa/f"Test_{dst}.png")
for name in ("Test","Texturer"):
    result=bpy.ops.import_scene.texturer_pbr(filepath=str(qa/f"{name}_BaseColor.png"))
    assert 'FINISHED' in result
    mat=bpy.context.object.data.materials[-1]
    bsdf=next(n for n in mat.node_tree.nodes if n.type=="BSDF_PRINCIPLED")
    assert all(bsdf.inputs[k].is_linked for k in ("Base Color","Normal","Roughness","Metallic"))
    assert any(n.type=="MATH" for n in mat.node_tree.nodes)==(name=="Test")
    print("TEXTURER_BLENDER_OK",mat.name)
api.unregister()
