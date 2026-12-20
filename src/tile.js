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
  if (x.identity && y.identity) return;
  const buffer = new Uint32Array(n * n);
  for (const name of [...Object.keys(m), "16"]) {
    const data = name === "16" ? height : new Uint32Array(m[name].buffer);
    if (!data) continue;
    for (let row = 0; row < n; row++) {
      const offset = y.at[row] * n;
      for (let col = 0; col < n; col++)
        buffer[row * n + col] = data[offset + x.at[col]];
    }
    data.set(buffer);
    if (name === "Normal")
      for (let i = 0; i < n * n; i++) {
        if (x.sign[i % n]) m.Normal[i * 4] = 255 - m.Normal[i * 4];
        if (y.sign[Math.floor(i / n)])
          m.Normal[i * 4 + 1] = 255 - m.Normal[i * 4 + 1];
      }
  }
}
