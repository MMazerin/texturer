const $ = (id) => document.getElementById(id);
const actions = [
  ["view", "Aperçu 3D", "v"],
  ["flat", "Carte 2D", "f"],
  ["paint3", "Pinceau 3D", "b"],
  ["eraser", "Gomme", "e"],
  ["home", "Recentrer", "h"],
  ["compare", "Avant / après", "c"],
  ["shot", "Rendu", "r"],
];
export function preferences(view) {
  let prefs = {};
  try {
    prefs = JSON.parse(localStorage.getItem("mm.studio1")) || {};
  } catch {}
  const save = () => {
    try {
      localStorage.setItem("mm.studio1", JSON.stringify(prefs));
    } catch {}
  };
  $("layout").insertAdjacentHTML(
    "afterend",
    '<button id="prefs" title="Préférences">⚙</button>',
  );
  document.body.insertAdjacentHTML(
    "beforeend",
    `<dialog id="preferences"><form method="dialog">
 <h3>Éclairage et aperçu</h3>
 <label>Intensité du studio<input id="ambient" type="range" min="0" max="2" step=".02" value=".48"></label>
 <label>Intensité principale<input id="keyLight" type="range" min="0" max="6" step=".1" value="2.4"></label>
 <label>Rotation HDRI<input id="envAngle" type="range" min="0" max="360" value="0"></label>
 <label>Parallaxe<input id="parallax" type="range" min="0" max=".1" step=".002" value="0"></label>
 <h3>Raccourcis · une lettre</h3>
 <div id="shortcuts">${actions.map(([id, label, key]) => "<label>" + label + '<input maxlength="1" autocomplete="off" id="key-' + id + '" value="' + key + '"></label>').join("")}</div>
 <div class="row"><button id="defaults" type="button">Réinitialiser</button><button class="hot">OK</button></div>
 </form></dialog>`,
  );
  $("prefs").onclick = () => $("preferences").showModal();
  const lights = ["ambient", "keyLight", "envAngle", "parallax"];
  function update() {
    for (const id of lights) prefs[id] = +$(id).value;
    view?.lighting(prefs);
    save();
  }
  for (const id of lights) {
    if (Number.isFinite(prefs[id])) $(id).value = prefs[id];
    $(id).oninput = update;
  }
  const keys = () => actions.map(([id]) => $("key-" + id));
  for (const el of keys()) {
    if (/^[a-z]$/.test(prefs[el.id])) el.value = prefs[el.id];
    el.onfocus = () => el.select();
    el.oninput = () => {
      const letter = el.value.toLowerCase(),
        prev = prefs[el.id] || el.defaultValue;
      if (!/^[a-z]$/.test(letter)) {
        el.value = prev;
        el.select();
        return;
      }
      for (const other of keys())
        if (other !== el && other.value === letter)
          prefs[other.id] = other.value = prev;
      prefs[el.id] = el.value = letter;
      save();
    };
  }
  document.addEventListener("keydown", (e) => {
    if (
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      e.repeat ||
      e.shiftKey ||
      /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) ||
      document.querySelector("dialog[open]")
    )
      return;
    const item = actions.find(
      ([id]) => $("key-" + id).value === e.key.toLowerCase(),
    );
    if (item) {
      e.preventDefault();
      $(item[0]).click();
    }
  });
  const panes = [document.querySelector("aside"), $("panel")];
  function restore() {
    const floating = !!prefs.floating && innerWidth > 950;
    document.body.classList.toggle("floating", floating);
    panes.forEach((pane, i) => {
      pane.removeAttribute("style");
      const box = prefs["pane" + i];
      if (!floating || !box) return;
      const w = Math.min(innerWidth, Math.max(260, box.width)),
        h = Math.min(innerHeight - 70, Math.max(220, box.height));
      Object.assign(pane.style, {
        width: w + "px",
        height: h + "px",
        left: Math.max(0, Math.min(innerWidth - w, box.left)) + "px",
        top: Math.max(68, Math.min(innerHeight - h, box.top)) + "px",
        right: "auto",
      });
    });
  }
  $("layout").addEventListener("click", () => {
    prefs.floating = document.body.classList.contains("floating");
    restore();
    save();
  });
  for (const [i, pane] of panes.entries()) {
    pane.addEventListener("pointerup", () => {
      if (!document.body.classList.contains("floating")) return;
      const { width, height, left, top } = pane.getBoundingClientRect();
      prefs["pane" + i] = { width, height, left, top };
      save();
    });
    pane.querySelector(".grip").addEventListener("dblclick", () => {
      prefs.floating = false;
      restore();
      save();
    });
  }
  window.addEventListener("resize", restore);
  $("defaults").onclick = () => {
    prefs = {};
    $("preferences").querySelector("form").reset();
    restore();
    update();
  };
  restore();
  update();
}
