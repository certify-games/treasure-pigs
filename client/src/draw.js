// Drawing on the canvas: boxes, buttons and text that always fits the room it's given.
export const FONT = '"Trebuchet MS", Verdana, "DejaVu Sans", sans-serif';
export const C = { gold: "#fcd34d", ink: "#0b1226", panel: "rgba(11,18,38,.82)", text: "#fff7e0", muted: "#cbbf9f", line: "#b98a3a" };

export function box(g, x, y, w, h, r, fill, stroke, width = 2) {
  g.beginPath(); g.roundRect(x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke(); }
}
export function disc(g, x, y, r, fill, stroke, width = 2) {
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke(); }
}
export const down = (g, y, h, ...colours) => { const f = g.createLinearGradient(0, y, 0, y + h); colours.forEach((c, i) => f.addColorStop(i / (colours.length - 1), c)); return f; };

/** One line of text, made smaller if it's wider than max. */
export function text(g, s, x, y, { size = 16, weight = 600, color = C.text, align = "left", max = Infinity, outline = null, base = "middle" } = {}) {
  s = String(s);
  g.font = `${weight} ${size}px ${FONT}`;
  const wide = g.measureText(s).width;
  if (wide > max) g.font = `${weight} ${(size * max) / wide}px ${FONT}`;
  g.textAlign = align; g.textBaseline = base;
  if (outline) { g.strokeStyle = outline; g.lineWidth = size / 5; g.lineJoin = "round"; g.strokeText(s, x, y); }
  g.fillStyle = color; g.fillText(s, x, y);
}
export function wrap(g, s, width, size, weight = 500) {
  g.font = `${weight} ${size}px ${FONT}`;
  const lines = [];
  let line = "";
  for (const word of s.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > width) { lines.push(line); line = word; } else line = next;
  }
  return [...lines, line];
}
export function paragraph(g, s, x, y, width, { size = 16, color = C.text, align = "left", weight = 500 } = {}) {
  const lines = wrap(g, s, width, size, weight), step = size * 1.38;
  lines.forEach((l, i) => text(g, l, align === "center" ? x + width / 2 : x, y + step * (i + 0.5), { size, color, align, weight }));
  return lines.length * step;
}
