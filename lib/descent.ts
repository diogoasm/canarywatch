// The homepage's descent: the background darkens from the paper (#F7F5F0)
// through sand and a deep brown to the closing section's near-black
// (#1A1A1A) as you scroll, like going down a mine. Warm all the way, so it
// never passes through a flat grey. One colour fills the screen at a time,
// and every text colour is worked out against it so it keeps 4.5:1,
// wherever the scroll is.
//
// Text is dark until the background passes the point where light text reads
// better, then light. Around that point only pure black or white reach 4.5:1,
// so each colour slides toward black or white just as far as it has to.

type Rgb = [number, number, number];

const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
const toHex = (c: Rgb) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
const mix = (a: Rgb, b: Rgb, t: number): Rgb => a.map((v, i) => v + (b[i] - v) * t) as Rgb;

function luminance([r, g, b]: Rgb): number {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const MIN_CONTRAST = 4.6; // 4.5, with a little room for rounding
const BLACK: Rgb = [0, 0, 0];
const WHITE: Rgb = [255, 255, 255];

/** `preferred`, moved toward `limit` only as far as 4.5:1 on `bg` needs. */
function readable(preferred: Rgb, limit: Rgb, bg: Rgb): Rgb {
  for (let t = 0; t <= 1; t += 0.02) {
    const c = mix(preferred, limit, t);
    if (contrast(c, bg) >= MIN_CONTRAST) return c;
  }
  return limit;
}

// Depth (0 = the surface, 1 = the bottom) → background.
const PATH: [depth: number, color: Rgb][] = [
  [0, hex("#F7F5F0")], // paper
  [0.2, hex("#E9DFCD")], // sand
  [0.75, hex("#4A3B2C")], // deep brown
  [1, hex("#1A1A1A")], // the closing section
];

function backgroundAt(depth: number): Rgb {
  for (let i = 1; i < PATH.length; i++) {
    const [d1, c1] = PATH[i];
    if (depth <= d1) {
      const [d0, c0] = PATH[i - 1];
      return mix(c0, c1, (depth - d0) / (d1 - d0));
    }
  }
  return PATH[PATH.length - 1][1];
}

// Each text colour on the light page, and the one it becomes on the dark.
const TOKENS: Record<string, [light: string, dark: string]> = {
  "--ink": ["#1A1A1A", "#F7F5F0"],
  "--ink-2": ["#6B6B6B", "#B0B0B0"],
  "--ink-red": ["#C42B2B", "#FF8A80"],
  "--ink-gold": ["#86670F", "#F5C842"],
  "--ink-green": ["#1E7650", "#6FD3A0"],
};

/** The CSS variables for a depth, 0 (the surface) to 1 (the bottom). */
export function descentColors(depth: number): Record<string, string> {
  const bg = backgroundAt(Math.min(1, Math.max(0, depth)));
  const darkText = contrast(BLACK, bg) >= contrast(WHITE, bg);
  const limit = darkText ? BLACK : WHITE;

  const vars: Record<string, string> = { "--bg": toHex(bg) };
  for (const [name, [light, dark]] of Object.entries(TOKENS)) {
    vars[name] = toHex(readable(hex(darkText ? light : dark), limit, bg));
  }
  // Not text: rules a little off the background, field edges at 3:1.
  vars["--rule"] = toHex(mix(bg, limit, darkText ? 0.1 : 0.16));
  vars["--field"] = toHex(mix(bg, hex(vars["--ink"]), 0.55));
  vars["--hover"] = toHex(mix(bg, limit, 0.05));
  return vars;
}
