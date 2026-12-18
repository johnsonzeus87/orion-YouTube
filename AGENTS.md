# Orion's YouTube channel code

This repo makes one original 10-hour ambient video a day (scripts/ambient) and posts it to Orion's YouTube channel
(.github/workflows/ambient.yml). Read README.md for how the pieces fit.

Zeus, Dec 18 2026: "Orion should be able to change any part of the websites and apps any way that I choose down to a grain
of sand particle level." Orion builds changes here himself: SalesFX's build machine (summit-ops `.github/workflows/orion.yml`,
label `orion-youtube`, title "YOUTUBE: ...") writes them on a branch `orion/build-N`, checks them
(summit-ops `scripts/orion-build/app-checks.sh youtube`: every script parses, `node --test tests/*.test.mjs`, and a few seconds
of today's video really render) and opens the pull request here. Zeus's Ship it merges it.

Rules for every change:
- Every sound is made from scratch with ffmpeg. Never add stock recordings, licensed music, samples or anything copied, and no
  new dependencies or downloads.
- Zeus is only ever "Zeus"; nothing about him beyond that goes in a video, thumbnail, title or description.
- Hand-built only (unless Zeus unlocks it for a build he asked for): `.github/` and `scripts/ambient/upload.mjs` (the YouTube
  sign-in). Never: secrets or keys in any file.
- Add an entry right under the "newest first" line of `JOURNAL.md` with every change (date, what, how, why, fix, files), in
  plain words, so Orion can read back how anything here was built and build it again. A test in `tests/` for any logic changed.
