import { generate, segments } from "./material.js";
import { surface } from "./panel.js";
import { inspectUV, atlas } from "./uv.js";
const $ = (id) => document.getElementById(id);
const settings = [
  ["black", "Noirs", 0, 0.45, 0],
  ["white", "Blancs", 0.55, 1, 1],
  ["gamma", "Gamma", 0.2, 3, 1],
  ["curve", "Courbe en S", -0.9, 0.9, 0],
  ["sat", "Saturation", 0, 2, 1],
  ["warm", "Température", -0.3, 0.3, 0],
  ["blur", "Flou · px", 0, 16, 0, 1],
  ["sharp", "Netteté", 0, 3, 0],
  ["macro", "Macro variation", 0, 1, 0],
];
const toggles = [
  "aiLight",
  "aiHeight",
  "aiDetail",
  "heal",
  "shuffle",
  "extra",
  "aa",
  "rayGPU",
  "match",
];
export function workbench({
  get,
  load,
  save,
  dirty,
  status,
  mode,
  studio,
  setSource,
}) {
  $("local").outerHTML =
    `<select id="workspace" aria-label="Espace"><option>Matériaux</option><option>Peinture</option><option>Projection</option><option>Présentation</option></select><button id="layout" title="Disposition des panneaux">◫</button>`;
  $("source").insertAdjacentHTML(
    "beforeend",
    `<details id="create"><summary>Générateurs et import PBR</summary>
<div class="row"><select id="pattern">${["Bois", "Béton", "Métal", "Marbre", "Tissu", "Briques"].map((k) => "<option>" + k + "</option>").join("")}</select><button id="make">Générer</button></div>
<label>Graine <input type="number" id="seed" value="7" min="0" max="99999"></label>
<label>Fréquence <input type="number" id="frequency" value="1" min="1" max="12"></label>
<label class="file">Importer plusieurs cartes PBR<input type="file" id="pbr" multiple accept="image/*,.tga,.tif,.tiff,.exr"></label><p id="pbrList">BaseColor, Normal, Height, AO, Roughness, Metallic ou ORM</p>
<button id="dropPBR">Retirer les cartes liées</button></details>
<details id="ml"><summary>Restauration locale</summary>
<label><input id="aiLight" type="checkbox"> Atténuer ombres et reflets · IA</label>
<label><input id="aiHeight" type="checkbox"> Estimer le relief · IA</label>
<label><input id="aiDetail" type="checkbox"> Renforcer les détails · IA</label>
<button id="upsize">Agrandir ×2 et renforcer</button>
<label><input id="heal" type="checkbox"> Combler les trous transparents</label>
<label><input id="shuffle" type="checkbox"> Déstructurer les répétitions</label>
<div class="row"><button id="cluster">Isoler une zone</button><input id="region" type="number" value="1" min="1" max="5"></div><p>Masque de couleur sur le calque actif · zones 1 à 5</p></details>`,
  );
  $("models").insertAdjacentHTML(
    "beforeend",
    `<details id="advanced"><summary>Projection avancée</summary>
<label><input id="extra" type="checkbox"> 5 cartes supplémentaires</label>
<label><input id="rayGPU" type="checkbox"> Projection GPU · BVH</label>
<label><input id="match" type="checkbox"> Par nom · _low / _high</label>
<label><input id="aa" type="checkbox"> Anticrénelage 4× · max 2K</label>
<button id="tilesZip">Exporter toutes les tuiles UDIM</button>
<label>Tuile UDIM <input type="number" id="udim" min="1001" max="1999" value="1001"></label>
<div class="row"><button id="audit">Vérifier UV</button><button id="atlas">Réparer</button></div>
<p id="report">Réparer crée un nouvel atlas et télécharge la cible OBJ.</p>
<button id="editVertex">Sélectionner un sommet</button><label>Décalage · % diagonale <input type="number" id="shift" step=".1" value="0" min="-100" max="100"></label>
<button id="allVertices">Réinitialiser les sommets</button><p id="point"></p>
</details>`,
  );
  $("settings").insertAdjacentHTML(
    "beforebegin",
    `<details id="fx"><summary>Filtres non destructifs</summary>${settings.map(([k, t, min, max, v, s = 0.01]) => '<label class="range">' + t + "<output>" + v + '</output><input id="fx-' + k + '" type="range" min="' + min + '" max="' + max + '" step="' + s + '" value="' + v + '"></label>').join("")}<button id="resetFx">Neutraliser</button></details>
<details id="ledTools"><summary>Plateau et mémoire</summary>
<label>Largeur · cm <input id="cm" type="number" value="100" min="1" max="100000"></label>
<label>Pas LED · mm <input id="pitch" type="number" value="2.6" min=".1" step=".1" max="50"></label>
<label><input type="checkbox" id="led"> Filtrage anti-moiré</label>
<p id="estimate"></p><button id="recommend">Adapter au pas LED</button></details>`,
  );
  $("strip").insertAdjacentHTML(
    "beforebegin",
    `<div id="actions"><button id="paint3">Pinceau 3D</button><input aria-label="Diamètre du pinceau" type="range" min="3" max="180" value="48" id="pen"><button id="eraser">Gomme</button><button id="compare">Avant / après</button><label class="file">HDRI<input type="file" id="hdr" accept=".hdr,.exr"></label><button id="environment">Studio</button><label>Relief <input type="range" min="0" max=".28" step=".005" value="0" id="displace"></label><button id="shot">Rendu</button></div>`,
  );
  $("stage").insertAdjacentHTML(
    "beforeend",
    `<div id="wipe" hidden><canvas id="before"></canvas><input id="split" type="range" min="0" max="100" value="50" aria-label="Comparaison"></div>`,
  );
  $("panel").insertAdjacentHTML(
    "afterbegin",
    `<div class="row toolbar"><button id="backward" title="Annuler">↶</button><button id="forward" title="Rétablir">↷</button><button id="recover">Récupérer</button></div>`,
  );
  $("layerHelp").insertAdjacentHTML(
    "afterend",
    `<div class="row smart"><select id="recipe"><option>Rouille</option><option>Usure</option><option>Poussière</option><option>Salissures</option></select><button id="smart">＋ Effet</button></div>`,
  );

  $("packMode").insertAdjacentHTML(
    "beforebegin",
    `<select id="target" aria-label="Destination"><option>Personnalisé</option><option>Blender</option><option>Unreal</option><option>Pixotope</option><option>Cinema 4D</option><option>Redshift</option></select>`,
  );
  const num = (id) =>
    Math.max(+$(id).min, Math.min(+$(id).max, +$(id).value || 0));
  const wire = (id, fn) =>
    ($(id).onclick = async () => {
      try {
        await fn();
      } catch (e) {
        status(e.message, true);
      }
    });
  let vertices = new Map(),
    picked = [],
    tool = "",
    rubber = false,
    paint = null;
  function metric() {
    const n = +$("size").value,
      cm = num("cm"),
      pitch = num("pitch"),
      ratio = (n * pitch) / (10 * cm);
    $("estimate").textContent =
      (n / cm).toFixed(2) +
      " px/cm · " +
      ratio.toFixed(2) +
      " texels/LED · " +
      ((n * n * 4) / 1048576).toFixed(1) +
      " Mio pour 3 BC7 avec mips. " +
      (ratio > 1 ? "Détails fins à contrôler." : "Vérifier à la caméra.");
  }
  function resetFX() {
    for (const [k, , , v] of settings) {
      $("fx-" + k).value = v;
      $("fx-" + k).previousElementSibling.value = v;
    }
  }
  wire("resetFx", () => {
    resetFX();
    dirty();
  });
  for (const [k] of settings)
    $("fx-" + k).oninput = (e) => {
      e.target.previousElementSibling.value = e.target.value;
      dirty();
    };
  for (const id of [...toggles, "udim", "cm", "pitch", "seed", "led"])
    $(id).onchange = () => {
      metric();
      dirty();
    };
  $("size").addEventListener("change", metric);
  wire("recommend", () => {
    const goal = (num("cm") * 10) / num("pitch");
    $("size").value =
      [256, 512, 1024, 2048, 4096, 8192].find((x) => x >= goal) || 8192;
    metric();
    dirty();
  });
  $("target").onchange = () => {
    const i = $("target").selectedIndex;
    if (!i) return;
    $("packMode").value = [2, 3].includes(i) ? "orm" : "separate";
    $("format").selectedIndex = [2, 3].includes(i) ? 1 : 0;
    dirty();
  };
  wire("make", () => {
    const kind = $("pattern").value,
      n = Math.min(2048, +$("size").value),
      c = surface(n);
    c.getContext("2d").putImageData(
      new ImageData(
        generate(kind, n, num("seed"), Math.floor(num("frequency"))),
        n,
        n,
      ),
      0,
      0,
    );
    $("metal").value = kind === "Métal" ? 1 : 0;
    $("metal").oninput();
    $("rough").value = { Métal: 0.29, Marbre: 0.26, Bois: 0.5 }[kind] || 0.76;
    $("rough").oninput();
    setSource(c, kind);
  });
  wire("upsize", () => {
    const img = get().bitmap;
    const goal = Math.min(8192, 2 * Math.max(img.width, img.height));
    $("size").value = [256, 512, 1024, 2048, 4096, 8192].find((x) => x >= goal);
    $("aiDetail").checked = true;
    metric();
    dirty();
  });
  wire("cluster", () => {
    const c = surface(),
      g = c.getContext("2d");
    g.drawImage(get().bitmap, 0, 0, 1024, 1024);
    const im = g.getImageData(0, 0, 1024, 1024),
      { labels, centers } = segments(im.data, 1024, 5);
    const ids = centers
      .map((v, i) => [v[0] + v[1] + v[2], i])
      .sort((a, b) => a[0] - b[0]);
    const id = ids[Math.floor(num("region")) - 1][1];
    for (let i = 0; i < labels.length; i++) {
      im.data.fill(labels[i] === id ? 255 : 0, 4 * i, 4 * i + 3);
      im.data[4 * i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    studio.setMask(c);
  });
  wire("audit", () => {
    $("report").textContent = inspectUV(get().low);
  });
  wire("atlas", () => {
    const text = atlas(get().low);
    save(new Blob([text]), "Texturer_UV.obj");
    setSource(text, "Texturer_UV.obj", true);
    $("report").textContent = inspectUV(text);
  });
  const view = () => get().three;
  function select(t) {
    tool = tool === t ? "" : t;
    if (tool === "vertex" && ($("shape").selectedIndex !== 3 || !get().low)) {
      tool = "";
      throw Error("Calculer la projection puis choisir Cible 3D.");
    }
    if (tool === "brush" && !studio.current()) $("add").click();
    mode(true);
    $("paint3").classList.toggle("on", tool === "brush");
    $("editVertex").classList.toggle("on", tool === "vertex");
    view()?.rotate(!tool);
    $("gl").style.cursor = tool ? "crosshair" : "grab";
  }
  wire("paint3", () => select("brush"));
  wire("editVertex", () => select("vertex"));
  wire("eraser", () => {
    $("eraser").classList.toggle("on", (rubber = !rubber));
  });
  let lastPoint;
  function draw(e) {
    const hit = view()?.pick(e, tool === "vertex");
    if (!hit) {
      lastPoint = null;
      return;
    }
    if (tool === "vertex") {
      picked = hit.ids;
      $("point").textContent =
        "Sommet " + picked[0] + " · " + picked.length + " coins liés";
      $("shift").value = vertices.get(picked[0]) || 0;
      view().marker(picked[0], +$("shift").value + +$("front").value);
      return;
    }
    if (!paint) return;
    const k = $("repeat").value.split(" × ").map(Number);
    const wrap = (v) => v - Math.floor(v),
      o = get().transform || {};
    let u = wrap(hit.uv.x * k[0]),
      v = wrap(1 - hit.uv.y * k[1]);
    for (let i = 0; i < (o.turn || 0); i++) [u, v] = [v, 1 - u];
    function axis(t, key) {
      const a = wrap(
        t * (o["copies" + key] || 1) + (o["offset" + key] || 0) / 100,
      );
      return o["mirror" + key] ? 2 * Math.min(a, 1 - a) : a;
    }
    const x = axis(u, "X") * 1024,
      y = axis(v, "Y") * 1024,
      g = paint.getContext("2d");
    g.lineCap = "round";
    g.lineWidth = +$("pen").value;
    g.strokeStyle = rubber ? "black" : "white";
    const from =
      lastPoint && Math.hypot(lastPoint[0] - x, lastPoint[1] - y) < 128
        ? lastPoint
        : [x - 0.01, y];
    g.beginPath();
    for (const dx of [-1024, 0, 1024])
      for (const dy of [-1024, 0, 1024]) {
        if ((dx && !o.tile) || (dy && !o.tileY)) continue;
        g.moveTo(from[0] + dx, from[1] + dy);
        g.lineTo(x + dx, y + dy);
      }
    g.stroke();
    lastPoint = [x, y];
    view().overlay(paint, studio.current().color, k);
  }
  $("gl").addEventListener("pointerdown", (e) => {
    if (!tool || e.button !== 0) return;
    if (tool === "brush") {
      if (!studio.current()) return;
      lastPoint = null;
      paint = surface();
      const g = paint.getContext("2d");
      g.fillStyle = "black";
      g.fillRect(0, 0, 1024, 1024);
      if (studio.current().paint) g.drawImage(studio.current().paint, 0, 0);
    }
    $("gl").setPointerCapture(e.pointerId);
    draw(e);
  });
  $("gl").addEventListener("pointermove", (e) => {
    if (paint) draw(e);
  });
  $("gl").addEventListener("lostpointercapture", () => {
    if (paint) {
      view().overlay(null);
      studio.setMask(paint);
      paint = null;
    }
  });
  $("shift").onchange = () => {
    for (const i of picked) vertices.set(i, num("shift"));
    view()?.marker(picked[0], num("shift") + +$("front").value);
    dirty();
  };
  wire("allVertices", () => {
    vertices.clear();
    picked = [];
    view()?.marker();
    $("point").textContent = "";
    dirty();
  });
  $("hdr").onchange = async (e) => {
    try {
      const file = e.target.files[0];
      if (file) await view().hdr(file);
    } catch (err) {
      status(err.message, true);
    }
    e.target.value = "";
  };
  wire("environment", () => view().hdr(null));
  $("displace").oninput = () => view()?.depth(+$("displace").value);
  wire("shot", async () => save(await view().shot(), "Texturer_rendu.png"));
  function wipe() {
    $("before").style.clipPath =
      "inset(0 " + (100 - $("split").value) + "% 0 0)";
  }
  $("split").oninput = wipe;
  wire("compare", () => {
    const c = $("before"),
      el = $("wipe");
    if (!el.hidden) {
      el.hidden = true;
      return;
    }
    mode(false);
    if (!get().preview) return;
    c.width = c.height = 1024;
    c.getContext("2d").drawImage(get().bitmap, 0, 0, 1024, 1024);
    el.hidden = false;
    wipe();
  });
  $("workspace").onchange = () => {
    const i = $("workspace").selectedIndex;
    document.body.dataset.space = i;
    $("panel").classList.toggle("open", i === 1);
    if (i === 2) $("mesh").click();
    if (!i) $("photo").click();
    if (i === 1 && tool !== "brush") select("brush");
    if (i !== 1 && tool) select(tool);
    if (i === 3) mode(true);
  };
  wire("layout", () => {
    document.body.classList.toggle("floating");
  });
  for (const pane of [document.querySelector("aside"), $("panel")]) {
    const grip = document.createElement("div");
    grip.className = "grip";
    grip.textContent = "⠿  Déplacer • double-clic pour ancrer";
    pane.prepend(grip);
    grip.ondblclick = () => {
      pane.removeAttribute("style");
      document.body.classList.remove("floating");
    };
    grip.onpointerdown = (e) => {
      const b = pane.getBoundingClientRect();
      grip.setPointerCapture(e.pointerId);
      grip.onpointermove = (p) => {
        if (!grip.hasPointerCapture(e.pointerId)) return;
        pane.style.left =
          Math.max(
            0,
            Math.min(innerWidth - 100, b.left + p.clientX - e.clientX),
          ) + "px";
        pane.style.top =
          Math.max(
            60,
            Math.min(innerHeight - 50, b.top + p.clientY - e.clientY),
          ) + "px";
        pane.style.right = "auto";
      };
    };
  }
  metric();
  return {
    read: () => ({
      seed: num("seed"),
      udim: Math.trunc(num("udim")),
      vertices: [...vertices],
      ...Object.fromEntries(toggles.map((id) => [id, $(id).checked])),
      fx: {
        ...Object.fromEntries(settings.map(([k]) => [k, +$("fx-" + k).value])),
        cm: num("cm"),
        pitch: num("pitch"),
        led: $("led").checked,
      },
    }),
    resetMesh: () => {
      vertices.clear();
      picked = [];
      view()?.marker();
      if (tool) select(tool);
    },
    restore(o) {
      vertices = new Map(o.vertices || []);
      for (const id of toggles) $(id).checked = !!o[id];
      $("udim").value = o.udim || 1001;
      $("seed").value = o.seed || 7;
      resetFX();
      for (const [k] of settings)
        if (Number.isFinite(o.fx?.[k])) {
          $("fx-" + k).value = o.fx[k];
          $("fx-" + k).previousElementSibling.value = o.fx[k];
        }
      $("cm").value = o.fx?.cm || 100;
      $("pitch").value = o.fx?.pitch || 2.6;
      $("led").checked = !!o.fx?.led;
      metric();
    },
  };
}
