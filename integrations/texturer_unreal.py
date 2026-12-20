"""Unreal Editor Python. Supply a *_BaseColor.png path from an extracted pack."""
from pathlib import Path
import re
import unreal as ue


def import_material(base_color, save=True, direct=None):
    if direct is None:
        engine = ue.Paths.convert_relative_path_to_full(ue.Paths.engine_dir())
        direct = "pixotope" in engine.lower()
    base = Path(base_color).resolve()
    if not base.name.endswith("_BaseColor.png"):
        raise ValueError("Choisir / Select *_BaseColor.png")
    stem = base.name[:-len("_BaseColor.png")]
    slug = re.sub("[^A-Za-z0-9_]", "_", stem)[:50] or "Material"

    def path(channel):
        return base.with_name(f"{stem}_{channel}.png")

    normals = [k for k in ("Normal_DX", "Normal_GL") if path(k).is_file()]
    if len(normals) != 1:
        raise ValueError("Une seule normale DX ou GL attendue / Expected one DX or GL normal map")
    orm = path("ORM").is_file()
    channels = ["BaseColor", normals[0]] + (["ORM"] if orm else ["Roughness", "Metallic", "AO"])
    if not all(path(c).is_file() for c in channels):
        raise ValueError("Fichiers PBR manquants / Missing PBR files")
    target = "/Game/Texturer/" + slug
    suffix = 1
    while ue.EditorAssetLibrary.does_directory_exist(target):
        target = f"/Game/Texturer/{slug}_{suffix}"
        suffix += 1
    tools = ue.AssetToolsHelpers.get_asset_tools()
    edit = ue.MaterialEditingLibrary
    textures = {}
    for channel in channels:
        if direct:
            manager = ue.InterchangeManager.get_interchange_manager_scripted()
            source = ue.InterchangeManager.create_source_data(path(channel).as_posix())
            params = ue.ImportAssetParameters()
            params.set_editor_property("is_automated", True)
            objects = manager.import_asset(target, source, params) or []
        else:
            task = ue.AssetImportTask()
            for key, value in dict(filename=path(channel).as_posix(), automated=True,
                                   destination_path=target, replace_existing=False, save=False).items():
                task.set_editor_property(key, value)
            tools.import_asset_tasks([task])
            objects = task.get_objects()
        textures_found = [x for x in objects if isinstance(x, ue.Texture2D)]
        if len(textures_found) != 1:
            raise RuntimeError(f"Échec import / Import failed {channel}")
        tex = textures[channel] = textures_found[0]
        normal = channel.startswith("Normal_")
        comp = ue.TextureCompressionSettings
        tex.set_editor_property("compression_settings", comp.TC_NORMALMAP if normal else
                                comp.TC_DEFAULT if channel == "BaseColor" else comp.TC_MASKS)
        tex.set_editor_property("srgb", channel == "BaseColor")
        if normal:
            tex.set_editor_property("flip_green_channel", channel == "Normal_GL")

    material = tools.create_asset("M_" + slug, target, ue.Material, ue.MaterialFactoryNew())
    if not material:
        raise RuntimeError("Création du matériau impossible / Cannot create material")
    props = ue.MaterialProperty
    samplers = ue.MaterialSamplerType
    for i, (channel, tex) in enumerate(textures.items()):
        node = edit.create_material_expression(material, ue.MaterialExpressionTextureSample, -480, i*300)
        node.set_editor_property("texture", tex)
        if channel == "BaseColor":
            sampler = samplers.SAMPLERTYPE_COLOR
            outputs = [("RGB", props.MP_BASE_COLOR)]
        elif channel.startswith("Normal_"):
            sampler = samplers.SAMPLERTYPE_NORMAL
            outputs = [("RGB", props.MP_NORMAL)]
        else:
            sampler = samplers.SAMPLERTYPE_MASKS
            outputs = [("R", props.MP_AMBIENT_OCCLUSION), ("G", props.MP_ROUGHNESS), ("B", props.MP_METALLIC)] if channel == "ORM" else [
                ("R", {"Roughness": props.MP_ROUGHNESS, "Metallic": props.MP_METALLIC, "AO": props.MP_AMBIENT_OCCLUSION}[channel])]
        node.set_editor_property("sampler_type", sampler)
        for pin, prop in outputs:
            if not edit.connect_material_property(node, pin, prop):
                raise RuntimeError(f"Connexion impossible / Cannot connect {channel} {pin}")
    edit.recompile_material(material)
    if save:
        for asset in [*textures.values(), material]:
            if not ue.EditorAssetLibrary.save_loaded_asset(asset, only_if_is_dirty=False):
                raise RuntimeError("Échec sauvegarde / Save failed " + asset.get_name())
    ue.log("Texturer · " + material.get_path_name())
    return material
