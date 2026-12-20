"""Cinema 4D 2027 · Importer un pack GL / Import a GL pack."""
from pathlib import Path
import c4d
import maxon


def main(selection=None, document=None):
    selection = selection or c4d.storage.LoadDialog(title="Choisir / Select *_BaseColor.png")
    if not selection:
        return
    base = Path(selection)
    stem = base.name.removesuffix("_BaseColor.png")
    channels = {"BaseColor": "base_color", "Roughness": "refl_roughness",
                "Metallic": "metalness", "Normal_GL": "bump_input"}
    paths = {k: base.with_name(f"{stem}_{k}.png") for k in channels}
    if not all(p.is_file() for p in paths.values()):
        raise ValueError("Pack GL incomplet / Incomplete GL pack")
    mat = c4d.BaseMaterial(c4d.Mmaterial)
    mat.SetName(stem)
    rs = "com.redshift3d.redshift4c4d."
    core = rs + "nodes.core."
    graph = mat.GetNodeMaterialReference().CreateEmptyGraph(maxon.Id(rs + "class.nodespace"))

    def node(asset):
        return graph.AddChild(maxon.Id(), maxon.Id(asset))

    with graph.BeginTransaction() as transaction:
        output = node(rs + "node.output")
        shader = node(core + "standardmaterial")
        shader.GetOutputs().FindChild(core + "standardmaterial.outcolor").Connect(
            output.GetInputs().FindChild(rs + "node.output.surface"))
        for key, port in channels.items():
            tex = node(core + "texturesampler")
            file = tex.GetInputs().FindChild(core + "texturesampler.tex0")
            file.FindChild("path").SetPortValue(maxon.Url(str(paths[key])))
            if key != "BaseColor":
                file.FindChild("colorspace").SetPortValue("Raw")
            color = tex.GetOutputs().FindChild(core + "texturesampler.outcolor")
            if key == "Normal_GL":
                bump = node(core + "bumpmap")
                bump.GetInputs().FindChild(core + "bumpmap.inputtype").SetPortValue(1)
                color.Connect(bump.GetInputs().FindChild(core + "bumpmap.input"))
                color = bump.GetOutputs().FindChild(core + "bumpmap.out")
            color.Connect(shader.GetInputs().FindChild(core + "standardmaterial." + port))
        transaction.Commit()
    doc = document if document is not None else c4d.documents.GetActiveDocument()
    doc.InsertMaterial(mat)
    if document is None:
        c4d.EventAdd()
    return mat


if __name__ == "__main__":
    main()
