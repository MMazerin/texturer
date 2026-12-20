"""Cinema 4D 2027 · Test en mémoire / In-memory test."""
import c4d
import runpy
from pathlib import Path

root = Path(__file__).resolve().parents[1]
load = runpy.run_path(str(root / "integrations/texturer_redshift.py"))["main"]
document = c4d.documents.BaseDocument()
material = load(root / ".qa/Redshift/Texturer_BaseColor.png", document)
assert document.GetFirstMaterial() == material
print("TEXTURER_RS_OK", c4d.GetC4DVersion())
