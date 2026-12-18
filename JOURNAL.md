# Journal: how Orion's YouTube code was built

Every change here gets an entry, newest first: what changed, how it was built, why (who asked, in their words), how to fix or
redo it, and the main files. Orion reads this before he changes anything here.

<!-- newest first: add your entry right under this line -->
## 2026-12-18 · A test that every video's title and description fit YouTube's limits
- **What:** a new test checks that each day's title is at most 100 characters, the description at most 5000, and neither has "<" or ">" (YouTube refuses those). Every current theme already fits, so no wording changed.
- **How:** tests/youtube-limits.test.mjs (node:test) runs recipe() for Dec 1 to Dec 11 2026 (eleven days, so all eleven themes in THEME_ORDER come up), each with 10 hours and 1 hour, with and without the shop link "https://shop.example.com/orion", and checks the four limits on every one. The longest title today is "Box Fan White Noise for Deep Focus | 10 Hours" (45 characters); the description is about 400.
- **Why:** Zeus, Dec 18 2026, asked for a small test build to check that Orion can build here himself: "test that every video's title and description fit YouTube's limits".
- **Fix:** if this test fails after a new theme or new wording, shorten that theme's `title` or `words` in scripts/ambient/recipe.mjs THEMES (or the description lines in recipe()), keeping the meaning; the failure names the theme and the length.
- **Files:** tests/youtube-limits.test.mjs, JOURNAL.md

## 2026-12-18 · Orion builds here himself, plus this journal and the first tests
- **What:** Orion can now change this code when Zeus asks (build requests titled "YOUTUBE: ..."), like SalesFX and ELYSIUM. AGENTS.md says the rules, this journal holds the history, and tests/recipe.test.mjs checks the daily recipe.
- **How:** summit-ops `.github/workflows/orion.yml` (label orion-youtube; job build-elysium with ORION_APP=youtube; publish opens the pull request here; ship-elysium / undo-elysium merge or revert it), `scripts/orion-build/guard.mjs` YOUTUBE_PROTECTED, `scripts/orion-build/app-checks.sh youtube`. tests/recipe.test.mjs (node:test): the same day gives the same recipe, eleven days are eleven sounds, the shop line only for a plain https link, bad days refused, every theme makes an audio graph.
- **Why:** Zeus, Dec 18 2026: "Orion should be able to change any part of the websites and apps any way that I choose down to a grain of sand particle level." and "Orion can and will do anything I ask him to do. Period."
- **Fix:** a build can't push or open its pull request here = Orion's app key (summit-ops secret ORION_ELYSIUM_TOKEN) doesn't include this repo with Contents and Pull requests write.
- **Files:** AGENTS.md, CLAUDE.md, JOURNAL.md, tests/recipe.test.mjs

## 2026-12-15 · Five new sound-effect videos and the merch shop line (#4)
- **What:** thunderstorm, crackling fireplace, winter wind, mountain stream and night train joined the rotation (eleven sounds, none back within eleven days); with the repository variable SHOP_LINK set, each description ends with one line to the shop.
- **How:** scripts/ambient/recipe.mjs THEMES (each a set of ffmpeg-made layers: noise shaped by filters, random bursts for thunder, crackle and gusts) and THEME_ORDER; recipe() adds the shop line only for a plain https link.
- **Fix:** a sound that's wrong: its THEMES entry. Order: THEME_ORDER. Git: `git show a1e6e81`.
- **Files:** scripts/ambient/recipe.mjs, scripts/ambient/render.mjs, .github/workflows/ambient.yml, README.md

## 2026-12-15 · Hold YouTube posts until the channel can take long videos (#3)
- **What:** a 10-hour video needs a channel allowed long uploads; until then the nightly job keeps the video in its release and posts nothing, and only kept videos count.
- **How:** scripts/ambient/upload.mjs longUploads(token) and verdict(item).
- **Fix:** `git show 91c069d`.
- **Files:** scripts/ambient/upload.mjs, .github/workflows/ambient.yml

## 2026-12-15 · Post-only mode for posting a saved video (#2)
- **What:** Actions › Ambient video › Run workflow with post_only "yes" posts a day's saved video without rendering again (repost "yes" posts again after YouTube took one down).
- **Fix:** `git show c8588d0`.
- **Files:** .github/workflows/ambient.yml, scripts/ambient/upload.mjs

## 2026-12-14 · Post each night's video to Orion's YouTube channel (#1)
- **What:** after rendering, the job posts the video to the channel Zeus connected on salesfx.app/orion/youtube and writes "YouTube: <link>" into the day's release; a day already posted is never posted twice.
- **How:** the workflow proves itself to SalesFX with GitHub's own sign-in token (id-token) to get a short YouTube pass; scripts/ambient/upload.mjs readDetails + the upload.
- **Fix:** `git show 60a68e8`.
- **Files:** scripts/ambient/upload.mjs, .github/workflows/ambient.yml

## 2026-12-07 · Daily ambient video: recipe, render and nightly workflow
- **What:** one original 10-hour ambient video a day (video, thumbnail, title, description, tags), saved as a release, newest 7 kept.
- **How:** scripts/ambient/recipe.mjs (pure, seeded by the date), scripts/ambient/render.mjs (ffmpeg: the still, the sound, loudness to TARGET_LUFS), .github/workflows/ambient.yml (about 1 AM New York).
- **Fix:** `git show 54020d3`.
- **Files:** scripts/ambient/recipe.mjs, scripts/ambient/render.mjs, .github/workflows/ambient.yml, README.md
