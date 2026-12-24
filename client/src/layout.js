// Where everything goes, for the three shapes of screen: a desktop, a phone on its side and a phone upright. Each is drawn
// at its own size here, and scaled to fit the window.
const reels = (x, y, w, h, gap, frame = 6) => ({ x, y, w, h, gap, frame, width: w * 5 + gap * 4, height: h * 3 });

export const LAYOUTS = {
  desktop: {
    w: 1280, h: 720, font: 18, reels: reels(292, 128, 134, 138, 6, 14),
    top: { x: 0, y: 0, w: 1280, h: 44, font: 15, rows: 1, r: 19 }, logo: { x: 146, y: 92, w: 260, size: 34, lines: 2 },
    jackpot: { x: 440, y: 50, w: 400, h: 60 }, feature: { x: 22, y: 150, w: 246, h: 390 },
    pots: [{ x: 60, y: 146, w: 172, h: 128 }, { x: 60, y: 282, w: 172, h: 128 }, { x: 60, y: 418, w: 172, h: 128 }],
    message: { x: 640, y: 576, w: 690, size: 26 }, spin: { x: 1130, y: 330, r: 82 }, auto: { x: 1130, y: 470, r: 38 },
    balance: { x: 292, y: 610, w: 210, h: 66 }, stake: { x: 520, y: 604, w: 240, h: 78 }, win: { x: 778, y: 610, w: 210, h: 66 }, note: { x: 640, y: 704 },
    panel: { x: 130, y: 44, w: 1020, h: 632 }, box: { w: 620 }, test: { x: 1130, y: 90, w: 110, h: 40 },
  },
  landscape: {
    w: 844, h: 390, font: 13, reels: reels(196, 70, 86, 76, 4),
    top: { x: 0, y: 0, w: 844, h: 30, font: 11, rows: 1, r: 13.5 }, logo: { x: 98, y: 48, w: 176, size: 17, lines: 1 },
    jackpot: { x: 290, y: 32, w: 264, h: 30 }, feature: { x: 10, y: 66, w: 176, h: 232 },
    pots: [{ x: 48, y: 62, w: 100, h: 76 }, { x: 48, y: 142, w: 100, h: 76 }, { x: 48, y: 222, w: 100, h: 76 }],
    message: { x: 419, y: 316, w: 440, size: 16 }, spin: { x: 742, y: 172, r: 50 }, auto: { x: 742, y: 256, r: 25 },
    balance: { x: 196, y: 330, w: 140, h: 42 }, stake: { x: 346, y: 328, w: 146, h: 46 }, win: { x: 502, y: 330, w: 140, h: 42 }, note: { x: 742, y: 380 },
    panel: { x: 16, y: 8, w: 812, h: 374 }, box: { w: 480 }, test: { x: 706, y: 48, w: 72, h: 30 },
  },
  portrait: {
    w: 390, h: 844, font: 14, reels: reels(9, 278, 72, 84, 3),
    top: { x: 0, y: 0, w: 390, h: 68, font: 11.5, rows: 2, r: 17 }, logo: { x: 195, y: 87, w: 330, size: 23, lines: 1 },
    jackpot: { x: 65, y: 106, w: 260, h: 42 }, feature: { x: 20, y: 152, w: 350, h: 118 },
    pots: [{ x: 14, y: 154, w: 112, h: 112 }, { x: 139, y: 154, w: 112, h: 112 }, { x: 264, y: 154, w: 112, h: 112 }],
    message: { x: 195, y: 555, w: 370, size: 19 }, spin: { x: 195, y: 650, r: 62 }, auto: { x: 322, y: 650, r: 32 },
    balance: { x: 9, y: 740, w: 118, h: 58 }, stake: { x: 133, y: 736, w: 124, h: 66 }, win: { x: 263, y: 740, w: 118, h: 58 }, note: { x: 195, y: 826 },
    panel: { x: 6, y: 8, w: 378, h: 828 }, box: { w: 360 }, test: { x: 32, y: 632, w: 72, h: 36 },
  },
};

export function layoutFor(width, height) {
  const name = width / height < 0.9 ? "portrait" : height < 500 ? "landscape" : "desktop", L = LAYOUTS[name];
  const scale = Math.min(width / L.w, height / L.h);
  return { name, ...L, scale, left: (width - L.w * scale) / 2, up: (height - L.h * scale) / 2 };
}
