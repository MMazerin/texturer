import { zipSync, strToU8 } from "fflate";
import { viewer } from "./view.js";
import { terrazzo, relief } from "./examples.js";
const $ = (id) => document.getElementById(id);
const url = URL.createObjectURL(
  new Blob([workerSource], { type: "text/javascript" }),
);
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
function dirty() {
  stop();
  lock(true);
  if (!model) {
    status("Actualisation…");
    timer = setTimeout(run, 140);
  } else status("Paramètres modifiés · Relancer la projection");
}
function pixels(img, n) {
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d");
  g.drawImage(img, 0, 0, n, n);
  return g.getImageData(0, 0, n, n).data;
}
function run() {
  stop();
  lock(true);
  $("run").hidden = !model;
  $("run").textContent = "Calculer la projection";
  if (model && (!low || !high))
    return status("Choisissez les deux OBJ ou utilisez l’exemple 3D.", true);
  const o = read();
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
    heightPNG = data.height;
    options = o;
    stats = data.stats;
    images = {};
    for (const [name, array] of Object.entries(data.maps)) {
      const c = (images[name] = document.createElement("canvas"));
      c.width = c.height = o.size;
      c.getContext("2d").putImageData(
        new ImageData(array, o.size, o.size),
        0,
        0,
      );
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
      o.size + "² · " + Object.keys(images).length + " cartes";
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
    lock(false);
  };
  worker.postMessage(
    model
      ? {
          o,
          low,
          high,
          grain: o.detail ? pixels(bitmap, o.size) : null,
          base: previous[false],
          texture: color ? pixels(color, o.size) : null,
        }
      : { o, image: pixels(bitmap, o.size) },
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
function mode(enable) {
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
  options = null;
  images = {};
  $("strip").replaceChildren();
  $("res").textContent = "";
  $("map").width = 1;
  $("gl").style.visibility = "hidden";
  $("source").hidden = model;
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
  else run();
}
function example() {
  low = relief(1);
  high = relief(96);
  color = null;
  $("lowName").textContent = "Plan.obj";
  $("highName").textContent = "Médaillon.obj";
  $("colorName").textContent = "Facultatif…";
  run();
}
function thumb() {
  const c = document.createElement("canvas");
  c.width = c.height = 120;
  c.getContext("2d").drawImage(bitmap, 0, 0, 120, 120);
  $("thumb").src = c.toDataURL();
}
async function load(id, file) {
  if (!file) return;
  const gen = generation;
  try {
    if (id === "low" || id === "high") {
      const text = await file.text();
      if (gen !== generation) return;
      if (id === "low") low = text;
      else high = text;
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
    load(id, e.target.files[0]);
    e.target.value = "";
  };
$("drop").ondragover = (e) => e.preventDefault();
$("drop").ondrop = (e) => {
  e.preventDefault();
  load("input", e.dataTransfer.files[0]);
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
$("run").onclick = run;
$("cancel").onclick = () => {
  stop();
  $("run").hidden = false;
  $("run").textContent = model ? "Calculer la projection" : "Recalculer";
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
function filename(name, o) {
  return (
    "Texturer_" +
    (name === "Height" ? "Height16" : name) +
    (name === "Normal" ? (o.dx ? "_DX" : "_GL") : "") +
    ".png"
  );
}
$("png").onclick = async () => {
  const name = filename(key, options);
  save(
    key === "Height"
      ? new Blob([heightPNG], { type: "image/png" })
      : await png(images[key]),
    name,
  );
};
$("zip").onclick = async () => {
  const height = heightPNG,
    o = options,
    entries = Object.entries(images),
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
  status("Encodage PNG…");
  try {
    for (const [name, c] of entries)
      files[filename(name, o)] =
        name === "Height"
          ? height
          : new Uint8Array(await (await png(c)).arrayBuffer());
    save(
      new Blob([zipSync(files, { level: 0 })], { type: "application/zip" }),
      "Texturer_" + o.size + ".zip",
    );
    status("Pack exporté · " + entries.length + " cartes");
  } catch (e) {
    status(e.message, true);
  }
};
function restore(o) {
  if (!o || ![256, 512, 1024, 2048].includes(o.size))
    throw Error("Résolution incorrecte");
  $("size").value = o.size;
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
      if (![256, 512, 1024, 2048].includes(cfg.base.size))
        throw Error("Réglages image invalides");
      previous[false] = cfg.base;
    }
    restore(cfg.options);
    dirty();
  } catch (e) {
    status("Réglages invalides · " + e.message, true);
  }
};
$("run").hidden = true;
settings();
thumb();
run();
