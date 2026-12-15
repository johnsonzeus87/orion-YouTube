#!/usr/bin/env node
// Renders one day's ambient video, free, with ffmpeg only.
// Usage: node scripts/ambient/render.mjs [YYYY-MM-DD] [hours] [outDir]
// Writes <outDir>/<day>/: video.mp4 (still frame + the day's original mix), thumbnail.jpg (1280x720),
// details.txt (title, description, tags) and recipe.json (every number used, so a mix can be remade exactly).
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import { recipe, audioGraph, TARGET_LUFS } from "./recipe.mjs";

const nyDay = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
const day = process.argv[2] || nyDay();
const hours = Number(process.argv[3] || 10);
const out = join(process.argv[4] || "ambient-out", day);
if (!(hours > 0 && hours <= 12)) throw new Error(`hours must be 0-12, got ${process.argv[3]}`);
mkdirSync(out, { recursive: true });

const FONT = ["/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf", "/usr/share/fonts/dejavu/DejaVuSerif.ttf", "/Library/Fonts/Georgia.ttf", "/System/Library/Fonts/Supplemental/Georgia.ttf"].find(existsSync);
const SANS = ["/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/dejavu/DejaVuSans.ttf", "/System/Library/Fonts/Supplemental/Arial.ttf"].find(existsSync) || FONT;
if (!FONT) throw new Error("no serif font found (install fonts-dejavu-core)");

const rec = recipe(day, hours, process.env.SHOP_LINK || "");
// drawtext needs ':' and '\'' escaped inside its text
const esc = (s) => s.replace(/\\/g, "\\\\").replace(/:/g, "\\:").replace(/'/g, "\u2019").replace(/%/g, "\\%");

function ff(args, label) {
  const t = Date.now();
  const res = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["ignore", "inherit", "inherit"] });
  if (res.status !== 0) throw new Error(`ffmpeg ${label} failed (${res.status})`);
  console.log(`${label}: ${((Date.now() - t) / 1000).toFixed(1)} s`);
}

/** A dark gradient, a soft vignette and fine words: the still the video holds for hours (dim on purpose, it plays in dark rooms) */
function still(file, w, h, big, small, bigSize, smallSize) {
  const [c0, c1] = rec.colors;
  const vf = [
    `gradients=s=${w}x${h}:c0=0x${c0}:c1=0x${c1}:x0=0:y0=0:x1=${w}:y1=${h}:d=1`,
    "vignette=PI/4",
    `drawtext=fontfile=${FONT}:text='${esc(big)}':fontcolor=0xEDE3CF:fontsize=${bigSize}:x=(w-text_w)/2:y=(h-text_h)/2-${Math.round(bigSize * 0.45)}`,
    `drawbox=x=(iw-${Math.round(w * 0.12)})/2:y=ih/2+${Math.round(bigSize * 0.35)}:w=${Math.round(w * 0.12)}:h=1:color=0xC9A96E@0.8:t=fill`,
    `drawtext=fontfile=${SANS}:text='${esc(small)}':fontcolor=0xC9A96E:fontsize=${smallSize}:x=(w-text_w)/2:y=h/2+${Math.round(bigSize * 0.6)}`,
  ].join(",");
  ff(["-f", "lavfi", "-i", vf, "-frames:v", "1", "-q:v", "2", file], `still ${w}x${h}`);
}

/** Measure ten minutes of the mix (it is steady by design) and level it to TARGET_LUFS */
function levelGain() {
  const probe = recipe(day, Math.min(hours, 10 / 60));
  const res = spawnSync("ffmpeg", ["-hide_banner", "-filter_complex", audioGraph(probe).replace(/\[a\]$/, ",ebur128[a]"), "-map", "[a]", "-f", "null", "-"], { encoding: "utf8" });
  const m = [...(res.stderr || "").matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop();
  if (!m) throw new Error("could not measure loudness");
  const gain = Math.max(-12, Math.min(12, TARGET_LUFS - Number(m[1])));
  console.log(`measured ${m[1]} LUFS, gain ${gain.toFixed(2)} dB`);
  return gain;
}
const gain = levelGain();

const bg = join(out, "frame.png");
still(bg, 1920, 1080, rec.thumb.big, rec.thumb.small, 86, 30);
still(join(out, "thumbnail.jpg"), 1280, 720, rec.thumb.big, rec.thumb.small, 92, 30);

// One frame a second of a still picture keeps a 10-hour file small; the audio is made live from the recipe
ff([
  "-loop", "1", "-framerate", "1", "-i", bg,
  "-filter_complex", audioGraph(rec, gain),
  "-map", "0:v", "-map", "[a]",
  "-c:v", "libx264", "-tune", "stillimage", "-preset", "veryfast", "-r", "1", "-g", "600", "-pix_fmt", "yuv420p",
  "-c:a", "aac", "-b:a", "160k", "-ar", "48000",
  "-t", String(rec.seconds), "-movflags", "+faststart",
  join(out, "video.mp4"),
], `video ${hours} h`);

writeFileSync(join(out, "details.txt"), `${rec.title}\n\n${rec.description}\n\nTags: ${rec.tags.join(", ")}\n`);
writeFileSync(join(out, "recipe.json"), JSON.stringify({ ...rec, gainDb: gain, graph: audioGraph(rec, gain) }, null, 2));
const mb = (statSync(join(out, "video.mp4")).size / 1e6).toFixed(1);
console.log(`done: ${rec.title} -> ${out}/video.mp4 (${mb} MB)`);
