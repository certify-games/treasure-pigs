// The artwork, drawn for this game as SVG. Symbols are 100 by 100.
const svg = (body, w = 100, h = 100, defs = "") => `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 4}" height="${h * 4}" viewBox="0 0 ${w} ${h}"><defs>${defs}
<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3a6"/><stop offset=".45" stop-color="#fbbf24"/><stop offset="1" stop-color="#b45309"/></linearGradient>
<radialGradient id="pig" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#ffd3dc"/><stop offset=".6" stop-color="#f9a3b8"/><stop offset="1" stop-color="#e07795"/></radialGradient>
<radialGradient id="boar" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#fff7c2"/><stop offset=".55" stop-color="#fbbf24"/><stop offset="1" stop-color="#b45309"/></radialGradient>
</defs>${body}</svg>`;

/** A pig's head, centred on (50, 58). */
const pig = ({ skin = "pig", line = "#8f3350", snout = "#f7819f", eyes = true } = {}) => `
<g stroke="${line}" stroke-width="2" stroke-linejoin="round">
<path d="M22 44 Q14 22 24 20 Q38 24 42 34Z" fill="url(#${skin})"/><path d="M78 44 Q86 22 76 20 Q62 24 58 34Z" fill="url(#${skin})"/>
<ellipse cx="50" cy="58" rx="33" ry="30" fill="url(#${skin})"/>
<ellipse cx="50" cy="67" rx="15" ry="11" fill="${snout}"/></g>
<ellipse cx="44.5" cy="67" rx="2.8" ry="4.2" fill="${line}"/><ellipse cx="55.5" cy="67" rx="2.8" ry="4.2" fill="${line}"/>
<path d="M39 81 Q50 87 61 81" fill="none" stroke="${line}" stroke-width="2.4" stroke-linecap="round"/>
${eyes ? eye(37) + eye(63) : ""}`;
const eye = (x) => `<ellipse cx="${x}" cy="52" rx="5" ry="6" fill="#fff"/><circle cx="${x}" cy="53" r="3" fill="#1e1b2e"/><circle cx="${x + 1}" cy="51.6" r="1.1" fill="#fff"/>`;
const skull = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})" fill="#f8fafc"><path d="M-12 8 L12 -8 M-12 -8 L12 8" stroke="#f8fafc" stroke-width="3.4" stroke-linecap="round"/><ellipse rx="8" ry="7.4"/><ellipse cx="0" cy="3.4" rx="4" ry="2.6" fill="#cbd5e1"/><circle cx="-3.2" cy="-1.6" r="1.9" fill="#111827"/><circle cx="3.2" cy="-1.6" r="1.9" fill="#111827"/><circle cx="-1.4" cy="3.4" r=".8" fill="#111827"/><circle cx="1.4" cy="3.4" r=".8" fill="#111827"/><path d="M-8 -5 L-9 -11 L-3 -7Z M8 -5 L9 -11 L3 -7Z"/></g>`;
const ribbon = (text, y = 84, fill = "#b91c1c") => `<path d="M6 ${y - 9} h88 l-7 9 l7 9 h-88 l7 -9z" fill="${fill}" stroke="#fde68a" stroke-width="1.6"/><text x="50" y="${y + 5}" text-anchor="middle" font-family="Trebuchet MS, Verdana, DejaVu Sans, sans-serif" font-weight="900" font-size="14" fill="#fff7d6" textLength="${Math.min(62, text.length * 11)}" lengthAdjust="spacingAndGlyphs">${text}</text>`;
const letter = (ch, a, b) => svg(`<text x="50" y="80" text-anchor="middle" font-family="Georgia, DejaVu Serif, serif" font-weight="900" font-size="84" fill="url(#l)" stroke="#2b1408" stroke-width="7" paint-order="stroke" stroke-linejoin="round">${ch}</text><path d="M24 91 h52" stroke="${a}" stroke-width="4" stroke-linecap="round"/>`, 100, 100,
  `<linearGradient id="l" x1="0" y1="0" x2="0" y2="1"><stop offset=".15" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`);
const gem = (light, mid, dark) => svg(`<g stroke="#fff" stroke-opacity=".55" stroke-width="1.4" stroke-linejoin="round"><path d="M28 18 H72 L92 42 L50 90 L8 42Z" fill="${mid}"/><path d="M28 18 L36 42 L50 18 L64 42 L72 18" fill="${light}"/><path d="M8 42 H36 L50 90Z" fill="${dark}"/><path d="M36 42 H64 L50 90Z" fill="${mid}"/><path d="M64 42 H92 L50 90Z" fill="${dark}"/><path d="M28 18 L8 42 H36Z" fill="${mid}"/><path d="M72 18 L92 42 H64Z" fill="${mid}"/><path d="M36 42 L50 18 L64 42Z" fill="${light}"/></g><path d="M30 24 L22 35" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M28 18 H72 L92 42 L50 90 L8 42Z" fill="none" stroke="#1e1b2e" stroke-width="3" stroke-linejoin="round"/>`);

export const GEMS = { ruby: ["#fda4af", "#f43f5e", "#9f1239"], emerald: ["#a7f3d0", "#10b981", "#065f46"], sapphire: ["#bfdbfe", "#3b82f6", "#1e3a8a"] };
export const SYMBOL_ART = {
  P: svg(`${pig({ eyes: false })}${eye(63)}<ellipse cx="37" cy="52" rx="8" ry="8.5" fill="#111827"/><path d="M18 42 L82 50" stroke="#111827" stroke-width="2.6"/>
    <path d="M10 36 Q18 12 34 16 Q50 2 66 16 Q82 12 90 36 Q50 24 10 36Z" fill="#1f2937" stroke="#fbbf24" stroke-width="2.6" stroke-linejoin="round"/>${skull(50, 20, 0.85)}<circle cx="80" cy="70" r="4.4" fill="none" stroke="url(#gold)" stroke-width="2.4"/>`),
  T: svg(`<path d="M30 88 Q24 60 36 40 Q62 34 72 56 Q76 78 58 90Z" fill="#16a34a" stroke="#14532d" stroke-width="2.4"/><path d="M56 48 Q86 60 74 92 Q58 82 52 62Z" fill="#2563eb" stroke="#1e3a8a" stroke-width="2.2"/><path d="M58 58 Q74 68 70 84" stroke="#facc15" stroke-width="4" fill="none" stroke-linecap="round"/>
    <circle cx="42" cy="32" r="21" fill="#ef4444" stroke="#7f1d1d" stroke-width="2.4"/><path d="M44 14 Q54 2 62 8 Q56 14 56 20Z" fill="#facc15" stroke="#a16207" stroke-width="1.6"/><ellipse cx="38" cy="30" rx="9" ry="10" fill="#fff"/><circle cx="36" cy="30" r="4.4" fill="#111827"/><circle cx="37.4" cy="28.4" r="1.5" fill="#fff"/>
    <path d="M24 30 Q6 32 12 52 Q20 46 28 46Z" fill="#fbbf24" stroke="#92400e" stroke-width="2.2" stroke-linejoin="round"/><path d="M34 90 v6 M46 91 v5" stroke="#f59e0b" stroke-width="4" stroke-linecap="round"/>`),
  M: svg(`<path d="M12 24 Q30 14 50 24 T88 22 V78 Q70 88 50 78 T12 80Z" fill="#f2d6a2" stroke="#7c4a1e" stroke-width="3" stroke-linejoin="round"/><path d="M12 24 Q20 30 12 36 M88 22 Q80 28 88 34 M12 80 Q20 74 12 66 M88 78 Q80 72 88 64" fill="none" stroke="#c49a5f" stroke-width="2.4"/>
    <path d="M22 66 Q30 48 42 54 T62 42" fill="none" stroke="#7c2d12" stroke-width="3.4" stroke-dasharray="6 5" stroke-linecap="round"/><path d="M62 28 L80 46 M80 28 L62 46" stroke="#dc2626" stroke-width="6.5" stroke-linecap="round"/><path d="M24 34 l6 -7 6 7z M33 38 l5 -6 5 6z" fill="#8a5a2b"/><path d="M58 68 q5 -5 10 0 t10 0" fill="none" stroke="#2563eb" stroke-width="2.6"/>`),
  C: svg(`<circle cx="50" cy="54" r="36" fill="url(#gold)" stroke="#78350f" stroke-width="3"/><circle cx="50" cy="12" r="7" fill="none" stroke="#b45309" stroke-width="4"/><circle cx="50" cy="54" r="27" fill="#e0f2fe" stroke="#78350f" stroke-width="2"/>
    <g stroke="#334155" stroke-width="2.6" stroke-linecap="round"><path d="M50 30v5M50 73v5M26 54h5M69 54h5"/></g><path d="M66 38 L55 59 L45 49Z" fill="#dc2626"/><path d="M34 70 L55 59 L45 49Z" fill="#1e3a8a"/><circle cx="50" cy="54" r="4" fill="#fbbf24" stroke="#78350f" stroke-width="1.4"/><path d="M30 38 Q38 28 48 28" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>`),
  A: letter("A", "#fca5a5", "#dc2626"), K: letter("K", "#fcd34d", "#ea580c"), Q: letter("Q", "#d8b4fe", "#9333ea"), J: letter("J", "#93c5fd", "#0284c7"),
  W: svg(`<path d="M17 6 V94" stroke="#78350f" stroke-width="6" stroke-linecap="round"/><circle cx="17" cy="6" r="5" fill="url(#gold)"/><path d="M20 12 Q38 4 56 12 T92 10 V60 Q74 70 56 60 T20 62Z" fill="#111827" stroke="#fbbf24" stroke-width="2.6" stroke-linejoin="round"/>${skull(56, 36, 1.6)}${ribbon("WILD", 82)}`),
  O: svg(`<circle cx="50" cy="50" r="43" fill="url(#gold)" stroke="#78350f" stroke-width="3"/><circle cx="50" cy="50" r="35" fill="none" stroke="#92400e" stroke-width="2" stroke-dasharray="3 4"/><g opacity=".45" fill="#92400e"><path d="M33 26 L30 14 L41 20Z M67 26 L70 14 L59 20Z"/><ellipse cx="50" cy="31" rx="13" ry="8.5"/></g><ellipse cx="45.5" cy="31" rx="2.2" ry="3.4" fill="#fde68a"/><ellipse cx="54.5" cy="31" rx="2.2" ry="3.4" fill="#fde68a"/><path d="M20 34 Q28 18 42 14" stroke="#fffbe0" stroke-width="4" fill="none" stroke-linecap="round"/>`),
  S: svg(`<g transform="translate(-3 -14) scale(.94)">${pig()}<path d="M19 42 Q50 16 81 42 Q50 34 19 42Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="2"/><circle cx="36" cy="33" r="2.4" fill="#fff"/><circle cx="50" cy="30" r="2.4" fill="#fff"/><circle cx="64" cy="33" r="2.4" fill="#fff"/></g>
    <path d="M62 48 Q70 54 78 48 Q98 62 92 84 Q72 92 56 84 Q48 64 62 48Z" fill="#c08a4a" stroke="#5b3413" stroke-width="2.4"/><path d="M60 50 h20" stroke="#5b3413" stroke-width="4" stroke-linecap="round"/><circle cx="73" cy="67" r="8" fill="url(#gold)" stroke="#78350f" stroke-width="1.6"/>${ribbon("COLLECT", 88, "#047857")}`),
  R: gem(...GEMS.ruby), E: gem(...GEMS.emerald), B: gem(...GEMS.sapphire),
  G: svg(`<g fill="#fde047" opacity=".55">${Array.from({ length: 12 }, (_, i) => `<path d="M50 54 L46 2 L54 2Z" transform="rotate(${i * 30} 50 54)"/>`).join("")}</g>${pig({ skin: "boar", line: "#78350f", snout: "#fcd34d" })}
    <path d="M38 80 Q31 78 32 70 M62 80 Q69 78 68 70" stroke="#fffbeb" stroke-width="4.4" fill="none" stroke-linecap="round"/><path d="M28 32 L24 8 L38 20 L50 4 L62 20 L76 8 L72 32Z" fill="url(#gold)" stroke="#78350f" stroke-width="2.4" stroke-linejoin="round"/><circle cx="50" cy="24" r="4" fill="#e11d48"/><circle cx="35" cy="26" r="3" fill="#2563eb"/><circle cx="65" cy="26" r="3" fill="#10b981"/>`),
};

/** A pot's empty cauldron, 120 by 100. Its gems are drawn behind the rim. */
export const POT_ART = Object.fromEntries(Object.entries(GEMS).map(([name, [light, mid, dark]]) => [name, svg(`<path d="M22 88 l-6 9 M98 88 l6 9" stroke="#0f172a" stroke-width="8" stroke-linecap="round"/><path d="M12 40 Q4 94 42 95 H78 Q116 94 108 40Z" fill="url(#p)" stroke="#0f172a" stroke-width="3"/><rect x="5" y="32" width="110" height="13" rx="6.5" fill="${mid}" stroke="#0f172a" stroke-width="2.6"/><path d="M14 36 h60" stroke="${light}" stroke-width="3" stroke-linecap="round"/>`, 120, 100,
  `<linearGradient id="p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${mid}"/><stop offset=".35" stop-color="${dark}"/><stop offset="1" stop-color="#111827"/></linearGradient>`)]));

/** The cove behind the reels, 1600 by 900: sunset, or night for a bonus round. */
const cove = (sky, sea, glow) => svg(`<rect width="1600" height="900" fill="url(#s)"/><circle cx="1180" cy="430" r="150" fill="${glow}" opacity=".9"/><circle cx="1180" cy="430" r="260" fill="${glow}" opacity=".18"/>
  <g fill="#fff" opacity=".22"><ellipse cx="300" cy="150" rx="150" ry="24"/><ellipse cx="390" cy="125" rx="90" ry="22"/><ellipse cx="860" cy="220" rx="170" ry="20"/><ellipse cx="1420" cy="120" rx="130" ry="20"/></g>
  <rect y="520" width="1600" height="380" fill="url(#w)"/><g stroke="${glow}" stroke-width="5" opacity=".35" stroke-linecap="round"><path d="M1060 545h240M1100 575h160M1040 612h280M1120 655h120"/></g>
  <g fill="#10192e" opacity=".85"><path d="M1290 512 h170 l-26 34 h-118z"/><path d="M1370 512 V380 M1330 512 V415 M1415 512 V420" stroke="#10192e" stroke-width="7"/><path d="M1374 388 q48 34 0 70z M1334 420 q34 28 0 56z M1419 426 q32 26 0 52z"/></g>
  <path d="M0 560 Q160 470 330 545 Q430 590 520 600 L0 640Z" fill="#14213a"/><path d="M150 530 Q180 400 236 330" stroke="#0d1628" stroke-width="20" fill="none"/><g fill="#0f2a2a"><path d="M236 332 Q160 270 90 330 Q170 310 236 340Z"/><path d="M236 332 Q200 230 120 220 Q190 260 230 340Z"/><path d="M236 332 Q300 250 380 290 Q300 290 240 342Z"/><path d="M236 332 Q250 230 330 200 Q280 260 244 340Z"/><path d="M236 332 Q300 330 350 400 Q290 360 236 344Z"/></g>
  <path d="M0 790 Q300 700 700 780 T1600 760 V900 H0Z" fill="#c98d4b"/><path d="M0 830 Q400 760 900 830 T1600 810 V900 H0Z" fill="#a86f35"/>`, 1600, 900,
  `<linearGradient id="s" x1="0" y1="0" x2="0" y2="1">${sky.map((c, i) => `<stop offset="${(i / (sky.length - 1)) * 0.6}" stop-color="${c}"/>`).join("")}</linearGradient><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sea[0]}"/><stop offset="1" stop-color="${sea[1]}"/></linearGradient>`)
  .replace('width="6400" height="3600"', 'width="1600" height="900"');
export const SCENES = {
  base: cove(["#27336e", "#7b3f7d", "#f08a5d", "#ffd08a"], ["#2a6f97", "#123a5c"], "#ffe3a3"),
  ruby: cove(["#25051c", "#5f0f34", "#b4234f"], ["#5b1537", "#1f0716"], "#ff9db0"),
  emerald: cove(["#04201c", "#075045", "#189377"], ["#0a5b4d", "#03201c"], "#a7f3d0"),
  sapphire: cove(["#060d2e", "#132e7a", "#2f6fd0"], ["#123a80", "#061333"], "#bfdbfe"),
};

const load = (markup) => new Promise((done, fail) => {
  const img = new Image();
  img.onload = () => done(img);
  img.onerror = () => fail(new Error("A picture didn't load"));
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(markup);
});
const loadAll = async (set) => Object.fromEntries(await Promise.all(Object.entries(set).map(async ([k, v]) => [k, await load(v)])));
export async function loadArt() {
  const [symbols, pots, scenes] = await Promise.all([loadAll(SYMBOL_ART), loadAll(POT_ART), loadAll(SCENES)]);
  return { symbols, pots, scenes };
}
