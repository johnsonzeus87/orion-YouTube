// Posts a day's rendered video to Orion's YouTube channel: node scripts/ambient/upload.mjs <dayDir> <outFile>
// Runs in the nightly workflow right after render. It proves who it is with GitHub's own sign-in token (OIDC, audience
// "salesfx-youtube"), and SalesFX (/api/orion/youtube-post) answers with a one-hour YouTube pass for the channel Zeus
// connected on salesfx.app/orion/youtube. No password or key lives in this repo or its settings.
// Uploads <dayDir>/video.mp4 public (resumable, retried), sets thumbnail.jpg, and writes the watch link to <outFile>.
// Not connected yet (409) = prints a note and exits 0 with no link, so the render still counts as a success.
// Channel not phone-verified (YouTube's longUploadsStatus isn't "allowed") = same: nothing is uploaded, because YouTube
// removes any video over 15 minutes from an unverified channel ("too long"; Dec 15 2026, the first post was lost that way).
// After the upload it waits for YouTube's own verdict and only writes the link once the video is really live (or still
// processing after 10 minutes); a rejected/failed video writes no link, so the day stays unposted and can go again.
import { createReadStream, readFileSync, statSync, writeFileSync } from "node:fs";
import { Readable } from "node:stream";
import { join } from "node:path";

const SALESFX = (process.env.SALESFX_URL || "https://salesfx.app").replace(/\/$/, "");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** details.txt = title, blank line, description, blank line, "Tags: a, b, c" */
export function readDetails(text) {
  const body = text.replace(/\r/g, "").trim();
  const m = /\n?Tags:\s*(.*)\s*$/.exec(body);
  const rest = (m ? body.slice(0, m.index) : body).trim().split("\n");
  const title = rest[0].trim().slice(0, 100);
  const description = rest.slice(1).join("\n").trim().replace(/[<>]/g, "").slice(0, 4900);
  const tags = [];
  let len = 0;
  for (const t of (m?.[1] ?? "").split(",").map((x) => x.trim().replace(/[<>"]/g, "")).filter(Boolean)) {
    const cost = t.length + (t.includes(" ") ? 2 : 0) + (tags.length ? 1 : 0);
    if (len + cost > 480) break;
    tags.push(t); len += cost;
  }
  return { title, description, tags };
}

async function githubToken() {
  const url = process.env.ACTIONS_ID_TOKEN_REQUEST_URL, bearer = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  if (!url || !bearer) throw new Error("No GitHub sign-in token here (the workflow needs permissions: id-token: write).");
  const res = await fetch(`${url}&audience=salesfx-youtube`, { headers: { authorization: `bearer ${bearer}` } });
  if (!res.ok) throw new Error(`GitHub token: ${res.status}`);
  return (await res.json()).value;
}

async function pass() {
  const res = await fetch(`${SALESFX}/api/orion/youtube-post`, { method: "POST", headers: { authorization: `Bearer ${await githubToken()}` } });
  const j = await res.json().catch(() => ({}));
  if (res.status === 409) return null;
  if (!res.ok || !j.access_token) throw new Error(`SalesFX pass: ${res.status} ${j.error ?? ""}`);
  console.log(`::add-mask::${j.access_token}`);
  return j;
}

const api = (token, path) =>
  fetch(`https://www.googleapis.com/youtube/v3/${path}`, { headers: { authorization: `Bearer ${token}` } }).then(async (r) => (r.ok ? r.json() : Promise.reject(new Error(`YouTube ${path.split("?")[0]}: ${r.status} ${await r.text()}`))));

/** "allowed" when the channel may post videos over 15 minutes (phone verified) */
export async function longUploads(token) {
  const j = await api(token, "channels?part=status&mine=true");
  return j.items?.[0]?.status?.longUploadsStatus ?? "unknown";
}

/** YouTube's verdict on a video: live | processing | bad (with why) */
export function verdict(item) {
  if (!item) return { state: "bad", why: "YouTube has no such video (deleted)" };
  const st = item.status ?? {};
  if (["rejected", "failed", "deleted"].includes(st.uploadStatus))
    return { state: "bad", why: `${st.uploadStatus}${st.rejectionReason ? ` (${st.rejectionReason})` : st.failureReason ? ` (${st.failureReason})` : ""}` };
  if (st.uploadStatus === "processed") return { state: "live" };
  return { state: "processing" };
}

async function waitForVerdict(token, id, tries = 30) {
  let v = { state: "processing" };
  for (let i = 0; i < tries; i++) {
    const item = (await api(token, `videos?part=status,processingDetails&id=${id}`).catch(() => ({ items: [{}] }))).items?.[0];
    v = !item && i < 3 ? { state: "processing" } : verdict(item); // a brand-new video can take a moment to list
    if (v.state !== "processing") return v;
    await sleep(20000);
  }
  return v;
}

async function startUpload(token, meta, size) {
  const res = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json; charset=UTF-8", "x-upload-content-length": String(size), "x-upload-content-type": "video/mp4" },
    body: JSON.stringify(meta),
  });
  if (!res.ok) throw new Error(`YouTube start: ${res.status} ${await res.text()}`);
  return res.headers.get("location");
}

/** How many bytes YouTube already has (resumable status check); -1 when it's finished (returns the video) */
async function uploaded(token, session, size) {
  const res = await fetch(session, { method: "PUT", headers: { authorization: `Bearer ${token}`, "content-range": `bytes */${size}`, "content-length": "0" } });
  if (res.status === 200 || res.status === 201) return { done: await res.json() };
  if (res.status === 308) { const r = res.headers.get("range"); return { have: r ? Number(r.split("-")[1]) + 1 : 0 }; }
  throw new Error(`YouTube status: ${res.status}`);
}

async function sendFrom(token, session, file, size, from) {
  const res = await fetch(session, {
    method: "PUT",
    headers: { authorization: `Bearer ${token}`, "content-type": "video/mp4", "content-length": String(size - from), ...(from ? { "content-range": `bytes ${from}-${size - 1}/${size}` } : {}) },
    body: Readable.toWeb(createReadStream(file, { start: from })),
    duplex: "half",
  });
  if (res.status === 200 || res.status === 201) return await res.json();
  if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) throw Object.assign(new Error(`YouTube upload: ${res.status} ${await res.text()}`), { final: true });
  return null;
}

async function main() {
  const [dir, out] = process.argv.slice(2);
  if (!dir || !out) throw new Error("usage: upload.mjs <dayDir> <outFile>");
  const p = await pass();
  if (!p) { console.log("YouTube isn't connected yet (salesfx.app/orion/youtube), so nothing was posted."); return; }
  const lu = await longUploads(p.access_token);
  if (lu !== "allowed") {
    console.log(`Not posted: ${p.channel || "the channel"} can't take videos over 15 minutes yet (longUploadsStatus ${lu}). Verify its phone at youtube.com/verify, then this day can be posted.`);
    return;
  }
  const file = join(dir, "video.mp4");
  const size = statSync(file).size;
  const { title, description, tags } = readDetails(readFileSync(join(dir, "details.txt"), "utf8"));
  const meta = {
    snippet: { title, description, tags, categoryId: "10", defaultLanguage: "en" },
    status: { privacyStatus: "public", selfDeclaredMadeForKids: false, containsSyntheticMedia: false, embeddable: true },
  };
  const session = await startUpload(p.access_token, meta, size);
  let video = null;
  for (let tries = 0; !video && tries < 6; tries++) {
    let from = 0;
    if (tries) {
      await sleep(5000 * 2 ** tries);
      const s = await uploaded(p.access_token, session, size).catch(() => ({ have: 0 }));
      if (s.done) { video = s.done; break; }
      from = s.have;
      console.log(`Resuming at ${Math.round(from / 1e6)} MB`);
    }
    video = await sendFrom(p.access_token, session, file, size, from).catch((e) => { if (e.final) throw e; console.log(`Upload broke: ${e.message}`); return null; });
  }
  if (!video?.id) throw new Error("YouTube never finished the upload.");
  const link = `https://youtu.be/${video.id}`;
  console.log(`Uploaded ${link}; waiting for YouTube to accept it`);
  const v = await waitForVerdict(p.access_token, video.id);
  if (v.state === "bad") throw new Error(`YouTube didn't keep ${link}: ${v.why}. Nothing marked as posted.`);
  writeFileSync(out, `${link}\n`);
  console.log(`Posted ${link} to ${p.channel || "the channel"}${v.state === "processing" ? " (YouTube is still processing it)" : " (live)"}`);
  const thumb = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${video.id}`, {
    method: "POST", headers: { authorization: `Bearer ${p.access_token}`, "content-type": "image/jpeg" }, body: readFileSync(join(dir, "thumbnail.jpg")),
  });
  if (!thumb.ok) console.log(`Thumbnail not set (${thumb.status}): the channel may need phone verification at youtube.com/verify. ${await thumb.text()}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
