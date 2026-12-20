import { parse } from "./mesh.js";
import { readModel } from "./import.js";
import { inspectUV } from "./uv.js";

const $ = (id) => document.getElementById(id);
export function objText(data, stem) {
  const { position, normal, uv } = parse(data, false, false).attributes;
  const out = stem ? ["mtllib " + stem + ".mtl", "usemtl Texturer"] : [];
  for (let i = 0; i < position.count; i++) {
    out.push(
      "v " + [position.getX(i), position.getY(i), position.getZ(i)].join(" "),
      "vn " + [normal.getX(i), normal.getY(i), normal.getZ(i)].join(" "),
    );
    if (uv) out.push("vt " + uv.getX(i) + " " + uv.getY(i));
    if (i % 3 === 2)
      out.push(
        "f " +
          [i - 1, i, i + 1]
            .map((k) => k + "/" + (uv ? k : "") + "/" + k)
            .join(" "),
      );
  }
  return out.join("\n");
}
export function files({ display, openSet, save, status, get }) {
  const picker = $("openFiles");
  $("open").onclick = () => picker.click();
  const send = async (items) => {
    if (!items.length) return;
    try {
      const project = items.find((f) => /\.texturer$/i.test(f.name));
      if (project) {
        const dt = new DataTransfer();
        dt.items.add(project);
        $("openProject").files = dt.files;
        await $("openProject").onchange();
        return;
      }
      const meshes = items.filter((f) => /\.(obj|fbx|glb|gltf)$/i.test(f.name));
      const textures = items.filter((f) =>
        /\.(png|jpe?g|bmp|webp|tga|tiff?|exr)$/i.test(f.name),
      );
      if (!meshes.length && !textures.length)
        throw Error(
          "Fichiers acceptés · OBJ, FBX, GLB, glTF, textures et projets .texturer",
        );
      if (meshes.length > 2)
        throw Error("Sélectionnez un modèle seul ou une paire low et high.");
      if (meshes.length) {
        const first =
          meshes.find((f) => /[_ .-](low|lp|lowpoly)\./i.test(f.name)) ||
          meshes[0];
        const other = meshes.find((f) => f !== first);
        const resources = items.filter((f) => !meshes.includes(f));
        const a = await readModel([first, ...resources]),
          b = other ? await readModel([other, ...resources]) : null;
        parse(a.data, false, false);
        if (b) parse(b.data, false, false);
        display(a, b);
      }
      if (textures.length) await openSet(textures, meshes.length === 2);
    } catch (e) {
      status(e.message, true);
    }
  };
  picker.onchange = () => {
    const f = [...picker.files];
    picker.value = "";
    return send(f);
  };
  window.addEventListener("dragover", (e) => {
    e.preventDefault();
    document.body.classList.add("drag");
  });
  window.addEventListener("dragleave", (e) => {
    if (!e.relatedTarget) document.body.classList.remove("drag");
  });
  window.addEventListener("drop", (e) => {
    e.preventDefault();
    document.body.classList.remove("drag");
    send([...e.dataTransfer.files]);
  });
  $("drop").ondrop = null;
  $("exportObj").onclick = () => {
    try {
      save(new Blob([objText(get())]), "Texturer.obj");
    } catch (e) {
      status(e.message, true);
    }
  };
  window.addEventListener("keydown", (e) => {
    if (!e.ctrlKey || document.querySelector("dialog[open]")) return;
    const id = { o: "open", s: "downloadProject", e: "zip" }[
      e.key.toLowerCase()
    ];
    if (id) {
      e.preventDefault();
      $(id).click();
    }
  });
  window.chrome?.webview?.addEventListener("message", (e) => {
    if (typeof e.data === "string") send([new File([e.data], "open.texturer")]);
    else if (Array.isArray(e.data))
      send(
        e.data.map(
          (f) =>
            new File(
              [Uint8Array.from(atob(f.content), (v) => v.charCodeAt(0))],
              f.name,
              { type: f.type },
            ),
        ),
      );
  });
}
