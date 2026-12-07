# Ambient

Original ambient sound videos (brown noise, rain, ocean waves, space hum, box fan, pink noise), one 10-hour video a day.

Every sound is generated from scratch with ffmpeg: noise sources shaped by filters, with slow random drifts so nothing
repeats over the hours. There are no stock recordings, licensed tracks or looped samples. Each day has its own seed, so
each day's mix is new.

- `scripts/ambient/recipe.mjs`: a day's mix (pure, seeded by the date)
- `scripts/ambient/render.mjs`: `node scripts/ambient/render.mjs [YYYY-MM-DD] [hours] [outDir]` makes `video.mp4`,
  `thumbnail.jpg`, `details.txt` and `recipe.json` (needs ffmpeg)
- `.github/workflows/ambient.yml`: renders nightly and saves each day's files as a release (newest 7 kept)
