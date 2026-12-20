import { zipSync, strToU8 } from "fflate";
import { tilesFor } from "./tileset.js";
export async function exportTiles(url, payload, stem, mode, save, status) {
  const $ = (id) => document.getElementById(id);
  const ids = tilesFor(payload.low),
    dialog = $("batchBox");
  const files = {},
    manifest = { tiles: [], options: payload.o };
  let job,
    fail,
    total = 0,
    cancelled = false;
  const cancel = () => {
    cancelled = true;
    job?.terminate();
    fail?.(Error("Lot annulé / Batch cancelled"));
  };
  $("batchStop").onclick = cancel;
  dialog.oncancel = (e) => {
    e.preventDefault();
    cancel();
  };
  dialog.showModal();
  try {
    for (const [i, id] of ids.entries()) {
      const label = "UDIM " + id + " · " + (i + 1) + " / " + ids.length;
      $("batchStatus").textContent = label;
      job = new Worker(url);
      const result = await new Promise((ok, no) => {
        fail = no;
        job.onmessage = ({ data }) =>
          data.msg
            ? ($("batchStatus").textContent = label + " · " + data.msg)
            : data.error
              ? no(Error(data.error))
              : ok(data);
        job.onerror = (e) => no(Error(e.message));
        job.postMessage({
          ...payload,
          o: { ...payload.o, udim: id },
          batch: true,
        });
      });
      job.terminate();
      if (!result.stats.hits) throw Error(label + " · 0 impacts / 0 hits");
      manifest.tiles.push({ id, ...result.stats });
      for (const [key, blob] of Object.entries({
        ...result.files,
        Height16: new Blob([result.height]),
      })) {
        if (mode === "orm" && !["BaseColor", "Normal", "ORM"].includes(key))
          continue;
        if (
          mode === "separate" &&
          ![
            "BaseColor",
            "Normal",
            "Roughness",
            "Metallic",
            "AO",
            "Height16",
          ].includes(key)
        )
          continue;
        total += blob.size;
        if (total > 512 * 1024 ** 2) throw Error("ZIP UDIM > 512 MiB");
        const suffix = ["Normal", "FormNormal"].includes(key)
          ? payload.o.dx
            ? "_DX"
            : "_GL"
          : "";
        files[stem + "_" + key + suffix + "." + id + ".png"] = new Uint8Array(
          await blob.arrayBuffer(),
        );
        if (cancelled) throw Error("Lot annulé / Batch cancelled");
      }
    }
    files["udim.json"] = strToU8(JSON.stringify(manifest, null, 2));
    save(
      new Blob([zipSync(files, { level: 0 })], { type: "application/zip" }),
      stem + "_UDIM.zip",
    );
    status(ids.length + " UDIM · ZIP");
  } finally {
    job?.terminate();
    dialog.close();
  }
}
