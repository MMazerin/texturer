import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { LoadingManager, BufferAttribute } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Only local geometry is needed. Ignore material references and block network requests.
export async function readModel(files) {
  const file = files.find((f) => /\.(obj|fbx|glb|gltf)$/i.test(f.name));
  if (!file) throw Error("Choisir un fichier 3D.");
  if (/\.obj$/i.test(file.name)) return { file, data: await file.text() };
  const manager = new LoadingManager(),
    urls = [];
  const empty =
    "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==";
  const fbx = /\.fbx$/i.test(file.name);
  manager.setURLModifier((path) => {
    if (/^(blob:|data:)/i.test(path)) return path;
    if (fbx) return empty;
    const name = decodeURIComponent(path.split("/").pop());
    const resource = files.find((f) => f.name === name);
    if (!resource)
      throw Error("Sélectionnez aussi " + name + " ou exportez un GLB.");
    const url = URL.createObjectURL(resource);
    urls.push(url);
    return url;
  });
  try {
    const buf = await file.arrayBuffer();
    let root;
    if (fbx) root = new FBXLoader(manager).parse(buf, "");
    else {
      const loader = new GLTFLoader(manager);
      loader.register((parser) => ({
        name: "TEXTURER_LOCAL",
        beforeRoot() {
          for (const mesh of parser.json.meshes || [])
            for (const p of mesh.primitives)
              if (p.material !== undefined) {
                const m = parser.json.materials[p.material];
                parser.json.materials[p.material] = {
                  name: m.name || "Material_" + p.material,
                };
              }
        },
      }));
      root = (await loader.parseAsync(buf, "")).scene;
    }
    root.updateMatrixWorld(true);
    const parts = [],
      ranges = [];
    let start = 0;
    root.traverseVisible((obj) => {
      if (!obj.isMesh) return;
      if (obj.isInstancedMesh || obj.isSkinnedMesh)
        throw Error("Appliquez le rig et les instances avant export.");
      const g = obj.geometry.index
        ? obj.geometry.toNonIndexed()
        : obj.geometry.clone();
      if (!g.attributes.normal) g.computeVertexNormals();
      for (const name of Object.keys(g.attributes)) {
        if (!["position", "normal", "uv"].includes(name)) {
          g.deleteAttribute(name);
          continue;
        }
        const a = g.attributes[name],
          v = new Float32Array(a.count * a.itemSize);
        for (let i = 0; i < a.count; i++)
          for (let j = 0; j < a.itemSize; j++)
            v[i * a.itemSize + j] = a.getComponent(i, j);
        g.setAttribute(name, new BufferAttribute(v, a.itemSize));
      }
      g.morphAttributes = {};
      g.applyMatrix4(obj.matrixWorld);
      if (!fbx && g.attributes.uv)
        for (let i = 0; i < g.attributes.uv.count; i++)
          g.attributes.uv.setY(i, 1 - g.attributes.uv.getY(i));
      if (obj.matrixWorld.determinant() < 0)
        for (const a of Object.values(g.attributes)) {
          for (let i = 0; i < a.count; i += 3)
            for (let k = 0; k < a.itemSize; k++) {
              const j = i * a.itemSize + k;
              const t = a.array[j];
              a.array[j] = a.array[j + a.itemSize];
              a.array[j + a.itemSize] = t;
            }
        }
      const materials = Array.isArray(obj.material)
        ? obj.material
        : [obj.material];
      for (const sub of g.groups.length
        ? g.groups
        : [{ start: 0, count: g.attributes.position.count, materialIndex: 0 }])
        ranges.push({
          start: start + sub.start,
          count: sub.count,
          name: obj.name || "Mesh",
          material: materials[sub.materialIndex]?.name || obj.name || "Default",
        });
      start += g.attributes.position.count;
      parts.push(g);
    });
    if (!parts.length) throw Error("Aucun maillage statique.");
    if (parts.some((g) => !g.attributes.uv))
      parts.forEach((g) => g.deleteAttribute("uv"));
    const { position, normal, uv } = mergeGeometries(parts).attributes;
    return {
      file,
      data: {
        parts: ranges,
        position: position.array,
        normal: normal.array,
        uv: uv?.array,
      },
    };
  } finally {
    urls.forEach((url) => URL.revokeObjectURL(url));
  }
}
