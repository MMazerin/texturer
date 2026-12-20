// Remap the complete texture set, preserving 16-bit heights and normal orientation.
export function arrange(m, height, o) {
  const n = o.size;
  const axes = ["X", "Y"].map((k) => {
    const repeat = Math.min(32, Math.max(1, Math.floor(o["copies" + k] || 1))),
      shift = Math.round(((o["offset" + k] || 0) * n) / 100);
    const mirror = !!o["mirror" + k];
    const at = new Int32Array(n),
      sign = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) * repeat + shift + 2 * n) % n;
      sign[i] = mirror && x >= n / 2;
      at[i] = Math.min(n - 1, Math.floor(mirror ? Math.min(x, n - x) * 2 : x));
    }
    return { at, sign, identity: repeat === 1 && !shift && !mirror };
  });
  const [x, y] = axes;
  const turn = o.turn || 0;
  if (x.identity && y.identity && !turn) return;
  const buffer = new Uint32Array(n * n);
  for (const name of [...Object.keys(m), "16"]) {
    const data = name === "16" ? height : new Uint32Array(m[name].buffer);
    if (!data) continue;
    for (let row = 0; row < n; row++) {
      const offset = y.at[row] * n;
      for (let col = 0; col < n; col++) {
        const at =
          turn === 1
            ? col * n + n - 1 - row
            : turn === 2
              ? n * n - 1 - row * n - col
              : turn === 3
                ? (n - 1 - col) * n + row
                : row * n + col;
        buffer[at] = data[offset + x.at[col]];
      }
    }
    data.set(buffer);
    if (name === "Normal")
      for (let i = 0; i < n * n; i++) {
        const u = i % n,
          v = Math.floor(i / n);
        const xx =
          turn === 1 ? v : turn === 2 ? n - 1 - u : turn === 3 ? n - 1 - v : u;
        const yy =
          turn === 1 ? n - 1 - u : turn === 2 ? n - 1 - v : turn === 3 ? u : v;
        const a = m.Normal,
          j = 4 * i;
        const r = x.sign[xx] ? 255 - a[j] : a[j],
          g = y.sign[yy] ? 255 - a[j + 1] : a[j + 1];
        const cw = (turn === 1) !== !!o.dx;
        a[j] = turn % 2 ? (cw ? g : 255 - g) : turn === 2 ? 255 - r : r;
        a[j + 1] = turn % 2 ? (cw ? 255 - r : r) : turn === 2 ? 255 - g : g;
      }
  }
}
