import sys
import unreal
from pathlib import Path
root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root / "integrations"))
sys.dont_write_bytecode=True
from texturer_unreal import import_material
mat=import_material(root/".qa"/"Texturer_BaseColor.png",save=False)
assert unreal.MaterialEditingLibrary.get_num_material_expressions(mat)==3
unreal.log("TEXTURER_UE_OK")
