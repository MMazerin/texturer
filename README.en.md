<img src="src/mm.png" width="92" alt="mm.">

# Texturer 1.0.0

[Français](README.md) · [English](README.en.md) | [Windows installer](https://github.com/MMazerin/texturer/releases/latest/download/Texturer-Setup.exe) | [Windows x64](https://github.com/MMazerin/texturer/releases/latest/download/Texturer.exe) · [HTML](https://github.com/MMazerin/texturer/releases/latest/download/Texturer.html)

Create PBR materials and bake mesh detail locally. Switch between FR and EN in the header. Your choice is saved. Run the unsigned Windows app with WebView2 x64 or download the standalone HTML for a recent desktop browser with JavaScript, workers and WebGL 2. Both share the same engine. Windows adds native menus and file dialogs.

![Texturer preview with a rust layer and a procedural mask](docs/studio-en.png)

## 1.0 guide

**Windows** — Use Texturer-Setup.exe to install in `%LOCALAPPDATA%\Programs\mm.Texturer` and create a Start menu shortcut. Close Texturer and run a newer installer to update. The Updates menu opens GitHub on demand. To uninstall, remove the shortcut and installation directory. Local data stays in `%LOCALAPPDATA%\mm.Texturer`. Texturer.exe also runs without installation. Windows may warn that the binaries are unsigned.

**Illustrated exercise** — Keep the terrazzo sample. Select Rust on the right, then + Effect. Choose Periodic noise as the mask and adjust Tiling, Mask threshold and Mask contrast. Raising the threshold reduces coverage. Enable AO to control the weathering layer’s occlusion. Adjust Exposure and Saturation to grade its color. Paint on the mesh with the 3D brush and remove coverage with the eraser. Undo history covers layers.

**Preview and shortcuts** — Open ⚙ to adjust lights, HDRI rotation and preview parallax. V, F, B, E, H, C and R control 3D view, 2D map, brush, eraser, home, comparison and rendering. Assigning an occupied letter swaps the bindings. On wide screens, ◫ floats panels inside the window. Drag the handle, resize at the corner and double-click the handle to dock. Preferences are stored locally. **Recover** opens the latest autosave and **Shift + click** restores the previous one. Also save a portable project before closing.

**Batch projection** — In Meshes → Advanced baking, select options and Export all UDIM tiles. Triangles crossing boundaries contribute to each intersected cell. The standard grid covers 1001–1999. Each map follows the pattern `Floor_Normal_GL.1001.png`. See udim.json for per-tile hits. All tiles share settings and layers. Accumulated PNG data is limited to 512 MiB. The supplied importers target standard packs. 4× anti-aliasing works up to 2048² output and computes four samples per pixel. Statistics then count samples. Lower resolution or disable this option for 4K and 8K.

**Precision** — Open also accepts TIFF, TGA and EXR. Under Files choose the format and Export map for the current selection. ZIPs stay in PNG. Regular color and data maps use 8 bits per channel. EXR 32 stores normalized values without color conversion or additional precision. RGBA EXR output is limited to 4096². Material EXR input is clipped to 0–1 at 8 bits, unlike HDRI lighting. A square non-interlaced 16-bit grayscale PNG named `Floor_Height16.png` retains precision at matching resolution. For height use 16-bit PNG or TIFF, or 32-bit single-channel EXR. TGA remains 8-bit.

**Native Windows conversion** — Height → Normal computes a periodic normal from PNG or TIFF height using a multithreaded C++ kernel at strength 2. Choose a new output file. Commands `Texturer.exe --normal-gl Height16.png Normal_GL.png` and `Texturer.exe --normal-dx Height16.png Normal_DX.png` use the same kernel. The rest of the studio uses WebView2, workers and WebGL 2.

## First material

1. Rotate the sample cube, move the light and adjust roughness. Press Ctrl+O or drop an image. Center crop preserves proportions, while stretch keeps the whole frame. Try wood, metal, fabric, marble, concrete or bricks.
2. Inspect normals with a 4 × 4 preview. Preview repeats never affect files. **XY tiling and offset** applies copies, offsets and mirrors per axis to exported image maps. Try X = 4, Y = 1 with seam Y disabled for a horizontal trim. Compare blend and adaptive cuts.
3. Drop a PBR set with BaseColor, Normal_GL or Normal_DX, Roughness, Metallic, AO, ORM and Height suffixes. See the 16-bit height workflow above.
4. Add a named layer with a color or image. Set opacity, repeat and blend mode. Normal, Multiply, Screen and Overlay affect encoded colors. Texture alpha also weights other channels. Paint masks in 2D or 3D, combine wear, grime, rust and dust, group layers, isolate and undo. Compare filters with the original, load an HDRI and inspect displacement before capturing a presentation.
5. The local experimental networks were trained on synthetic patterns. Check estimated relief and lighting against real photos. Color clustering and hole filling use heuristics. Verify the LED filter, physical scale and memory estimates on camera and hardware.
6. PNG saves the selected map. Export the ZIP for the selected profile and settings.json. Specify a filename prefix. Settings recall basic parameters. Save a portable .texturer project for sources and layers. Local library and recovery depend on browser storage, profile and path. Keep independent backups. Batch processing applies the stack sequentially and limits accumulated PNG data to 512 MiB.

## Mesh workflow

Open an OBJ, FBX, GLB or glTF with its .bin. For more than 64 MiB use the in-app button or drag and drop. Model export uses flattened OBJ and MTL. Source MTL, FBX materials and animation are not carried over.

For baking, select both _low and _high in the same coordinate system and scale. Prefer triangulated meshes with explicit normals. Supply non-overlapping target UVs and source UVs for color transfer. Inspect one UDIM tile before batch export. UV repair replaces the layout with separate triangles. Keep the original.

Start at 256 or 512. Front and back distances use percentages of the target bounding box diagonal. Rays travel against interpolated normals and keep the first double-sided hit. Adjust the cage or match names to isolate parts. Inspect red misses and overlaps. The first face wins overlaps. Padding extends valid texels into unused space. Check neighboring parts manually.

Target tangents use MikkTSpace. GPU projection can fall back to CPU. Geometric AO runs on CPU and zero rays produce white. Extra maps include approximate thickness, bent normal, position, world normal and ID. Object normals use imported coordinates oriented toward the incoming ray. Geometric height is centered on 0.5. Multiply twice the normalized height minus one by the larger projection distance to recover model units.

Try the medallion example at 0.7 image grain. Hybrid mode reorients detail over projected normals and retains the shape map. Grain repeat uses target UVs. HD color takes precedence, metallic follows the mesh slider and height remains geometric.

## 4K and 8K

Choose the resolution and explicitly compute before exporting. Large maps are encoded one at a time with 1K previews. Use 2D and 1:1 to pan across full resolution. Ten RGBA buffers alone use 640 MiB at 4K and 2.5 GiB at 8K. Reduce resolution if needed. Height16 is grayscale 16-bit PNG. Other PNGs use 8 bits per channel. Read BaseColor as sRGB and data maps as linear. ORM stores AO, roughness and metallic in RGB order. Use OpenGL +Y for Blender and DirectX −Y for Unreal. Avoid double green inversion.

## Integrations

Extract each pack separately with one normal variant. Select the BaseColor PNG.

- [Blender 5.3.1](integrations/texturer_blender.py) — Run in the text editor or install as a legacy add-on. File → Import → Texturer PBR adds a material slot on the active mesh without reassigning faces. DX green is inverted and AO stays disconnected.
- [Unreal Editor 5.9](integrations/texturer_unreal.py) — Enable Python Editor Script Plugin and adapt both paths below. Creates and saves assets under /Game/Texturer without scene assignment. Connects AO, roughness and metallic and flips green for GL. Graph creation tested offscreen without saving. Verify persistence and rendering separately.
- [Cinema 4D 2027 and Redshift](integrations/texturer_redshift.py) — Run in Script Manager with a GL pack and separate channels. Material creation tested in an in-memory document in Cinema 4D 2027.1.1. Rendering and reopening still need testing. For Pixotope use DX and ORM off air. Import tested off air in Pixotope 26.2.1 (Unreal 5.7.4) using the Performance sample. The Unreal importer uses Interchange directly when the engine path contains “Pixotope”. For renamed installations, pass `direct=True` to `import_material`. The standard AssetTools path triggered a Slate error in commandlet mode. Both GL and DX packs with ORM were tested without saving. Broadcast output was not evaluated.

```python
import runpy
module = runpy.run_path("D:/Outils/texturer_unreal.py")
module["import_material"]("D:/Materiaux/Pierre_BaseColor.png")
```

To reproduce both exports, run `node tests/profiles.js` after installing Chromium. It checks ZIP entries and extracts the required files to .qa/Redshift and .qa/Pixotope. Then run tests/redshift.py in Cinema 4D and tests/unreal.py in the Python-enabled editor after check:studio. Neither host test saves the material.

## Local MCP

After npm ci, adapt the paths in your stdio client. Use an existing dedicated directory. The texture tool accepts square PNGs at 256, 512, 1024 or 2048 pixels or generates a pattern. project_obj accepts two OBJs. Use simple filenames up to 16 MiB per file. Each run creates a new folder. No automatic registration.

```json
{"mcpServers":{"texturer":{"command":"node","args":["D:/texturer/mcp/server.mjs","D:/Textures"]}}}
```

## Development

Tested with Node 26.15.1. Run npm ci, npm test, npm run build, npx playwright install chromium, npm run check, npm run check:4k, npm run check:8k and npm run check:mcp. CHROME_BIN can point to an existing Chromium. Run Blender with --factory-startup --background --python tests/fixtures.py before npm run check:studio and npm run check:pro. Host tests use tests/blender.py and tests/unreal.py with Python and rendering enabled. Run npm run check:release, node tests/recovery.js and node tests/dense.js for additional checks. With Visual Studio 2022 x64 C++ tools and .NET Framework 4.8, run desktop/build.ps1 after building HTML for .qa/Texturer.exe. Rebuild after editing src. Bundled notices include Three.js, three-mesh-bvh, fflate and MikkTSpace. No SBSAR generation. See the [technical study and sources](study.en.md).
