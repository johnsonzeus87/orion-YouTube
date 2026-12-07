// 🎧 Daily ambient video recipe. Pure: a day → that day's video
// recipe. Every sound is generated from scratch by ffmpeg (noise sources shaped by filters, slow random drifts), so no
// stock clip, no licensed track and no looped sample is in any video: each day's mix has its own seed, levels,
// filter cutoffs and drift periods, and nothing repeats over the hours. scripts/ambient/render.mjs turns a recipe into
// the 10-hour MP4, the thumbnail and the title/description/tags; .github/workflows/ambient.yml runs it nightly.

/** Small, seeded random numbers (mulberry32), so a day always gives the same recipe */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const seedOf = (day) => [...day].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 2166136261);

const between = (r, lo, hi, dp = 2) => Number((lo + r() * (hi - lo)).toFixed(dp));
const pick = (r, list) => list[Math.floor(r() * list.length)];

/** A slow drift on a layer's level so the mix keeps changing for hours: 0..1 depth, minutes per swing */
const drift = (r, depth, minLo, minHi) => {
  const period = between(r, minLo * 60, minHi * 60, 0);
  const phase = between(r, 0, 6.28);
  const d = Math.min(0.9, depth);
  return `volume='${(1 - d / 2).toFixed(3)}+${(d / 2).toFixed(3)}*sin(2*PI*t/${period}+${phase})':eval=frame`;
};

/** The sounds it can make, each a list of layers (an ffmpeg source + its filters) */
export const THEMES = {
  brown: {
    title: "Deep Brown Noise", words: "deep, warm brown noise", palette: [["0b0712", "3a1d0e"], ["120a06", "4a2a14"], ["07060a", "2b1a12"]],
    layers: (r) => [
      { src: `anoisesrc=color=brown:amplitude=${between(r, 0.55, 0.75)}:seed=${Math.floor(r() * 1e9)}`, fx: [`lowpass=f=${between(r, 280, 620, 0)}`, drift(r, 0.25, 17, 41)] },
      { src: `anoisesrc=color=pink:amplitude=${between(r, 0.06, 0.12)}:seed=${Math.floor(r() * 1e9)}`, fx: [`lowpass=f=${between(r, 900, 1600, 0)}`, drift(r, 0.5, 23, 59)] },
    ],
  },
  rain: {
    title: "Heavy Rain", words: "steady heavy rain", palette: [["050b14", "14324a"], ["03070d", "1d2f3f"], ["0a0f14", "26394a"]],
    layers: (r) => [
      { src: `anoisesrc=color=white:amplitude=${between(r, 0.18, 0.28)}:seed=${Math.floor(r() * 1e9)}`, fx: [`highpass=f=${between(r, 700, 1400, 0)}`, `lowpass=f=${between(r, 6000, 9500, 0)}`, `tremolo=f=${between(r, 5, 9)}:d=${between(r, 0.15, 0.3)}`, drift(r, 0.45, 9, 27)] },
      { src: `anoisesrc=color=pink:amplitude=${between(r, 0.2, 0.32)}:seed=${Math.floor(r() * 1e9)}`, fx: [`bandpass=f=${between(r, 400, 900, 0)}:width_type=o:w=2`, drift(r, 0.35, 13, 37)] },
      { src: `anoisesrc=color=brown:amplitude=${between(r, 0.25, 0.4)}:seed=${Math.floor(r() * 1e9)}`, fx: [`lowpass=f=${between(r, 150, 260, 0)}`, drift(r, 0.5, 19, 53)] },
    ],
  },
  ocean: {
    title: "Ocean Waves", words: "slow ocean waves rolling in", palette: [["02121a", "0f3d4f"], ["031018", "164a5c"], ["06141b", "1e5466"]],
    layers: (r) => {
      const wave = between(r, 8, 13), wave2 = between(r, 11, 17);
      return [
        { src: `anoisesrc=color=brown:amplitude=${between(r, 0.5, 0.7)}:seed=${Math.floor(r() * 1e9)}`, fx: [`lowpass=f=${between(r, 700, 1200, 0)}`, `volume='0.15+0.85*pow(sin(PI*t/${wave}),4)':eval=frame`] },
        { src: `anoisesrc=color=pink:amplitude=${between(r, 0.18, 0.28)}:seed=${Math.floor(r() * 1e9)}`, fx: [`highpass=f=${between(r, 900, 1500, 0)}`, `lowpass=f=${between(r, 5000, 8000, 0)}`, `volume='0.1+0.9*pow(sin(PI*t/${wave2}+1.3),6)':eval=frame`] },
        { src: `anoisesrc=color=brown:amplitude=${between(r, 0.15, 0.25)}:seed=${Math.floor(r() * 1e9)}`, fx: [`lowpass=f=${between(r, 90, 160, 0)}`, drift(r, 0.4, 21, 47)] },
      ];
    },
  },
  fan: {
    title: "Box Fan White Noise", words: "a steady box fan", palette: [["0c0c0f", "2e3138"], ["0a0b0e", "353943"], ["101114", "3d424c"]],
    layers: (r) => [
      { src: `anoisesrc=color=pink:amplitude=${between(r, 0.4, 0.55)}:seed=${Math.floor(r() * 1e9)}`, fx: [`bandpass=f=${between(r, 350, 700, 0)}:width_type=o:w=3`, `tremolo=f=${between(r, 14, 22)}:d=${between(r, 0.04, 0.09)}`, drift(r, 0.12, 29, 61)] },
      { src: `sine=frequency=${between(r, 58, 62, 1)}:sample_rate=48000`, fx: [`volume=${between(r, 0.015, 0.03, 3)}`] },
      { src: `anoisesrc=color=brown:amplitude=${between(r, 0.2, 0.3)}:seed=${Math.floor(r() * 1e9)}`, fx: [`lowpass=f=${between(r, 180, 300, 0)}`] },
    ],
  },
  space: {
    title: "Deep Space Hum", words: "a deep starship hum drifting through space", palette: [["05030f", "1c1145"], ["02020a", "231a5c"], ["070512", "2d1b4f"]],
    layers: (r) => {
      const f = between(r, 48, 62, 1);
      return [
        { src: `anoisesrc=color=brown:amplitude=${between(r, 0.4, 0.6)}:seed=${Math.floor(r() * 1e9)}`, fx: [`lowpass=f=${between(r, 120, 220, 0)}`, drift(r, 0.35, 15, 43)] },
        { src: `sine=frequency=${f}:sample_rate=48000`, fx: [`volume=${between(r, 0.05, 0.09, 3)}`, drift(r, 0.6, 7, 19)] },
        { src: `sine=frequency=${(f + between(r, 0.2, 0.6)).toFixed(2)}:sample_rate=48000`, fx: [`volume=${between(r, 0.04, 0.07, 3)}`] },
        { src: `anoisesrc=color=pink:amplitude=${between(r, 0.04, 0.08)}:seed=${Math.floor(r() * 1e9)}`, fx: [`bandpass=f=${between(r, 1500, 3000, 0)}:width_type=o:w=1`, drift(r, 0.7, 11, 31)] },
      ];
    },
  },
  pink: {
    title: "Soft Pink Noise", words: "soft pink noise", palette: [["12060c", "4a1a33"], ["0e050b", "3d1530"], ["14080f", "52203a"]],
    layers: (r) => [
      { src: `anoisesrc=color=pink:amplitude=${between(r, 0.35, 0.5)}:seed=${Math.floor(r() * 1e9)}`, fx: [`lowpass=f=${between(r, 3500, 6000, 0)}`, drift(r, 0.2, 19, 47)] },
      { src: `anoisesrc=color=brown:amplitude=${between(r, 0.2, 0.3)}:seed=${Math.floor(r() * 1e9)}`, fx: [`lowpass=f=${between(r, 200, 400, 0)}`, drift(r, 0.4, 27, 63)] },
    ],
  },
};
export const THEME_ORDER = ["brown", "rain", "ocean", "space", "fan", "pink"];
const PURPOSES = ["Sleep", "Deep Focus", "Studying", "Relaxation", "Calm", "Sleep"];

/** Days since 2026-01-01 (UTC), so the themes rotate and no theme repeats within six days */
const dayIndex = (day) => Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000) - Math.floor(Date.parse("2026-01-01T00:00:00Z") / 86_400_000);

/** The day's recipe: theme, layers (with that day's own numbers), look, words */
export function recipe(day, hours = 10) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error(`bad day ${day}`);
  const r = rng(seedOf(day));
  const n = dayIndex(day);
  const key = THEME_ORDER[((n % THEME_ORDER.length) + THEME_ORDER.length) % THEME_ORDER.length];
  const theme = THEMES[key];
  const purpose = PURPOSES[(((n * 5) % PURPOSES.length) + PURPOSES.length) % PURPOSES.length];
  const [c0, c1] = pick(r, theme.palette);
  const layers = theme.layers(r);
  const h = hours === 1 ? "1 Hour" : `${hours} Hours`;
  const title = `${theme.title} for ${purpose} | ${h}`;
  return {
    day, key, hours, seconds: Math.round(hours * 3600), layers, colors: [c0, c1], title,
    thumb: { big: theme.title.toUpperCase(), small: `${h.toUpperCase()} · ${purpose.toUpperCase()}` },
    description: [
      `${hours} hours of ${theme.words}, made for ${purpose.toLowerCase()}.`,
      "",
      "Every sound in this video was generated and mixed originally for this channel. It is not a stock recording or a short clip on repeat: the layers drift slowly on their own over the hours, and every day's video is a new mix.",
      "",
      "Turn the brightness down, set the volume low, and let it run.",
    ].join("\n"),
    tags: [theme.title.toLowerCase(), `${theme.title.toLowerCase()} ${hours} hours`, `${purpose.toLowerCase()} sounds`, "ambient sound", "white noise", "sleep sounds", "focus sounds", "study sounds", "relaxing sounds", `${h.toLowerCase()}`],
  };
}

/** Every video lands at the same loudness, quiet enough to sleep to */
export const TARGET_LUFS = -22;

/** The ffmpeg audio graph for a recipe: every layer, mixed, levelled by gainDb, faded in and out, limited */
export function audioGraph(rec, gainDb = 0) {
  const parts = rec.layers.map((l, i) => `${l.src}:duration=${rec.seconds}${l.src.startsWith("sine") ? "" : ":sample_rate=48000"},${l.fx.join(",")}[l${i}]`);
  const ins = rec.layers.map((_, i) => `[l${i}]`).join("");
  const fade = Math.min(10, Math.floor(rec.seconds / 4));
  parts.push(`${ins}amix=inputs=${rec.layers.length}:normalize=0,volume=${gainDb.toFixed(2)}dB,afade=t=in:d=${fade},afade=t=out:st=${rec.seconds - fade}:d=${fade},alimiter=limit=0.7,aformat=sample_fmts=fltp:channel_layouts=stereo[a]`);
  return parts.join(";");
}
