# How to check a decision

Run `npm ci` and `npm test` on Node.js 24+ with Edge on Windows, or set `BROWSER_CHANNEL=chromium` after installing Playwright Chromium. The tests run with a temporary profile.

## Selection rule

For each row with two valid readings, use the chosen goal for each axis. A row dominates another if it is no worse on both axes and strictly better on at least one. Sort from best to worst constraint, breaking ties by objective. Scan once, retaining improvements and identical best pairs. This takes O(n log n) time and O(n) extra space.

Filter with the inclusive threshold and rank by objective, constraint, then source order. Next gain is the first frontier point with a strictly better objective. When no row qualifies, it is the first feasible threshold. The stress toggle uses adverse reported endpoints, treating missing spreads as zero.

## Checks

- `model.test.mjs` checks parsing, conversions, duplicates, missing values, ties and boundary cases. It compares the sorted algorithm with exhaustive pairwise dominance and direct selection on 2,000 deterministic inputs covering all four pairs of directions.
- `edge.mjs` unpacks the release ZIP and loads it into a temporary browser profile. It covers grouped headers, GitHub navigation fixtures, paste, HTML replay, SVG, Markdown fallback, language switching and a phone-sized viewport.
- `npm run test:live` checks public GitHub pages for YOLOv5, Ultralytics, YOLOX, Whisper and faster-whisper. It also compares both bundled examples with commit-pinned README data. Live pages can change independently of this release.

This checks software behavior. It does not independently measure the models or establish that a benchmark transfers to another environment.
