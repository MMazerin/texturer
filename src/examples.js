export function terrazzo() {
  const c = document.createElement("canvas"),
    n = (c.height = c.width = 1024),
    g = c.getContext("2d");
  let seed = 514;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  g.fillStyle = "#38616b";
  g.fillRect(0, 0, n, n);
  const colors = [
    "#142f39",
    "#163642",
    "#6f9696",
    "#c5cabb",
    "#e2ccb3",
    "#df8655",
    "#285465",
    "#92aaaa",
  ];
  for (let i = 0; i < 8500; i++) {
    const x = random() * n,
      y = random() * n,
      r = 2 + random() ** 5 * (i < 900 ? 46 : 10);
    g.fillStyle = colors[Math.floor(random() * colors.length)];
    g.beginPath();
    for (let j = 0; j < 7; j++) {
      const a = ((j + random() * 0.6) * Math.PI * 2) / 7,
        d = r * (0.45 + 0.55 * random());
      g.lineTo(x + d * Math.cos(a), y + d * Math.sin(a));
    }
    g.closePath();
    g.fill();
  }
  const pixels = g.getImageData(0, 0, n, n);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const d = (random() - 0.5) * 24;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += d;
  }
  g.putImageData(pixels, 0, 0);
  return c;
}
export function relief(steps) {
  let result = "";
  for (let y = 0; y <= steps; y++)
    for (let x = 0; x <= steps; x++) {
      const u = x / steps,
        v = y / steps,
        r = Math.hypot(u - 0.5, v - 0.5);
      const z =
        steps === 1
          ? 0
          : 0.044 * Math.exp(-80 * r * r) +
            0.033 * Math.exp(-1900 * (r - 0.31) ** 2) +
            0.012 * Math.cos(38 * u) * Math.cos(38 * v);
      result += "v " + u + " " + v + " " + z + "\nvt " + u + " " + v + "\n";
      if (x && y) {
        const i = y * (steps + 1) + x + 1;
        result +=
          "f " +
          [i - steps - 2, i - steps - 1, i, i - 1]
            .map((k) => k + "/" + k)
            .join(" ") +
          "\n";
      }
    }
  return result;
}
