# Ambient

Original ambient sound videos (brown noise, thunderstorm, rain, crackling fireplace, ocean waves, winter wind, space hum,
mountain stream, box fan, night train, pink noise), one 10-hour video a day. Eleven sounds in rotation, so no sound comes
back within eleven days.

Every sound is generated from scratch with ffmpeg: noise sources shaped by filters, with slow random drifts so nothing
repeats over the hours. There are no stock recordings, licensed tracks or looped samples. Each day has its own seed, so
each day's mix is new.

- `scripts/ambient/recipe.mjs`: a day's mix (pure, seeded by the date)
- `scripts/ambient/render.mjs`: `node scripts/ambient/render.mjs [YYYY-MM-DD] [hours] [outDir]` makes `video.mp4`,
  `thumbnail.jpg`, `details.txt` and `recipe.json` (needs ffmpeg)
- `.github/workflows/ambient.yml`: renders nightly and saves each day's files as a release (newest 7 kept)

Repository variable `SHOP_LINK` (Settings > Secrets and variables > Actions > Variables): the merch shop's https link.
When set, each video's description ends with one line pointing to it. Empty = no line.
