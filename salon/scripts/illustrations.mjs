// Dessine les illustrations de la démo (coiffures vues de dos, mèche par mèche) dans public/photos.
// Usage : node scripts/illustrations.mjs
import fs from "node:fs";
import path from "node:path";

const OUT = path.join(import.meta.dirname, "../public/photos");
const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const n = (v) => Math.round(v * 10) / 10;
const mix = (a, b, t) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
/** Courbe lissée passant près de chaque point. */
const line = (p) => {
  let d = `M${n(p[0][0])} ${n(p[0][1])}`;
  for (let i = 1; i < p.length - 1; i++) d += `Q${n(p[i][0])} ${n(p[i][1])} ${n((p[i][0] + p[i + 1][0]) / 2)} ${n((p[i][1] + p[i + 1][1]) / 2)}`;
  return d + `L${n(p.at(-1)[0])} ${n(p.at(-1)[1])}`;
};

/** Une tête de dos, 0,0 au sommet du crâne ; largeur du crâne 260, épaules vers y = 520. */
function figure({ hair, light, tip, skin, top, len = 430, flare = 1.12, wave = 0, freq = 3, jag = 5, count = 170, bun, seed = 7, part = 0 }) {
  const r = rng(seed), id = `g${seed}`;
  const at = (t, y, ph = 0, amp = wave) => {
    const k = Math.min(1, Math.max(0, y / 190)), round = Math.sqrt(1 - (1 - k) ** 2), low = Math.max(0, (y - 190) / Math.max(1, len - 190));
    const w = 138 * round * (1 + (flare - 1) * low ** 1.2);
    return [part * (1 - k) + t * w + Math.sin(ph + (y / 100) * freq) * amp * Math.min(1, y / 260), y];
  };
  const strand = (t, end, ph, amp) => { const p = [], steps = wave ? 30 : 18; for (let i = 0; i <= steps; i++) p.push(at(t, end * (i / steps) ** (wave ? 1.35 : 1.8), ph, amp)); return p; };
  let s = `<path fill="${skin}" d="M-54 300V452Q-62 492-190 527V900H190V527Q62 492 54 452V300Z"/><path fill="${top}" d="M-80 487Q0 545 80 487Q210 522 285 587Q320 627 335 1100H-335Q-320 627-285 587Q-210 522-80 487Z"/>`;
  if (len < 380) s += `<ellipse cx="-131" cy="232" rx="17" ry="32" fill="${skin}"/><ellipse cx="131" cy="232" rx="17" ry="32" fill="${skin}"/>`;
  const L = strand(-1, len, 0), R = strand(1, len, 0);
  s += `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${len}"><stop offset=".25" stop-color="${hair}"/><stop offset="1" stop-color="${tip ?? hair}"/></linearGradient></defs>`;
  s += `<path fill="url(#${id})" d="${line(L)}L${line(R.reverse()).slice(1)}Z"/>`;
  const groups = {};
  for (let i = 0; i < count; i++) {
    const t = -1 + (2 * i) / (count - 1) + (r() - 0.5) * 0.02, sheen = Math.exp(-(((t + 0.35) / 0.3) ** 2)) * 0.75 + r() * 0.35;
    const end = len + (r() - 0.5) * 2 * jag, band = Math.min(4, Math.floor(sheen * 5));
    (groups[band] ??= []).push(line(strand(Math.max(-1, Math.min(1, t)), end, wave ? t * 2.2 + Math.floor(i / 9) * 0.7 : 0, wave * (0.75 + r() * 0.5))));
  }
  for (const [b, d] of Object.entries(groups)) s += `<path fill="none" stroke-linecap="round" stroke-width="${1.3 + b * 0.25}" stroke="${mix(hair, light, 0.12 + b * 0.2)}" opacity="${tip ? 0.62 : 0.9}" d="${d.join("")}"/>`;
  if (bun) {
    s += `<g transform="translate(0 ${bun})"><circle r="82" fill="${hair}"/>`;
    for (let i = 0; i < 26; i++) { const a = r() * 6.28, q = 10 + i * 2.7, e = a + 2 + r() * 2.4; s += `<path fill="none" stroke-linecap="round" stroke-width="2" stroke="${mix(hair, light, 0.15 + r() * 0.75)}" d="M${n(Math.cos(a) * q)} ${n(Math.sin(a) * q)}A${n(q)} ${n(q * 1.02)} 0 ${e - a > 3.14 ? 1 : 0} 1 ${n(Math.cos(e) * q)} ${n(Math.sin(e) * q)}"/>`; }
    s += "</g>";
  }
  return s;
}
/** Boucles serrées : un volume rempli d'anneaux. */
function curls({ hair, light, skin, top, seed, R = 205 }) {
  const r = rng(seed);
  let s = `<path fill="${skin}" d="M-54 300V452Q-62 492-190 527V900H190V527Q62 492 54 452V300Z"/><path fill="${top}" d="M-80 487Q0 545 80 487Q210 522 285 587Q320 627 335 1100H-335Q-320 627-285 587Q-210 522-80 487Z"/>`;
  const g = {}; let edge = "";
  for (let i = 0; i < 620; i++) {
    const a = r() * 6.283, q = Math.sqrt(r()), x = Math.cos(a) * q * R, y = 190 + Math.sin(a) * q * (R + 12), c = 13 + r() * 13, u = r() * 6.28, v = u + 4.3;
    if (q > 0.86) edge += `M${n(x - c)} ${n(y)}a${n(c)} ${n(c)} 0 1 0 ${n(2 * c)} 0a${n(c)} ${n(c)} 0 1 0 ${n(-2 * c)} 0`;
    const b = Math.floor(Math.min(0.99, r() * 0.6 + Math.max(0, 0.45 - Math.hypot(x + 70, y - 90) / 420)) * 5);
    g[b] = (g[b] ?? "") + `M${n(x + Math.cos(u) * c)} ${n(y + Math.sin(u) * c)}A${n(c)} ${n(c)} 0 1 1 ${n(x + Math.cos(v) * c)} ${n(y + Math.sin(v) * c)}`;
  }
  s += `<ellipse cy="190" rx="${R}" ry="${R + 12}" fill="${hair}"/><path fill="${hair}" d="${edge}"/>`;
  for (const [b, d] of Object.entries(g)) s += `<path fill="none" stroke-linecap="round" stroke-width="2.4" stroke="${mix(hair, light, 0.1 + b * 0.2)}" d="${d}"/>`;
  return s;
}
const svg = (w, h, bg, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${bg}"/>${body}</svg>`;
const place = (x, y, k, f) => `<g transform="translate(${x} ${y}) scale(${k})">${f}</g>`;

const SAND = "#d8c8b0", PALE = "#ebe3d6", MIST = "#dcdcda", COAL = "#26282b", BLACK = "#0c0c0d", WHITE = "#f4f2ee";
const brown = { hair: "#2c1d16", light: "#9a6d4c" }, black = { hair: "#121214", light: "#5d626b" }, blond = { hair: "#8a6238", light: "#f0d3a0" }, copper = { hair: "#5e2412", light: "#d9814b" }, grey = { hair: "#5b5d61", light: "#e4e4e2" };
const S1 = "#e2bd9d", S2 = "#8d5f42", S3 = "#c99572", S4 = "#5f3d2b";
const wide = (bg, f) => svg(1200, 900, bg, place(600, 110, 1.18, f)), tall = (bg, f) => svg(800, 1000, bg, place(400, 170, 1.18, f));

const salon = () => {
  let s = `<rect y="980" width="1000" height="270" fill="#1a1b1d"/><path stroke="#34363a" stroke-width="2" d="M0 1060H1000M0 1160H1000M170 980L20 1250M390 980L330 1250M610 980L670 1250M830 980L980 1250"/>`;
  for (const [i, x] of [180, 500, 820].entries()) {
    s += `<rect x="${x - 112}" y="250" width="224" height="430" rx="112" fill="#c9b795"/><rect x="${x - 104}" y="258" width="208" height="414" rx="104" fill="#e9e2d5"/><path d="M${x - 70} 600L${x + 60} 330M${x - 40} 630L${x + 84} 372" stroke="#fff" stroke-width="${i === 1 ? 12 : 8}" opacity=".55"/>`;
    s += `<path stroke="#0c0c0d" stroke-width="3" d="M${x} 0V150"/><path d="M${x - 46} 196a46 46 0 0 1 92 0Z" fill="#0c0c0d"/><circle cx="${x}" cy="200" r="14" fill="#f7e7c4"/><rect x="${x - 130}" y="716" width="260" height="14" fill="#0c0c0d"/>`;
    s += `<rect x="${x - 72}" y="742" width="144" height="190" rx="26" fill="#0c0c0d"/><rect x="${x - 60}" y="754" width="120" height="6" rx="3" fill="#3a3c40"/><rect x="${x - 104}" y="876" width="208" height="86" rx="22" fill="#17181a"/><rect x="${x - 112}" y="840" width="26" height="90" rx="12" fill="#0c0c0d"/><rect x="${x + 86}" y="840" width="26" height="90" rx="12" fill="#0c0c0d"/><rect x="${x - 9}" y="962" width="18" height="96" fill="#9a9da2"/><ellipse cx="${x}" cy="1064" rx="78" ry="13" fill="#b9bcc0"/>`;
  }
  return svg(1000, 1250, "#cfc0a8", s);
};

const files = {
  hero: svg(2400, 1500, "#1b1c1e", `<circle cx="1640" cy="620" r="560" fill="#26282b"/>` + place(1640, 190, 2.25, figure({ ...brown, hair: "#24160f", light: "#c08a5e", skin: S1, top: "#0a0a0b", len: 440, flare: 1.2, jag: 1.5, count: 300, seed: 11 }))),
  salon: salon(),
  coupe: wide(SAND, figure({ ...brown, skin: S1, top: BLACK, len: 440, flare: 1.18, jag: 1.5, seed: 21 })),
  courte: wide(MIST, figure({ ...black, skin: S3, top: "#3a3d42", len: 335, flare: 0.62, jag: 9, count: 190, seed: 22, part: -20 })),
  brushing: wide(COAL, figure({ ...copper, skin: S1, top: SAND, len: 560, flare: 1.4, wave: 15, freq: 2.6, jag: 14, seed: 23 })),
  couleur: wide(PALE, figure({ hair: "#6b2417", light: "#e08a5a", skin: S1, top: BLACK, len: 500, flare: 1.22, jag: 4, seed: 24 })),
  balayage: wide(BLACK, figure({ hair: "#3a2416", light: "#f1d6a6", tip: "#d9ab6c", skin: S3, top: "#55585e", len: 600, flare: 1.38, wave: 10, freq: 2.1, jag: 16, seed: 25 })),
  soin: wide("#b9a68a", figure({ ...black, light: "#8b929c", skin: S2, top: WHITE, len: 620, flare: 1.2, jag: 3, count: 210, seed: 26 })),
  camille: tall(SAND, figure({ ...brown, skin: S1, top: BLACK, len: 415, flare: 1.14, jag: 1.5, seed: 31, part: 25 })),
  idris: tall("#c9cac9", figure({ ...black, skin: S2, top: BLACK, len: 318, flare: 0.6, jag: 6, count: 190, seed: 32 })),
  leonie: tall(COAL, figure({ ...blond, skin: S1, top: WHITE, len: 575, flare: 1.35, wave: 11, freq: 2.3, jag: 12, seed: 33 })),
  "galerie-1": svg(1200, 1200, SAND, place(600, 170, 1.55, figure({ ...brown, skin: S3, top: BLACK, len: 430, flare: 1.22, jag: 1.2, count: 230, seed: 41 }))),
  "galerie-2": svg(1200, 1200, "#c9b08a", place(600, 170, 1.55, curls({ hair: "#1d1310", light: "#8f6146", skin: S4, top: WHITE, seed: 42 }))),
  "galerie-3": svg(1200, 1200, MIST, place(600, 170, 1.55, figure({ ...grey, skin: S1, top: BLACK, len: 350, flare: 0.5, jag: 4, bun: 372, seed: 43 }))),
};
fs.mkdirSync(OUT, { recursive: true });
for (const [name, body] of Object.entries(files)) fs.writeFileSync(path.join(OUT, `${name}.svg`), body);
