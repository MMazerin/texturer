"""Blender add-on. Pick the BaseColor PNG in an extracted Texturer pack."""
bl_info = {"name": "Texturer PBR", "author": "Texturer", "version": (0, 3, 0),
           "blender": (5, 0, 0), "category": "Import-Export",
           "location": "File > Import > Texturer PBR"}

from pathlib import Path
import bpy
from bpy_extras.io_utils import ImportHelper


def build_material(path):
    base = Path(path)
    if not base.name.endswith("_BaseColor.png"):
        raise ValueError("Choisir le fichier *_BaseColor.png du pack extrait / Select *_BaseColor.png from the extracted pack")
    prefix = base.name[:-len("_BaseColor.png")]

    def image_path(channel):
        return base.with_name(f"{prefix}_{channel}.png")

    normals = [c for c in ("Normal_GL", "Normal_DX") if image_path(c).is_file()]
    if len(normals) != 1:
        raise ValueError("Conserver une seule normale GL ou DX dans le dossier / Keep one GL or DX normal map in the folder")
    orm = image_path("ORM").is_file()
    required = ["BaseColor", normals[0]] + (["ORM"] if orm else ["Roughness", "Metallic"])
    if not all(image_path(k).is_file() for k in required):
        raise ValueError("Pack incomplet / Incomplete pack")
    mat = bpy.data.materials.new(prefix)
    mat.use_nodes = True
    tree = mat.node_tree
    bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    link = tree.links.new

    def node(kind, x, y):
        obj = tree.nodes.new(kind)
        obj.location = (bsdf.location.x + x, bsdf.location.y + y)
        return obj

    def tex(channel, x, y):
        obj = node("ShaderNodeTexImage", x, y)
        obj.image = bpy.data.images.load(str(image_path(channel)), check_existing=False)
        obj.image.colorspace_settings.name = "sRGB" if channel == "BaseColor" else "Non-Color"
        obj.label = channel
        return obj.outputs["Color"]

    link(tex("BaseColor", -550, 280), bsdf.inputs["Base Color"])
    if orm:
        split = node("ShaderNodeSeparateColor", -320, -60)
        link(tex("ORM", -680, -60), split.inputs[0])
        link(split.outputs[1], bsdf.inputs["Roughness"])
        link(split.outputs[2], bsdf.inputs["Metallic"])
    else:
        for i, channel in enumerate(("Roughness", "Metallic")):
            link(tex(channel, -600, -50 - 300*i), bsdf.inputs[channel])
    normal = tex(normals[0], -1200, -690)
    if normals[0].endswith("DX"):
        split = node("ShaderNodeSeparateColor", -870, -670)
        inv = node("ShaderNodeMath", -670, -830)
        inv.operation = "SUBTRACT"
        inv.inputs[0].default_value = 1.0
        join = node("ShaderNodeCombineColor", -460, -670)
        link(normal, split.inputs[0])
        link(split.outputs[1], inv.inputs[1])
        link(split.outputs[0], join.inputs[0])
        link(inv.outputs[0], join.inputs[1])
        link(split.outputs[2], join.inputs[2])
        normal = join.outputs[0]
    normal_map = node("ShaderNodeNormalMap", -240, -650)
    link(normal, normal_map.inputs["Color"])
    link(normal_map.outputs[0], bsdf.inputs["Normal"])
    mat.use_fake_user = True
    return mat


class TEXTURER_OT_import(bpy.types.Operator, ImportHelper):
    bl_idname = "import_scene.texturer_pbr"
    bl_label = "Importer une matière Texturer / Import Texturer material"
    bl_options = {'REGISTER', 'UNDO'}
    filename_ext = ".png"
    filter_glob: bpy.props.StringProperty(default="*_BaseColor.png", options={'HIDDEN'})

    def execute(self, context):
        try:
            mat = build_material(self.filepath)
            obj = context.active_object
            if obj and obj.type == "MESH" and obj.data.is_editable:
                obj.data.materials.append(mat)
            self.report({'INFO'}, f"Matériau créé / Material created · {mat.name}")
            return {'FINISHED'}
        except Exception as exc:
            self.report({'ERROR'}, str(exc))
            return {'CANCELLED'}


def menu(self, context):
    self.layout.operator(TEXTURER_OT_import.bl_idname, text="Texturer PBR (BaseColor.png)")


def register():
    bpy.utils.register_class(TEXTURER_OT_import)
    bpy.types.TOPBAR_MT_file_import.append(menu)


def unregister():
    bpy.types.TOPBAR_MT_file_import.remove(menu)
    bpy.utils.unregister_class(TEXTURER_OT_import)


if __name__ == "__main__":
    register()
