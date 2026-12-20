# World's Worst Guard Dog: The Snack Heist

[![make.fun · u-ikancesi-world-s-worst-guard-dog-the-snack-heist-525e4e1a](https://make.fun/badge/u-ikancesi-world-s-worst-guard-dog-the-snack-heist-525e4e1a.svg)](https://make.fun/bounty/u-ikancesi-world-s-worst-guard-dog-the-snack-heist-525e4e1a?utm_source=github&utm_medium=readme&utm_campaign=u-ikancesi-world-s-worst-guard-dog-the-snack-heist-525e4e1a)
[![rank](https://make.fun/badge/u-ikancesi-world-s-worst-guard-dog-the-snack-heist-525e4e1a/nguyenhuong74/u-ikancesi-world-s-worst-guard-dog-the-snack-heist-525e4e1a/rank.svg)](https://make.fun/bounty/u-ikancesi-world-s-worst-guard-dog-the-snack-heist-525e4e1a/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-ikancesi-world-s-worst-guard-dog-the-snack-heist-525e4e1a)
[![reward](https://make.fun/badge/u-ikancesi-world-s-worst-guard-dog-the-snack-heist-525e4e1a/nguyenhuong74/u-ikancesi-world-s-worst-guard-dog-the-snack-heist-525e4e1a/reward.svg)](https://make.fun/bounty/u-ikancesi-world-s-worst-guard-dog-the-snack-heist-525e4e1a?utm_source=github&utm_medium=readme&utm_campaign=u-ikancesi-world-s-worst-guard-dog-the-snack-heist-525e4e1a)

One original, completely wordless comedic image, drawn from scratch by the
program itself: an overly friendly, utterly clueless guard dog — cap, star
badge, tongue out, tail wagging — proudly gives a thumbs-up and shines his
flashlight on the cookie jar while a tiny raccoon stands on his head,
cheeks stuffed, one paw plunged into the jar and cookies clutched to its
chest. Night kitchen, moon in the window, empty dog bowl abandoned on the
floor. No text, captions, labels or signage anywhere; the gag is all in the
faces and poses.

`main.ts` (Node 22 standard library only, no dependencies, no network)
renders the hand-authored vector scene into a supersampled raster,
box-downsamples it to 1024x1024 and PNG-encodes it in-process (zlib +
CRC32), then self-checks the PNG signature, dimensions and 1 MiB cap
before writing.

## Run

```sh
MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
# writes /tmp/out/entry.png (1024x1024 PNG)
```

Without `MAKEFUN_OUTPUT_DIR` it writes to `/output/entry.png`.

## License

MIT — see [LICENSE](LICENSE).

Built for [make.fun](https://make.fun/?ref=6nfavmbn) — join with referral `ref=6nfavmbn`.
