import { OBJLoader } from "three/addons/loaders/OBJLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { generateTangents } from "three/addons/libs/mikktspace.module.js";
import { BufferGeometry, BufferAttribute } from "three";
export function parse(text, low = true, needUV = low) {
  const parts = [],
    groups = [];
  let offset = 0;
  function register(g, name, material) {
    const count = g.attributes.position.count;
    const mats = Array.isArray(material) ? material : [material];
    for (const sub of g.groups.length
      ? g.groups
      : [{ start: 0, count, materialIndex: 0 }]) {
      groups.push({
        start: offset + sub.start,
        count: sub.count,
        name: name || "Mesh",
        material: mats[sub.materialIndex]?.name || name || "Default",
      });
    }
    offset += count;
  }
  if (
    typeof text === "string" &&
    needUV &&
    text.split(/\r?\n/).some(
      (line) =>
        /^\s*f\s/.test(line) &&
        line
          .trim()
          .split("#")[0]
          .trim()
          .split(/\s+/)
          .slice(1)
          .some((v) => !v.split("/")[1]),
    )
  )
    throw Error(
      "UV absents sur une face du modèle " + (low ? "cible" : "source"),
    );
  const visit = (obj) => {
    if (!obj.isMesh) return;
    const g = obj.geometry;
    register(g, obj.name, obj.material);
    for (const k of Object.keys(g.attributes))
      if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k);
    if (needUV && !g.attributes.uv) throw Error("Dépliez les UV du maillage.");
    for (const a of Object.values(g.attributes))
      if (!a.array.every(Number.isFinite))
        throw Error("Coordonnées OBJ invalides.");
    g.normalizeNormals();
    parts.push(g);
  };
  if (typeof text === "string") new OBJLoader().parse(text).traverse(visit);
  else {
    const geometry = new BufferGeometry();
    for (const name of ["position", "normal", "uv"])
      if (text[name])
        geometry.setAttribute(
          name,
          new BufferAttribute(text[name], name === "uv" ? 2 : 3),
        );
    visit({ geometry, isMesh: true });
  }
  if (!parts.length) throw Error("OBJ sans triangles.");
  if (!needUV && parts.some((p) => !p.attributes.uv))
    parts.forEach((p) => p.deleteAttribute("uv"));
  const g = mergeGeometries(parts);
  g.userData.parts = typeof text === "string" ? groups : text.parts || groups;
  if (low) {
    const { position, normal, uv } = g.attributes;
    g.setAttribute(
      "tangent",
      new BufferAttribute(
        generateTangents(position.array, normal.array, uv.array),
        4,
      ),
    );
  }
  g.computeBoundingBox();
  return g;
}
