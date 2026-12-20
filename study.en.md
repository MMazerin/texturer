[Français](xNormal-et-Bitmap2Material.md) · [English](study.en.md)

# xNormal and Bitmap2Material in 3D production

Choose the workflow according to the information you have. A detailed mesh supplies shape. A photo supplies appearance under particular lighting. Combine projected form with tiled microdetail when both exist. Keep large features out of the detail normal to avoid doubling relief.

## xNormal

The free Windows utility projects a high-definition surface onto the UV layout of a low-definition mesh. Version 3.19.3c is the documented reference in the linked material. Check the actual binary and redistribution terms before deployment. Free access alone does not establish an open-source license.

1. Freeze transforms consistently, triangulate the target and preserve intended vertex normals. Check UV overlap, gaps and seams. Split UVs at hard edges and leave padding for mipmaps.
2. Load detailed sources under High definition meshes and targets under Low definition meshes. Keep both in the same units. Source UVs matter when transferring a bitmap. Inspect alignment in the viewer.
3. Estimate front and rear distances with the tools, then inspect the cage. A short ray misses high points. Excessive reach can pick up adjacent pieces. Separate ambiguous parts or bake them independently.
4. Start with a low-resolution tangent normal and diagnostics. Inspect bevels, corners and seams under moving light in the destination renderer. Match triangulation, tangent basis and green convention before increasing sampling and resolution.
5. Increase padding for distant views. Bake AO separately and tune spread and distance for the scale. Save settings, exact mesh versions, logs and outputs for repeatable batches. The community Python wrapper and Smithsonian Cook integration below illustrate external automation. Check paths and options against the installed build.

Tangent normals describe local slope. Object normals are useful for directional masks. Height encodes scalar displacement with a chosen range and midpoint. AO describes visibility, bent normals indicate open directions, curvature supports wear masks and color or vertex data can identify regions. Check projection misses before trusting derived masks.

## Bitmap2Material 3

Allegorithmic introduced B2M in 2010. Adobe ended support for standalone B2M. Check existing entitlements and host compatibility for legacy integrations. In Substance 3D Sampler, Image to Material offers the classic B2M approach and an AI Powered approach that estimates relief and roughness while reducing baked lighting. Work at reduced resolution while tuning. A white mark may represent paint, a highlight or a scratch. A single photograph cannot uniquely resolve this ambiguity.

Enable required outputs explicitly. The fifteen outputs are grouped below.

| Workflow | Channels |
|---|---|
| Metal and roughness | Base Color, Metallic, Roughness |
| Specular | Diffuse, Specular, Glossiness |
| Relief | Normal, Detail Normal, Height, Bump, Displacement |
| Masks | Ambient Occlusion, Curvature |
| Effects | Emissive, Opacity |

Photograph square-on under diffuse light with a scale reference. Correct perspective, exposure and white balance. Remove broad shadows and highlights without erasing genuine color variation. Inspect isolated base color. Use a known height or normal where available. Invert Relief changes the shape, while Normal Format controls axis convention. Tune Relief Balance for sharpness and Normal Intensity for strength.

Begin with constant roughness and introduce variation through curves or color selections. Wood, stone, fabric and intact paint generally start at zero metallic. Mask exposed metal separately. Use an external mask where color selection fails. Adjust AO radius, levels and denoising with the understanding that image-derived AO cannot see nearby geometry.

Try Edges Quincunx on irregular plaster or stone, Edges Linear on aligned geometry, Edges Linear X for horizontal trims, Edges Linear Y for vertical strips and Random on directionless granular surfaces. Avoid randomizing text and continuous lines. Refine transition precision and inspect every map on a 4 × 4 grid. Save the original, recipe and variant with identical channel transforms.

## Painted panel in Blender and Unreal

Project large bevels and recesses from geometry. Extract paint grain from a flat photo. Reorient detail normals over baked normals and mask exposed metal around selected edges. Keep AO separate from base color. In Blender use a tangent Normal Map node with non-color input and +Y. In Unreal use −Y and linear ORM with occlusion in red, roughness in green and metallic in blue. Flip green once. Keep base color sRGB. Store height at high precision and record physical scale.

| Symptom | Check |
|---|---|
| Seams move with light | Compare a neutral normal on identical triangles, check vertex normals and tangents |
| Distant halos | Inspect mipmaps and increase island clearance and dilation |
| Lighting reversed on one axis | Illuminate from above and right, check green conversion |
| Every cavity rises | Inspect height polarity |
| Stationary shadows | Inspect base color and repeat lighting removal |
| Obvious repeats | Remove landmarks and introduce macro variation |
| Flicker during tracking | Isolate detail normals and roughness, check filtering and mipmaps |

### Proposed comparison, not performed

Use a one-meter reference with a bevel, recess and adjacent pieces. Compare the same triangulated mesh and cage at equal resolution. Photograph a matte print and an embossed sample to distinguish false relief from actual shape. Compare the classic and learned approaches with Materialize where available. Record time, peak memory, missed pixels, seam visibility and camera motion under identical lighting.

## References

- [xnormal.net · xnormal.net](https://xnormal.net/)
- [smithsonian.github.io · xnormal](https://smithsonian.github.io/dpo-cook/tools/xnormal/)
- [community.chocolatey.org · xnormal](https://community.chocolatey.org/packages/xnormal)
- [polycount.com · p3](https://polycount.com/discussion/50374/xnormal-4-0-features/p3)
- [github.com · xnormal.md](https://github.com/TMHSDigital/Free-Game-Dev-Assets/blob/main/catalog/tools/xnormal.md)
- [www.scribd.com · xNormalHelp](https://www.scribd.com/document/700007487/xNormalHelp)
- [polycount.com · xnormal-which-maps-to-use](https://polycount.com/discussion/175588/xnormal-which-maps-to-use)
- [github.com · MikkTSpace](https://github.com/mmikk/MikkTSpace)
- [dev.epicgames.com · normal-map-creation-guide](https://dev.epicgames.com/documentation/en-us/unreal-engine/normal-map-creation-guide?application_version=4.27)
- [github.com · Python-xNormal](https://github.com/orangeduck/Python-xNormal)
- [smithsonian.github.io · bake-maps](https://smithsonian.github.io/dpo-cook/tasks/bake-maps/)
- [helpx.adobe.com · home.html](https://helpx.adobe.com/substance-3d-b2m/desktop/home.html)
- [www.cgchannel.com · 1000](https://www.cgchannel.com/2015/09/allegorithmic-releases-bitmap2material-3-1/1000/)
- [helpx.adobe.com · substance-3d-b2m.html](https://helpx.adobe.com/substance-3d-b2m/desktop/substance-3d-b2m.html)
- [helpx.adobe.com · b2m-inside-substance-compatible-tools.html](https://helpx.adobe.com/substance-3d-b2m/desktop/b2m-inside-substance-compatible-tools/b2m-inside-substance-compatible-tools.html)
- [experienceleague.adobe.com · image-to-material](https://experienceleague.adobe.com/en/docs/substance-3d-sampler/using/filters/tools/image-to-material)
- [www.adobe.com · image-to-material](https://www.adobe.com/learn/substance-3d-sampler/web/image-to-material)
- [helpx.adobe.com · outputs.html](https://helpx.adobe.com/substance-3d-b2m/desktop/main-features/outputs.html)
- [helpx.adobe.com · parameters.html](https://helpx.adobe.com/substance-3d-b2m/desktop/parameters.html)
- [helpx.adobe.com · make-your-image-tile.html](https://helpx.adobe.com/substance-3d-b2m/desktop/main-features/make-your-image-tile.html)
- [helpx.adobe.com · randomize.html](https://helpx.adobe.com/substance-3d-b2m/desktop/main-features/randomize.html)
- [helpx.adobe.com · grunge-maps.html](https://helpx.adobe.com/substance-3d-b2m/desktop/main-features/grunge-maps.html)
- [docs.blender.org · normal_map.html](https://docs.blender.org/manual/en/4.2/render/shader_nodes/vector/normal_map.html)
- [dev.epicgames.com · texture-asset-editor-in-unreal-engine](https://dev.epicgames.com/documentation/unreal-engine/texture-asset-editor-in-unreal-engine)
- [dev.epicgames.com · interchange-import-reference-in-unreal-engine](https://dev.epicgames.com/documentation/unreal-engine/interchange-import-reference-in-unreal-engine?lang=en-US)
- [docs.blender.org · baking.html](https://docs.blender.org/manual/en/5.0/render/cycles/baking.html)
- [boundingboxsoftware.com · materialize](https://boundingboxsoftware.com/materialize/)
- [github.com · Materialize](https://github.com/BoundingBoxSoftware/Materialize)
