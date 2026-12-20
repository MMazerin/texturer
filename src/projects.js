import { translate } from "./lang.js";
import { surface } from "./panel.js";
const $ = (id) => document.getElementById(id);
export function dataURL(blob) {
  return new Promise((ok, no) => {
    const reader = new FileReader();
    reader.onload = () => ok(reader.result);
    reader.onerror = () => no(reader.error);
    reader.readAsDataURL(blob);
  });
}
export async function encodeMesh(mesh) {
  if (typeof mesh === "string") return mesh;
  const result = {};
  for (const [k, v] of Object.entries(mesh))
    if (k === "parts") result.parts = v;
    else if (v)
      result[k] = await dataURL(
        new Blob([v], { type: "application/octet-stream" }),
      );
  return result;
}
function decodeMesh(mesh) {
  if (typeof mesh === "string") return mesh;
  const result = { parts: mesh.parts };
  for (const k of ["position", "normal", "uv"]) {
    if (!mesh[k]) continue;
    const bytes = atob(mesh[k].split(",")[1]);
    result[k] = new Float32Array(
      Uint8Array.from(bytes, (c) => c.charCodeAt(0)).buffer,
    );
  }
  if (
    !result.position ||
    result.position.length % 9 ||
    result.normal?.length !== result.position.length ||
    (result.uv && result.uv.length * 3 !== result.position.length * 2)
  )
    throw Error("Maillage invalide");
  return result;
}
export function encodeImage(img) {
  if (!img) return null;
  if (img.toDataURL) return img.toDataURL();
  const c = surface(img.width);
  c.height = img.height;
  c.getContext("2d").drawImage(img, 0, 0);
  return c.toDataURL();
}
async function decodeImage(url) {
  if (!url) return null;
  if (!/^data:image\/png;base64,/.test(url))
    throw Error("Image de projet invalide");
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = surface(img.naturalWidth);
  c.height = img.naturalHeight;
  c.getContext("2d").drawImage(img, 0, 0);
  return c;
}
export async function decodeProject(p) {
  if (p.version !== 1 || !Array.isArray(p.layers) || !p.image)
    throw Error("Format Texturer invalide");
  for (const l of p.layers) {
    if (typeof l.channels !== "string" || !/^#[0-9a-f]{6}$/i.test(l.color))
      throw Error("Calque invalide");
    l.tex = await decodeImage(l.tex);
    l.paint = await decodeImage(l.paint);
  }
  if (p.pbr)
    for (const [k, entry] of Object.entries(p.pbr)) {
      if (
        !["Normal", "Roughness", "Metallic", "AO", "ORM", "Height"].includes(k)
      )
        throw Error("Canal inconnu");
      entry.image = await decodeImage(entry.image);
    }
  p.image = await decodeImage(p.image);
  p.color = await decodeImage(p.color);
  p.cage = await decodeImage(p.cage);
  p.low = decodeMesh(p.low);
  p.high = decodeMesh(p.high);
  return p;
}
export function library(capture, load, save) {
  let db;
  async function request(method, ...args) {
    if (!db)
      db = await new Promise((ok, no) => {
        const q = indexedDB.open("TexturerProjects", 1);
        q.onupgradeneeded = () =>
          q.result.createObjectStore("items", { autoIncrement: true });
        q.onerror = () => no(q.error);
        q.onsuccess = () => ok(q.result);
      });
    return new Promise((ok, no) => {
      const tx = db.transaction(
        "items",
        method.startsWith("get") ? "readonly" : "readwrite",
      );
      const q = tx.objectStore("items")[method](...args);
      tx.oncomplete = () => ok(q.result);
      tx.onabort = () => no(tx.error);
    });
  }
  const guard = (fn) => async () => {
    try {
      $("shelfStatus").textContent = "";
      await fn();
    } catch (e) {
      $("shelfStatus").textContent = e.message;
      if (!$("library").open) alert(translate(e.message));
    }
  };
  async function open(blob) {
    await load(await decodeProject(JSON.parse(await blob.text())));
    $("library").close();
  }
  async function refresh() {
    $("cards").replaceChildren();
    for (const id of (await request("getAllKeys")).reverse()) {
      if (typeof id === "string") continue;
      const item = await request("get", id);
      const row = document.createElement("div"),
        title = document.createElement("span"),
        img = document.createElement("img"),
        go = document.createElement("button"),
        remove = document.createElement("button");
      row.className = "row";
      img.src = item.thumb;
      title.textContent = item.title;
      go.textContent = "Ouvrir";
      remove.textContent = "×";
      remove.title = "Retirer de la bibliothèque";
      go.onclick = guard(() => open(item.blob));
      remove.onclick = guard(async () => {
        if (
          confirm(
            document.documentElement.lang === "en"
              ? `Remove “${item.title}” from the local library?`
              : "Retirer « " + item.title + " » de la bibliothèque locale ?",
          )
        ) {
          await request("delete", id);
          await refresh();
        }
      });
      row.append(img, title, go, remove);
      $("cards").append(row);
    }
  }
  const title = () =>
    $("projectName").value.trim() || $("prefix").value.trim() || "Texturer";
  const project = async () =>
    new Blob([JSON.stringify(await capture())], { type: "application/json" });
  let timer,
    revision = 0;
  $("recover").onclick = async (e) => {
    try {
      const item = await request("get", e.shiftKey ? "previous" : "recovery");
      if (!item) throw Error("Aucune sauvegarde disponible");
      await open(item.blob);
    } catch (e) {
      alert(translate(e.message));
    }
  };
  $("shelf").onclick = guard(async () => {
    $("library").showModal();
    await refresh();
  });
  $("closeShelf").onclick = () => $("library").close();
  $("store").onclick = guard(async () => {
    await request("add", {
      title: title(),
      thumb: $("thumb").src,
      blob: await project(),
    });
    await refresh();
    $("shelfStatus").textContent = "Matériau enregistré localement.";
  });
  $("downloadProject").onclick = guard(async () =>
    save(
      await project(),
      title().replace(/[^\p{L}\p{N}_-]/gu, "_") + ".texturer",
    ),
  );
  $("openProject").onchange = guard(async () => {
    const f = $("openProject").files[0];
    $("openProject").value = "";
    if (f) await open(f);
  });
  return () => {
    const current = ++revision;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try {
        const blob = await project();
        if (current !== revision) return;
        const prior = await request("get", "recovery");
        if (current !== revision) return;
        await new Promise((ok, no) => {
          const tx = db.transaction("items", "readwrite"),
            store = tx.objectStore("items");
          tx.oncomplete = ok;
          tx.onabort = () => no(tx.error);
          if (prior) store.put(prior, "previous");
          store.put(
            { title: "Récupération automatique", thumb: $("thumb").src, blob },
            "recovery",
          );
        });
        $("recover").textContent = "Récupérer";
        $("recover").title =
          "Sauvegarde " +
          new Date().toLocaleTimeString() +
          " · Maj+clic / Shift+click −1";
      } catch (e) {
        $("recover").textContent = "Échec sauvegarde";
        $("recover").title = e.message;
      }
    }, 2400);
  };
}
