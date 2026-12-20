import { zipSync, strToU8 } from "fflate";
import { batches } from "./batch.js";
import { panel } from "./panel.js";
import { readModel } from "./import.js";
import { library, encodeMesh, encodeImage } from "./projects.js";
import { viewer } from "./view.js";
import { terrazzo, relief } from "./examples.js";
const $ = (id) => document.getElementById(id);
const url = URL.createObjectURL(
  new Blob([workerSource], { type: "text/javascript" }),
);
let fullFiles = {},
  inspectURL,
  inspectId = 0;
let heightPNG,
  model = false,
  bitmap = terrazzo(),
  color = null,
  low = "",
  high = "",
  worker,
  timer,
  images = {},
  key = "BaseColor",
  options,
  three,
  meshShown = "",
  generation = 0,
  stats;
const previous = {};
const studio = panel(dirty, () => ({ low, preview: images.BaseColor }), status);
$("gpu").onchange = $("seams").onchange = dirty;
const labels = {
  FormNormal: "Forme",
  BaseColor: "Couleur",
  Normal: "Normale",
  Height: "Hauteur",
  Roughness: "Rugosité",
  Metallic: "Métal",
  AO: "Occlusion",
  Curvature: "Courbure",
  Opacity: "Opacité",
  ORM: "ORM",
  ObjectNormal: "N. objet",
  RayFails: "Erreurs",
};
function status(text, error = false) {
  $("info").textContent = text;
  $("info").classList.toggle("error", error);
}
try {
  three = viewer($("gl"));
  three.geometry(0);
  three.light(315);
} catch (e) {
  $("view").disabled = true;
  console.warn(e);
}
function settings() {
  $("settings").replaceChildren();
  function group(title, ...fields) {
    const h = document.createElement("h3");
    h.textContent = title;
    $("settings").append(h);
    for (const [id, title, value, max, step = 0.01, min = 0] of fields) {
      const label = document.createElement("label");
      label.className = "range";
      label.innerHTML =
        title +
        "<output>" +
        value +
        '</output><input type="range" id="' +
        id +
        '" min="' +
        min +
        '" max="' +
        max +
        '" step="' +
        step +
        '" value="' +
        value +
        '">';
      $("settings").append(label);
      $(id).oninput = () => {
        label.querySelector("output").value = $(id).value;
        dirty();
      };
    }
  }
  if (model) {
    group(
      "Projection · % diagonale",
      ["front", "Distance avant", 5, 50, 0.1, 0.1],
      ["back", "Distance arrière", 5, 50, 0.1, 0.1],
      ["padding", "Marge UV · px", 6, 32, 1],
    );
    group(
      "Grain de l’image",
      ["detail", "Intensité", 0, 2],
      ["tiles", "Répétition", 2, 8, 1, 1],
    );
    $("settings").insertAdjacentHTML("beforeend", '<p id="grain"></p>');
    $("grain").textContent = "Source · " + $("fileName").textContent;
    group(
      "Occlusion",
      ["samples", "Rayons par pixel", 4, 64, 1],
      ["radius", "Portée · %", 10, 100, 1, 1],
    );
  } else {
    group(
      "Surface",
      ["tile", "Raccord des bords", 0.18, 1],
      ["equalize", "Correction de lumière", 0.35, 1],
      ["contrast", "Contraste du relief", 0.65, 3],
      ["strength", "Force des normales", 0.65, 10, 0.05],
      ["ao", "Occlusion", 0.85, 5, 0.05],
    );
    $("settings").insertAdjacentHTML(
      "beforeend",
      '<label><input id="invert" type="checkbox"> Inverser le relief</label>',
    );
    $("invert").onchange = dirty;
  }
  group(
    "Matière",
    ["rough", "Rugosité", 0.48, 1],
    ["metal", "Métallique", 0, 1],
    ...(model ? [] : [["variation", "Variation de rugosité", 0.35, 2]]),
  );
  $("preset").value = "";
}
function read() {
  const o = {
    size: +$("size").value,
    crop: $("crop").value,
    seams: $("seams").value,
    gpu: $("gpu").checked,
    dx: $("format").selectedIndex === 1,
    invert: $("invert")?.checked,
  };
  for (const el of document.querySelectorAll("#settings input[type=range]"))
    o[el.id] = +el.value;
  return o;
}
function lock(flag) {
  $("zip").disabled = $("png").disabled = flag;
}
function stop() {
  clearTimeout(timer);
  worker?.terminate();
  worker = null;
  $("cancel").hidden = true;
  $("run").disabled = false;
}
function updateResolution() {
  const large = +$("size").value === 4096;
  $("hint").hidden = !large;
  $("run").hidden = !model && !large;
  $("run").textContent = large
    ? "Calculer en 4K"
    : model
      ? "Calculer la projection"
      : "Recalculer";
  $(large ? "hint" : "settings").after($("run"));
  return large;
}
function dirty() {
  const large = updateResolution();
  stop();
  lock(true);
  if (!model) {
    status("Actualisation…");
    timer = setTimeout(() => run(large), 180);
  } else status("Paramètres modifiés · Relancer la projection");
}
function drawSource(g, img, n, crop) {
  if (crop === "center") {
    const side = Math.min(img.width, img.height);
    g.drawImage(
      img,
      (img.width - side) / 2,
      (img.height - side) / 2,
      side,
      side,
      0,
      0,
      n,
      n,
    );
  } else g.drawImage(img, 0, 0, n, n);
}
function pixels(img, n, crop) {
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d");
  drawSource(g, img, n, crop);
  const data = g.getImageData(0, 0, n, n).data;
  c.width = 0;
  return data;
}
function run(draft = false) {
  stop();
  lock(true);
  updateResolution();
  if (model && (!low || !high))
    return status(
      "Choisissez les deux maillages ou utilisez l’exemple 3D.",
      true,
    );
  const o = read();
  if (draft) o.size = 1024;
  status(model ? "Projection des maillages…" : "Calcul des textures…");
  $("cancel").hidden = false;
  $("run").disabled = true;
  worker = new Worker(url);
  worker.onerror = (e) => {
    stop();
    status(e.message || "Calcul interrompu", true);
  };
  worker.onmessage = ({ data }) => {
    if (data.msg) return status(data.msg);
    stop();
    if (data.error) return status(data.error, true);
    $("gl").style.visibility = "";
    closeInspect();
    fullFiles = data.files || {};
    heightPNG = data.height;
    options = o;
    stats = data.stats;
    images = {};
    for (const [name, array] of Object.entries(data.maps)) {
      const c = (images[name] = document.createElement("canvas"));
      const side = data.previewSize || o.size;
      c.width = c.height = side;
      c.getContext("2d").putImageData(new ImageData(array, side, side), 0, 0);
    }
    if (model && meshShown !== low) {
      meshShown = low;
      $("shape").selectedIndex = 3;
      three?.geometry(3, low);
    }
    if (!images[key]) key = "BaseColor";
    if (model && !stats.hits) key = "RayFails";
    strip();
    render();
    if (!three || (model && !stats.hits)) mode(false);
    $("res").textContent =
      o.size +
      "² · " +
      Object.keys(images).length +
      " cartes" +
      (data.engine ? " · " + data.engine : "");
    status(
      stats
        ? stats.hits +
            " impacts · " +
            stats.miss +
            " échecs · " +
            stats.overlap +
            " chevauchements"
        : three
          ? "Glisser pour tourner · Molette pour zoomer"
          : "Mode 2D · WebGL indisponible",
      stats && !!(stats.miss || stats.overlap),
    );
    if (draft) status("Aperçu 1K · Cliquez sur Calculer en 4K pour exporter.");
    lock(draft);
  };
  const payload = model
    ? {
        o,
        low,
        high,
        grain: o.detail ? pixels(bitmap, o.size, previous[false].crop) : null,
        base: previous[false],
        texture: color ? pixels(color, o.size) : null,
      }
    : { o, image: pixels(bitmap, o.size, o.crop) };
  Object.assign(payload, studio.payload());
  worker.postMessage(
    payload,
    [payload.image, payload.grain, payload.texture]
      .filter(Boolean)
      .map((a) => a.buffer),
  );
}
function strip() {
  $("strip").replaceChildren();
  for (const [name, image] of Object.entries(images)) {
    const b = document.createElement("button"),
      c = document.createElement("canvas");
    c.width = c.height = 124;
    c.getContext("2d").drawImage(image, 0, 0, 124, 124);
    b.append(c, labels[name]);
    b.title = name;
    b.classList.toggle("on", key === name);
    b.onclick = () => {
      closeInspect();
      key = name;
      for (const btn of $("strip").children)
        btn.classList.toggle("on", btn === b);
      mode(false);
    };
    $("strip").append(b);
  }
}
function flat() {
  if ($("map").hidden || !images[key]) return;
  const c = $("map"),
    n =
      (c.width =
      c.height =
        Math.min(4096, options.size * parseInt($("repeat").value))),
    g = c.getContext("2d");
  const step = n / parseInt($("repeat").value);
  for (let x = 0; x < n; x += step)
    for (let y = 0; y < n; y += step)
      g.drawImage(images[key], x, y, step, step);
  c.style.objectFit = "contain";
}
function render() {
  if (options) three?.maps(images, options.dx, parseInt($("repeat").value));
  flat();
}
function closeInspect() {
  inspectId++;
  $("detailView").hidden = true;
  $("native").classList.remove("on");
  $("repeat").disabled = false;
  $("full").removeAttribute("src");
  if (inspectURL) URL.revokeObjectURL(inspectURL);
  inspectURL = null;
}
$("native").onclick = async () => {
  if (!$("detailView").hidden) return closeInspect();
  if (!images[key]) return;
  const id = ++inspectId,
    box = $("detailView"),
    img = $("full");
  const blob =
    key === "Height"
      ? new Blob([heightPNG], { type: "image/png" })
      : fullFiles[key] || (await png(images[key]));
  if (id !== inspectId) return;
  img.onload = () => {
    if (id === inspectId) {
      box.scrollLeft = (img.width - box.clientWidth) / 2;
      box.scrollTop = (img.height - box.clientHeight) / 2;
    }
  };
  box.hidden = false;
  $("native").classList.add("on");
  $("repeat").disabled = true;
  img.src = inspectURL = URL.createObjectURL(blob);
};
const box = $("detailView");
box.onpointerdown = (e) => box.setPointerCapture(e.pointerId);
box.onpointermove = (e) => {
  if (box.hasPointerCapture(e.pointerId)) {
    box.scrollLeft -= e.movementX;
    box.scrollTop -= e.movementY;
  }
};
function mode(enable) {
  closeInspect();
  $("native").hidden = enable;
  $("gl").hidden = $("lightbar").hidden = $("shape").hidden = !enable;
  $("map").hidden = enable;
  $("view").classList.toggle("on", enable);
  $("flat").classList.toggle("on", !enable);
  if (enable) three?.resize();
  else flat();
}
function change(isMesh) {
  if (isMesh === model) return;
  previous[model] = read();
  generation++;
  stop();
  model = isMesh;
  meshShown = "";
  fullFiles = {};
  heightPNG = null;
  options = null;
  images = {};
  $("strip").replaceChildren();
  $("res").textContent = "";
  $("map").width = 1;
  $("gl").style.visibility = "hidden";
  $("process").hidden = $("source").hidden = model;
  $("cageTools").hidden = !model;
  $("models").hidden = $("run").hidden = !model;
  $("photo").classList.toggle("on", !model);
  $("mesh").classList.toggle("on", model);
  $("shape").options[3].hidden = !model;
  $("shape").selectedIndex = 0;
  $("repeat").selectedIndex = 0;
  three?.geometry(0);
  mode(!!three);
  settings();
  if (previous[model]) restore(previous[model]);
  if (model && !low && !high) example();
  else if (updateResolution()) dirty();
  else run();
}
function example() {
  studio.clearCage();
  low = relief(1);
  high = relief(96);
  color = null;
  $("lowName").textContent = "Plan.obj";
  $("highName").textContent = "Médaillon.obj";
  $("colorName").textContent = "Facultatif…";
  if (updateResolution()) dirty();
  else run();
}
function thumb() {
  const c = document.createElement("canvas");
  c.width = c.height = 120;
  drawSource(c.getContext("2d"), bitmap, 120, $("crop").value);
  $("thumb").src = c.toDataURL();
}
async function load(id, file, files) {
  if (!file) return;
  const gen = generation;
  try {
    if (id === "low" || id === "high") {
      const decoded = await readModel(files);
      file = decoded.file;
      const text = decoded.data;
      if (gen !== generation) return;
      if (id === "low") {
        low = text;
        studio.clearCage();
      } else high = text;
    } else {
      const img = await createImageBitmap(file);
      if (gen !== generation) {
        img.close();
        return;
      }
      if (id === "color") {
        color?.close();
        color = img;
      } else {
        bitmap.close?.();
        bitmap = img;
        thumb();
      }
    }
    $(id === "input" ? "fileName" : id + "Name").textContent = file.name;
    dirty();
  } catch (e) {
    status("Fichier illisible · " + e.message, true);
  }
}
for (const id of ["low", "high", "color", "input"])
  $(id).onchange = (e) => {
    load(id, e.target.files[0], [...e.target.files]);
    e.target.value = "";
  };
$("drop").ondragover = (e) => e.preventDefault();
$("drop").ondrop = (e) => {
  e.preventDefault();
  load("input", e.dataTransfer.files[0]);
};
$("crop").onchange = () => {
  thumb();
  dirty();
};
$("sample").onclick = () => {
  bitmap = terrazzo();
  thumb();
  $("fileName").textContent = "Terrazzo azur";
  dirty();
};
$("clear").onclick = () => {
  color = null;
  $("colorName").textContent = "Facultatif…";
  dirty();
};
$("demo").onclick = example;
$("mesh").onclick = () => change(true);
$("photo").onclick = () => change(false);
$("view").onclick = () => mode(true);
$("flat").onclick = () => mode(false);
$("home").onclick = () => {
  closeInspect();
  three?.home();
  $("repeat").selectedIndex = 0;
  render();
};
$("shape").onchange = () => {
  if ($("shape").selectedIndex === 3 && !meshShown) {
    $("shape").selectedIndex = 0;
    return;
  }
  three?.geometry($("shape").selectedIndex, meshShown);
};
$("repeat").onchange = render;
$("light").oninput = (e) => {
  three?.light(+e.target.value);
  $("angle").textContent = e.target.value + "°";
};
$("reset").onclick = () => {
  settings();
  dirty();
};
$("size").onchange = $("format").onchange = dirty;
$("run").onclick = () => run();
$("cancel").onclick = () => {
  stop();
  $("run").hidden = false;
  $("run").textContent =
    +$("size").value === 4096
      ? "Calculer en 4K"
      : model
        ? "Calculer la projection"
        : "Recalculer";
  status("Calcul annulé · Relancer ou modifier un réglage");
};
$("preset").onchange = (e) => {
  const values = [
    [0.48, 0, 0.65],
    [0.78, 0, 2],
    [0.52, 0, 1.3],
    [0.29, 1, 0.45],
    [0.36, 0, 0.25],
  ][e.target.selectedIndex];
  ["rough", "metal", "strength"].forEach((id, i) => {
    $(id).value = values[i];
    $(id).oninput();
  });
};
function save(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const png = (c) =>
  new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(Error("PNG indisponible")))),
  );
function prefix() {
  return (
    $("prefix")
      .value.trim()
      .replace(/[^\p{L}\p{N}_-]+/gu, "_") || "Texturer"
  );
}
function filename(name, o, stem = prefix()) {
  return (
    stem +
    "_" +
    (name === "Height" ? "Height16" : name) +
    (["Normal", "FormNormal"].includes(name) ? (o.dx ? "_DX" : "_GL") : "") +
    ".png"
  );
}
$("png").onclick = async () => {
  const name = filename(key, options);
  save(
    key === "Height"
      ? new Blob([heightPNG], { type: "image/png" })
      : fullFiles[key] || (await png(images[key])),
    name,
  );
};
$("zip").onclick = async () => {
  const height = heightPNG,
    originals = fullFiles,
    o = options,
    stem = prefix(),
    selection = {
      all: null,
      orm: ["BaseColor", "Normal", "ORM"],
      separate: [
        "BaseColor",
        "Normal",
        "Height",
        "AO",
        "Metallic",
        "Roughness",
      ],
    }[$("packMode").value],
    entries = Object.entries(images).filter(
      ([name]) => !selection || selection.includes(name),
    ),
    files = {
      "settings.json": strToU8(
        JSON.stringify(
          {
            mode: model ? "OBJ" : "image",
            options: o,
            base: model ? previous[false] : undefined,
            stats,
          },
          null,
          2,
        ),
      ),
    };
  $("zip").disabled = true;
  status("Encodage PNG…");
  try {
    for (const [name, c] of entries)
      files[filename(name, o, stem)] =
        name === "Height"
          ? height
          : new Uint8Array(
              await (originals[name] || (await png(c))).arrayBuffer(),
            );
    save(
      new Blob([zipSync(files, { level: 0 })], { type: "application/zip" }),
      stem + "_" + o.size + ".zip",
    );
    status("Pack exporté · " + entries.length + " cartes");
  } catch (e) {
    status(e.message, true);
  } finally {
    if (o === options) $("zip").disabled = $("png").disabled;
  }
};
function restore(o) {
  if (!o || ![256, 512, 1024, 2048, 4096].includes(o.size))
    throw Error("Résolution incorrecte");
  $("size").value = o.size;
  if (!model) {
    $("seams").value = o.seams === "cut" ? "cut" : "blend";
    $("gpu").checked = !!o.gpu;
    $("crop").value = o.crop === "center" ? "center" : "stretch";
    thumb();
  }
  $("format").selectedIndex = o.dx ? 1 : 0;
  if ($("invert")) $("invert").checked = !!o.invert;
  for (const el of document.querySelectorAll("#settings input[type=range]")) {
    if (Number.isFinite(o[el.id])) el.value = o[el.id];
    el.parentElement.querySelector("output").value = el.value;
  }
}
$("save").onclick = () =>
  save(
    new Blob(
      [
        JSON.stringify(
          {
            mode: model ? "OBJ" : "image",
            options: read(),
            base: model ? previous[false] : undefined,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    ),
    "Texturer_reglages.json",
  );
$("load").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    const cfg = JSON.parse(await file.text());
    if (cfg.mode !== (model ? "OBJ" : "image"))
      throw Error("Sélectionnez le bon onglet avant l’import.");
    if (model && cfg.base) {
      if (![256, 512, 1024, 2048, 4096].includes(cfg.base.size))
        throw Error("Réglages image invalides");
      previous[false] = cfg.base;
    }
    restore(cfg.options);
    dirty();
  } catch (e) {
    status("Réglages invalides · " + e.message, true);
  }
};
batches(
  url,
  () => (model ? previous[false] : read()),
  studio,
  pixels,
  filename,
  save,
  status,
);
library(
  async () => ({
    version: 1,
    model,
    options: read(),
    other: previous[!model],
    image: encodeImage(bitmap),
    color: encodeImage(color),
    low: await encodeMesh(low),
    high: await encodeMesh(high),
    names: ["fileName", "lowName", "highName", "colorName"].map(
      (id) => $(id).textContent,
    ),
    prefix: $("prefix").value,
    pack: $("packMode").value,
    ...studio.save(),
  }),
  async (p) => {
    for (const o of [p.options, p.other].filter(Boolean))
      if (![256, 512, 1024, 2048, 4096].includes(o.size))
        throw Error("Résolution de projet invalide");
    if (p.model && !p.other) throw Error("Réglages image manquants");
    stop();
    generation++;
    bitmap = p.image;
    color = p.color;
    low = p.low;
    high = p.high;
    meshShown = "";
    studio.restore(p.layers, p.cage);
    $("prefix").value = p.prefix;
    $("packMode").value = p.pack;
    ["fileName", "lowName", "highName", "colorName"].forEach(
      (id, i) => ($(id).textContent = p.names[i]),
    );
    previous[!!p.model] = p.options;
    if (model !== !!p.model) {
      model = !!p.model;
      $("process").hidden = $("source").hidden = model;
      $("models").hidden = $("cageTools").hidden = !model;
      $("mesh").classList.toggle("on", model);
      $("photo").classList.toggle("on", !model);
    }
    $("shape").options[3].hidden = !model;
    $("shape").selectedIndex = 0;
    three?.geometry(0);
    previous[!model] = p.other;
    settings();
    restore(p.options);
    thumb();
    closeInspect();
    images = {};
    fullFiles = {};
    options = null;
    $("strip").replaceChildren();
    $("map").width = 1;
    $("gl").style.visibility = "hidden";
    $("res").textContent = "";
    if (model && p.options.size !== 4096) run();
    else dirty();
  },
  save,
);
$("run").hidden = true;
settings();
thumb();
run();
