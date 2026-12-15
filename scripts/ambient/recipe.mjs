// 🎧 Daily ambient video recipe (noise beds and sound effects: thunder, fire crackle, wind gusts, a stream, train wheels). Pure: a day → that day's video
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
  thunder: {
    title: "Thunderstorm", words: "a rolling thunderstorm with steady rain", palette: [["04060c", "1b2438"], ["05070e", "232a44"], ["03050a", "1a2233"]],
    layers: (r) => {
      // two slow waves of different lengths only line up now and then, so the rumbles come at uneven gaps
      const p1 = between(r, 47, 83, 0), p2 = between(r, 131, 197, 0);
      return [
        { src: `anoisesrc=color=white:amplitude=${between(r, 0.14, 0.22)}:seed=${Math.floor(r() * 1e9)}`, fx: [`highpass=f=${between(r, 800, 1500, 0)}`, `lowpass=f=${between(r, 6000, 9000, 0)}`, `tremolo=f=${between(r, 5, 9)}:d=${between(r, 0.15, 0.3)}`, drift(r, 0.5, 9, 27)] },
        { src: `anoisesrc=color=pink:amplitude=${between(r, 0.16, 0.26)}:seed=${Math.floor(r() * 1e9)}`, fx: [`bandpass=f=${between(r, 400, 800, 0)}:width_type=o:w=2`, drift(r, 0.4, 13, 37)] },
        { src: `anoisesrc=color=brown:amplitude=${between(r, 0.75, 0.95)}:seed=${Math.floor(r() * 1e9)}`, fx: [`lowpass=f=${between(r, 90, 150, 0)}`, `volume='0.04+0.96*pow(max(0,sin(2*PI*t/${p1})*sin(2*PI*t/${p2})),3)':eval=frame`] },
        { src: `anoisesrc=color=brown:amplitude=${between(r, 0.3, 0.45)}:seed=${Math.floor(r() * 1e9)}`, fx: [`lowpass=f=${between(r, 220, 380, 0)}`, `volume='0.02+0.98*pow(max(0,sin(2*PI*t/${p1}+0.4)*sin(2*PI*t/${p2}+0.3)),5)':eval=frame`] },
      ];
    },
  },
  fire: {
    title: "Crackling Fireplace", words: "a crackling fireplace", palette: [["120603", "4a1c08"], ["0e0502", "55240a"], ["140804", "3f1a0a"]],
    layers: (r) => [
      // crackle: short bursts let through at random, a few a second
      { src: `anoisesrc=color=white:amplitude=${between(r, 0.5, 0.7)}:seed=${Math.floor(r() * 1e9)}`, fx: [`highpass=f=${between(r, 1800, 2600, 0)}`, `lowpass=f=${between(r, 7000, 10000, 0)}`, `volume='if(gt(random(0),${between(r, 0.9, 0.94, 3)}),0.2+0.8*random(1),0.01)':eval=frame`] },
      { src: `anoisesrc=color=pink:amplitude=${between(r, 0.35, 0.5)}:seed=${Math.floor(r() * 1e9)}`, fx: [`bandpass=f=${between(r, 600, 1100, 0)}:width_type=o:w=2`, `volume='if(gt(random(2),${between(r, 0.96, 0.98, 3)}),0.3+0.7*random(3),0.03)':eval=frame`] },
      { src: `anoisesrc=color=brown:amplitude=${between(r, 0.4, 0.55)}:seed=${Math.floor(r() * 1e9)}`, fx: [`lowpass=f=${between(r, 260, 420, 0)}`, `tremolo=f=${between(r, 3, 6)}:d=${between(r, 0.2, 0.35)}`, drift(r, 0.35, 7, 23)] },
    ],
  },
  wind: {
    title: "Winter Wind", words: "wind gusting outside on a winter night", palette: [["070a10", "27313f"], ["060810", "2c3a4d"], ["080b12", "222c3a"]],
    layers: (r) => {
      const g1 = between(r, 13, 23), g2 = between(r, 29, 47);
      return [
        { src: `anoisesrc=color=pink:amplitude=${between(r, 0.4, 0.55)}:seed=${Math.floor(r() * 1e9)}`, fx: [`bandpass=f=${between(r, 350, 600, 0)}:width_type=o:w=2`, `volume='0.2+0.8*pow(sin(PI*t/${g1}),2)':eval=frame`] },
        { src: `anoisesrc=color=white:amplitude=${between(r, 0.1, 0.16)}:seed=${Math.floor(r() * 1e9)}`, fx: [`bandpass=f=${between(r, 900, 1600, 0)}:width_type=o:w=1`, `volume='0.05+0.95*pow(sin(PI*t/${g2}+0.9),4)':eval=frame`] },
        { src: `anoisesrc=color=brown:amplitude=${between(r, 0.3, 0.45)}:seed=${Math.floor(r() * 1e9)}`, fx: [`lowpass=f=${between(r, 160, 260, 0)}`, drift(r, 0.5, 11, 31)] },
      ];
    },
  },
  stream: {
    title: "Mountain Stream", words: "a mountain stream running over stones", palette: [["03100c", "12453a"], ["04120f", "1a5246"], ["051410", "0f3d33"]],
    layers: (r) => [
      { src: `anoisesrc=color=white:amplitude=${between(r, 0.2, 0.3)}:seed=${Math.floor(r() * 1e9)}`, fx: [`highpass=f=${between(r, 1200, 2000, 0)}`, `lowpass=f=${between(r, 6500, 9000, 0)}`, `tremolo=f=${between(r, 11, 17)}:d=${between(r, 0.3, 0.5)}`, drift(r, 0.3, 5, 17)] },
      { src: `anoisesrc=color=pink:amplitude=${between(r, 0.25, 0.38)}:seed=${Math.floor(r() * 1e9)}`, fx: [`bandpass=f=${between(r, 500, 900, 0)}:width_type=o:w=2`, `tremolo=f=${between(r, 6, 10)}:d=${between(r, 0.2, 0.4)}`, drift(r, 0.35, 9, 29)] },
      { src: `anoisesrc=color=brown:amplitude=${between(r, 0.2, 0.3)}:seed=${Math.floor(r() * 1e9)}`, fx: [`lowpass=f=${between(r, 200, 340, 0)}`, drift(r, 0.4, 17, 41)] },
    ],
  },
  train: {
    title: "Night Train", words: "a night train rolling over the rails", palette: [["08080c", "2a2533"], ["07070b", "322a3d"], ["0a090e", "241f2e"]],
    layers: (r) => {
      const beat = between(r, 1.7, 2.3); // wheel beats a second
      return [
        { src: `anoisesrc=color=brown:amplitude=${between(r, 0.55, 0.7)}:seed=${Math.floor(r() * 1e9)}`, fx: [`lowpass=f=${between(r, 180, 300, 0)}`, drift(r, 0.25, 13, 37)] },
        { src: `anoisesrc=color=pink:amplitude=${between(r, 0.3, 0.42)}:seed=${Math.floor(r() * 1e9)}`, fx: [`bandpass=f=${between(r, 700, 1100, 0)}:width_type=o:w=1`, `volume='0.08+0.92*pow(abs(sin(PI*t*${beat})),14)':eval=frame`] },
        { src: `anoisesrc=color=pink:amplitude=${between(r, 0.2, 0.3)}:seed=${Math.floor(r() * 1e9)}`, fx: [`bandpass=f=${between(r, 1100, 1700, 0)}:width_type=o:w=1`, `volume='0.04+0.96*pow(abs(sin(PI*t*${beat}+0.55)),18)':eval=frame`] },
        { src: `anoisesrc=color=pink:amplitude=${between(r, 0.08, 0.14)}:seed=${Math.floor(r() * 1e9)}`, fx: [`highpass=f=${between(r, 2000, 3200, 0)}`, drift(r, 0.5, 19, 53)] },
      ];
    },
  },
};
export const THEME_ORDER = ["brown", "thunder", "rain", "fire", "ocean", "wind", "space", "stream", "fan", "train", "pink"];
const PURPOSES = ["Sleep", "Deep Focus", "Studying", "Relaxation", "Calm", "Sleep"];

/** Days since 2026-01-01 (UTC), so the themes rotate and no theme repeats within eleven days */
const dayIndex = (day) => Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000) - Math.floor(Date.parse("2026-01-01T00:00:00Z") / 86_400_000);

/** The day's recipe: theme, layers (with that day's own numbers), look, words (and the shop line when a link is given) */
export function recipe(day, hours = 10, shopLink = "") {
  // The merch shop's plain https link (repository variable SHOP_LINK); anything else adds no line
  const shop = /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:\/[\w\-./?=&%]*)?$/i.test(shopLink.trim()) ? shopLink.trim() : "";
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
      ...(shop ? ["", `Shirts, hoodies and mugs from this channel: ${shop}`] : []),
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
