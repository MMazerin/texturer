import { zipSync, strToU8 } from "fflate";
export function batches(url, options, studio, pixels, filename, save, status) {
  const $ = (id) => document.getElementById(id);
  $("batch").onchange = async (e) => {
    const files = [...e.target.files];
    e.target.value = "";
    if (!files.length) return;
    let job,
      abort,
      cancel = false;
    const dialog = $("batchBox");
    const halt = () => {
      cancel = true;
      job?.terminate();
      abort?.(Error("Lot annulé"));
    };
    $("batchStop").onclick = halt;
    dialog.oncancel = (e) => {
      e.preventDefault();
      halt();
    };
    dialog.showModal();
    const o = options(),
      archive = {},
      mode = $("packMode").value;
    let bytes = 0;
    try {
      for (const [i, file] of files.entries()) {
        const label = i + 1 + " / " + files.length + " · " + file.name;
        $("batchStatus").textContent = label;
        const stem =
          String(i + 1).padStart(3, "0") +
          "_" +
          file.name.replace(/\.[^.]*$/, "").replace(/[^\p{L}\p{N}_-]/gu, "_");
        const img = await createImageBitmap(file);
        const image = pixels(img, o.size, o.crop);
        img.close();
        if (cancel) throw Error("Lot annulé");
        job = new Worker(url);
        const data = await new Promise((ok, no) => {
          abort = no;
          job.onerror = (e) => no(Error(e.message));
          job.onmessage = ({ data }) =>
            data.msg
              ? ($("batchStatus").textContent = label + " · " + data.msg)
              : data.error
                ? no(Error(data.error))
                : ok(data);
          job.postMessage(
            { o, image, layers: studio.payload().layers, batch: true },
            [image.buffer],
          );
        });
        job.terminate();
        archive[stem + "/settings.json"] = strToU8(
          JSON.stringify({ mode: "image", options: o }),
        );
        for (const [k, v] of Object.entries({
          ...data.files,
          Height: new Blob([data.height]),
        })) {
          if (mode === "orm" && !["BaseColor", "Normal", "ORM"].includes(k))
            continue;
          if (
            mode === "separate" &&
            ![
              "BaseColor",
              "Normal",
              "Height",
              "AO",
              "Metallic",
              "Roughness",
            ].includes(k)
          )
            continue;
          bytes += v.size;
          if (bytes > 512 * 1024 * 1024)
            throw Error(
              "Lot supérieur à 512 Mio. Sélectionnez moins de fichiers.",
            );
          archive[stem + "/" + filename(k, o, stem)] = new Uint8Array(
            await v.arrayBuffer(),
          );
          if (cancel) throw Error("Lot annulé");
        }
      }
      save(
        new Blob([zipSync(archive, { level: 0 })], { type: "application/zip" }),
        "Texturer_lot.zip",
      );
      status(files.length + " matières exportées");
    } catch (e) {
      status(e.message, true);
    } finally {
      job?.terminate();
      dialog.close();
    }
  };
}
