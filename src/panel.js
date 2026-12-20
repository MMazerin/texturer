import { translate } from "./lang.js";
import { parse } from "./mesh.js";
const $ = (id) => document.getElementById(id);
export function surface(size = 1024) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return c;
}
export function raw(c) {
  return c ? c.getContext("2d").getImageData(0, 0, c.width, c.height) : null;
}
export async function picture(blob, limit = 2048, gray = false) {
  const img = await createImageBitmap(blob);
  const c = surface(
      gray ? 1024 : Math.min(limit, Math.max(img.width, img.height)),
    ),
    g = c.getContext("2d");
  if (gray) {
    g.fillStyle = "black";
    g.fillRect(0, 0, c.width, c.height);
    g.filter = "grayscale(100%)";
  }
  g.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  return c;
}
export function panel(dirty, source, fail) {
  let list = [],
    active = -1,
    cage = null,
    editing,
    history = [],
    drawing = false;
  const current = () => list[active];
  let lastState = [],
    lastActive = -1;
  const copy = (items) => items.map((l) => ({ ...l }));
  let past = [],
    future = [],
    solo = "";
  function sync() {
    lastState = copy(list);
    lastActive = active;
  }
  function jump(from, to) {
    if (!from.length) return;
    to.push([copy(list), active]);
    [list, active] = from.pop();
    solo = "";
    sync();
    render();
    dirty();
  }
  const modified = () => {
    past.push([lastState, lastActive]);
    if (past.length > 28) past.shift();
    future = [];
    sync();
    render();
    dirty();
  };
  function render() {
    $("layerHelp").hidden = !!list.length;
    $("stack").replaceChildren();
    list.forEach((l, i) => {
      const row = document.createElement("div");
      row.className = "row" + (i === active ? " selected" : "");
      const toggle = document.createElement("button"),
        pick = document.createElement("button"),
        icon = document.createElement(l.tex ? "img" : "i");
      toggle.textContent = l.visible ? "◉" : "○";
      toggle.className = "toggle";
      toggle.title = "Visibilité";
      toggle.onclick = () => {
        l.visible = !l.visible;
        modified();
      };
      pick.textContent =
        (l.group
          ? "[" + (l.group === "Patine" ? translate(l.group) : l.group) + "] "
          : "") + (l.smart === l.name ? translate(l.name) : l.name);
      pick.title = l.name;
      if (l.tex) {
        const c = surface(40);
        c.getContext("2d").drawImage(l.tex, 0, 0, 40, 40);
        icon.src = c.toDataURL();
      } else icon.style.background = l.color;
      icon.onclick = pick.onclick = () => {
        active = i;
        render();
      };
      row.append(toggle, icon, pick);
      $("stack").prepend(row);
    });
    const l = current();
    $("inspector").hidden = !l;
    if (!l) return;
    $("raise").disabled = active === list.length - 1;
    $("lower").disabled = !active;
    $("groupName").value =
      l.group === "Patine" ? translate(l.group) : l.group || "";
    $("hideGroup").textContent = solo ? "Tout" : "Isoler";
    $("layerName").value = l.name === l.smart ? translate(l.name) : l.name;
    $("tint").value = l.color;
    $("blend").value = l.blend;
    $("flip").checked = l.flip;
    $("mask").value = l.mask;
    $("untint").disabled = !l.tex;
    $("unmask").disabled = !l.paint;
    $("brush").textContent = l.paint ? "Retoucher" : "Peindre";
    for (const b of document.querySelectorAll("[data-channel]"))
      b.classList.toggle("on", l.channels.includes(b.dataset.channel));
    $("alphaSlot").replaceChildren();
    $("paramSlot").replaceChildren();
    for (const [id, title, min, max, step, show, fallback] of [
      ["alpha", "Opacité", 0, 1, 0.01, true],
      [
        "scale",
        "Répétition",
        1,
        16,
        1,
        l.tex || l.mask === "noise" || l.mask === "bands",
      ],
      ["threshold", "Seuil du masque", 0, 1, 0.01, l.mask !== "all", 0.5],
      ["gain", "Contraste du masque", 1, 16, 0.25, l.mask !== "all", 1],
      ["occlusion", "Occlusion", 0, 1, 0.01, l.channels.includes("A"), 1],
      [
        "brightness",
        "Exposition · EV",
        -2,
        2,
        0.05,
        l.channels.includes("C"),
        0,
      ],
      ["chroma", "Saturation", 0, 2, 0.05, l.channels.includes("C"), 1],
      ["rough", "Rugosité", 0, 1, 0.01, l.channels.includes("R")],
      ["metal", "Métallique", 0, 1, 0.01, l.channels.includes("M")],
      ["depth", "Relief ajouté", -0.5, 0.5, 0.005, l.channels.includes("H")],
    ]) {
      if (!show) continue;
      const label = document.createElement("label");
      label.className = "range";
      label.innerHTML =
        title +
        '<output></output><input type="range" id="layer-' +
        id +
        '" min="' +
        min +
        '" max="' +
        max +
        '" step="' +
        step +
        '">';
      const input = label.lastChild;
      input.value = l[id] ?? fallback;
      label.querySelector("output").value = input.value;
      input.oninput = () => {
        l[id] = +input.value;
        label.querySelector("output").value = input.value;
        dirty();
      };
      input.onchange = modified;
      $(id === "alpha" ? "alphaSlot" : "paramSlot").append(label);
    }
  }
  $("panels").onclick = () => $("panel").classList.toggle("open");
  $("add").onclick = () => {
    active =
      list.push({
        name: translate("Matière " + (list.length + 1)),
        visible: true,
        alpha: 0.65,
        blend: "normal",
        color: "#c36536",
        scale: 1,
        rough: 0.62,
        metal: 0,
        depth: 0.06,
        channels: "CR",
        mask: "all",
        flip: false,
      }) - 1;
    modified();
  };
  $("remove").onclick = () => {
    list.splice(active, 1);
    active = Math.min(active, list.length - 1);
    modified();
  };
  $("clone").onclick = () => {
    const l = current();
    list.splice(active + 1, 0, {
      ...l,
      name:
        l.name + (document.documentElement.lang === "en" ? " copy" : " copie"),
    });
    active++;
    modified();
  };
  for (const [id, delta] of [
    ["raise", 1],
    ["lower", -1],
  ])
    $(id).onclick = () => {
      const [l] = list.splice(active, 1);
      active += delta;
      list.splice(active, 0, l);
      modified();
    };
  for (const [id, k] of [
    ["groupName", "group"],
    ["layerName", "name"],
    ["tint", "color"],
    ["blend", "blend"],
    ["mask", "mask"],
    ["flip", "flip"],
  ])
    $(id).onchange = (e) => {
      current()[k] = id === "flip" ? e.target.checked : e.target.value;
      modified();
    };
  for (const b of document.querySelectorAll("[data-channel]"))
    b.onclick = () => {
      const l = current(),
        v = b.dataset.channel;
      l.channels = l.channels.includes(v)
        ? l.channels.replace(v, "")
        : l.channels + v;
      modified();
    };
  for (const [id, k, reset] of [
    ["tex", "tex", "untint"],
    ["maskFile", "paint", "unmask"],
  ]) {
    $(id).onchange = async (e) => {
      const f = e.target.files[0],
        l = current();
      if (!f) return;
      e.target.value = "";
      try {
        l[k] = await picture(f, 2048, k === "paint");
        modified();
      } catch (e) {
        fail(e.message, true);
      }
    };
    $(reset).onclick = () => {
      current()[k] = null;
      modified();
    };
  }
  const p = $("paint"),
    ctx = p.getContext("2d", { willReadFrequently: true }),
    guide = $("guide").getContext("2d");
  function begin(isCage) {
    editing = isCage;
    history = [];
    drawing = false;
    const { low, preview } = source();
    guide.clearRect(0, 0, 1024, 1024);
    if (isCage) {
      try {
        const uv = parse(low).attributes.uv;
        guide.strokeStyle = "#ff865e";
        guide.lineWidth = 1.2;
        guide.beginPath();
        for (let i = 0; i < uv.count; i += 3) {
          for (let j = i; j < i + 3; j++)
            guide[j === i ? "moveTo" : "lineTo"](
              1024 * uv.getX(j),
              1024 * (1 - uv.getY(j)),
            );
          guide.closePath();
        }
        guide.stroke();
      } catch (e) {
        return fail(e.message, true);
      }
    } else if (preview) {
      guide.globalAlpha = 0.35;
      guide.drawImage(preview, 0, 0, 1024, 1024);
      guide.globalAlpha = 1;
    }
    const c = isCage ? cage : current().paint;
    ctx.fillStyle = isCage ? "#808080" : "black";
    ctx.fillRect(0, 0, 1024, 1024);
    if (c) ctx.drawImage(c, 0, 0);
    $("paintTitle").textContent = isCage
      ? "Cage · Distance avant par UV"
      : "Masque · " + current().name;
    $("legend").textContent = isCage
      ? "Noir 0× · Gris 1× · Blanc ≈ 2× la distance avant."
      : "Blanc révèle la matière. Noir la masque.";
    $("ink").value = "255";
    $("paintBox").showModal();
  }
  $("brush").onclick = () => begin(false);
  $("cageButton").onclick = () => begin(true);
  function snapshot() {
    if (history.length >= 8) history.shift();
    history.push(raw(p));
  }
  function ink() {
    const v = $("ink").value;
    return "rgb(" + [v, v, v].join(",") + ")";
  }
  let last;
  function stroke(e) {
    const rect = p.getBoundingClientRect(),
      x = ((e.clientX - rect.left) * 1024) / rect.width,
      y = ((e.clientY - rect.top) * 1024) / rect.height;
    ctx.strokeStyle = ink();
    ctx.lineCap = "round";
    ctx.lineWidth = +$("radiusPx").value;
    ctx.beginPath();
    ctx.moveTo(...(last || [x - 0.01, y]));
    ctx.lineTo(x, y);
    ctx.stroke();
    last = [x, y];
  }
  p.onpointerdown = (e) => {
    p.setPointerCapture(e.pointerId);
    snapshot();
    drawing = true;
    last = null;
    stroke(e);
  };
  p.onpointermove = (e) => {
    if (drawing) stroke(e);
  };
  p.onlostpointercapture =
    p.onpointercancel =
    p.onpointerup =
      () => (drawing = false);
  $("undo").onclick = () => {
    if (history.length) ctx.putImageData(history.pop(), 0, 0);
  };
  $("flood").onclick = () => {
    snapshot();
    ctx.fillStyle = ink();
    ctx.fillRect(0, 0, 1024, 1024);
  };
  $("paintBox").onclose = () => (history = []);
  $("discard").onclick = () => $("paintBox").close();
  $("apply").onclick = () => {
    const c = surface();
    c.getContext("2d").drawImage(p, 0, 0);
    if (editing) cage = c;
    else current().paint = c;
    $("paintBox").close();
    modified();
  };
  $("resetCage").onclick = () => {
    cage = null;
    dirty();
  };
  const setMask = (c) => {
    if (!current()) $("add").click();
    current().paint = c;
    modified();
  };
  function smart() {
    const kind = $("recipe").value;
    const [color, rough, metal, mask, depth] = {
      Rouille: ["#a3411c", 0.91, 0, "cavity", 0.08],
      Usure: ["#bcb4a7", 0.27, 1, "edge", -0.07],
      Poussière: ["#c2af8d", 0.94, 0, "height", 0.02],
      Salissures: ["#38261b", 0.73, 0, "cavity", 0.04],
    }[kind];
    active =
      list.push({
        name: kind,
        group: "Patine",
        visible: true,
        alpha: 0.82,
        color,
        rough,
        metal,
        mask,
        depth,
        smart: kind,
        scale: 1,
        channels: "CRMH",
        blend: "normal",
        flip: false,
      }) - 1;
    modified();
  }
  function mount() {
    document.addEventListener("languagechange", render);
    $("smart").onclick = smart;
    $("hideGroup").onclick = () => {
      solo = solo ? "" : current().group || "";
      if (!solo && !current().group) fail("Nommer d’abord le groupe.");
      render();
      dirty();
    };
    $("backward").onclick = () => jump(past, future);
    $("forward").onclick = () => jump(future, past);
    document.addEventListener("keydown", (e) => {
      if (
        !e.ctrlKey ||
        /INPUT|TEXTAREA/.test(e.target.tagName) ||
        document.querySelector("dialog[open]")
      )
        return;
      if (["z", "y"].includes(e.key.toLowerCase())) {
        e.preventDefault();
        $(
          e.key.toLowerCase() === "y" || e.shiftKey ? "forward" : "backward",
        ).click();
      }
    });
  }
  render();
  return {
    mount,
    current,
    setMask,
    payload: () => ({
      layers: list
        .filter((l) => l.visible && (!solo || l.group === solo))
        .map((l) => ({ ...l, tex: raw(l.tex), paint: raw(l.paint) })),
      cage: raw(cage),
    }),
    save: () => ({
      layers: list.map((l) => ({
        ...l,
        tex: l.tex?.toDataURL(),
        paint: l.paint?.toDataURL(),
      })),
      cage: cage?.toDataURL(),
    }),
    restore: (layers, c) => {
      list = layers;
      cage = c;
      active = list.length - 1;
      past = [];
      future = [];
      solo = "";
      sync();
      render();
    },
    clearCage: () => (cage = null),
  };
}
