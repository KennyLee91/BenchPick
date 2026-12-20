<h1 align="center">BenchPick</h1>
<p align="center"><strong>Which model fits a 3 ms budget?</strong><br>
Turn a GitHub benchmark table into an interactive Pareto chart. Move the limit and see when the best choice changes.</p>

<p align="center">
  <a href="https://kennylee91.github.io/BenchPick/"><b>Try the live demo</b></a> ·
  <a href="https://github.com/KennyLee91/BenchPick/releases/latest/download/BenchPick.zip"><b>Download extension</b></a> ·
  <a href="#install">Install</a> ·
  <a href="docs/guide-zh.md">简体中文</a>
</p>

[![BenchPick comparing ImageNet classifiers as the CPU latency budget changes, inspecting the input and exporting a report](docs/demo.gif)](https://kennylee91.github.io/BenchPick/)

<sub>Recorded in Edge with the offline viewer. The [13 measurements](https://github.com/ultralytics/yolov5/blob/7b7e2590c33eae63b03e4207247ba28d2f1f8212/README.md?plain=1#L346-L376) come from the YOLOv5 ImageNet-1K classification table. [Still image](docs/preview.png)</sub>

## Two decisions you can replay

- **[3 ms on CPU](https://kennylee91.github.io/BenchPick/?lang=en)** — Seven of 13 classifiers fit. EfficientNet_b2 reaches 76.6% top-1 at 2.39 ms, ahead of YOLOv5m-cls at 75.9% and 3.00 ms. Click **Next gain**. At 3.92 ms, EfficientNet_b3 reaches 77.7%.
- **[4,000 MB of VRAM](https://kennylee91.github.io/BenchPick/?example=speech&lang=en)** — In the [faster-whisper large-v2 table](https://github.com/SYSTRAN/faster-whisper/blob/a2c9cae2717c23cc62daf01c0975b9b8e4ce4445/README.md?plain=1#L20-L40), the int8 run takes 59 seconds at 2,926 MB. Raising the limit to 4,500 MB admits an int8 run with batch size 8 that takes 16 seconds. [See chart](docs/speech.png).

These are reported measurements on specific machines. BenchPick does not run models or predict performance on your device.

## Install

**Chrome or Edge 116+** · No sign-in, token, companion server or analytics.

1. Download [BenchPick.zip](https://github.com/KennyLee91/BenchPick/releases/latest/download/BenchPick.zip) from the release and extract it. GitHub's automatic source archives require a build.
2. Open `chrome://extensions` or `edge://extensions`. Enable **Developer mode**, select **Load unpacked** and choose the extracted folder containing `manifest.json`.
3. Refresh GitHub, open [YOLOv5](https://github.com/ultralytics/yolov5), expand **Classification Checkpoints** and click **BenchPick** above the table. Choose CPU latency and Acc top1, then enter **3**.

Prefer to skip installation? [Open the viewer](https://kennylee91.github.io/BenchPick/) or download [BenchPick.html](https://github.com/KennyLee91/BenchPick/releases/latest/download/BenchPick.html) and open it locally. Click **Paste table** to use Markdown or tab-separated spreadsheet cells. Clicking the extension toolbar icon opens the same viewer.

## Read the result

| Question | What to do |
| --- | --- |
| Which rows meet my constraint? | Choose a column and move the slider. Click **Min** or **Max** to change the direction. |
| Can another model beat this one on both metrics? | Click a point. A dominated row shows an alternative that is at least as good on both and better on one. |
| How much more budget would help? | **Next gain** jumps to the first observed threshold with a strictly better objective. |
| Were units and missing values handled correctly? | **Inspect data** shows raw cells alongside plotted values. × marks a missing or unsupported reading. |
| What if a reported ± spread matters? | Toggle **Stress test ±** to use the worse endpoint on each axis. Missing spreads count as zero. This is a sensitivity check, with no statistical significance implied. |
| Can someone else inspect my result? | **Export** an interactive HTML file, save the chart as SVG or copy a Markdown comparison. |

BenchPick sorts by the constraint, then scans for improvements in the objective. The full frontier takes O(n log n) time. The winner optimizes the objective within the inclusive limit, breaking ties by the better constraint. Identical pairs stay tied. See [method and tests](test/README.md).

## Boundaries and privacy

- Runs on rendered GitHub repository and Markdown file tables. The parser expects a header, a name, at least two numeric columns and 2–2,000 data rows. Nested tables, merged data cells, ranges and compound metrics may be skipped.
- Directions and units are inferred. Review them before relying on a comparison. Keep hardware, dataset, precision and evaluation protocol in mind. A faster configuration may differ in other important ways.
- Table analysis runs in your tab, including on private GitHub pages you can see. No table data is sent to a service. **Interactive reports embed the entire parsed table and source link.** Review them before sharing. Live GitHub links can change. For a stable reference, open a commit permalink before exporting.
- [Found a table that fails?](https://github.com/KennyLee91/BenchPick/issues/new) Please include a public URL or a small sanitized example, expected axes and the row that should win.

## Build and verify

Use Node.js 24+ and npm. The browser tests use installed Edge on Windows. Elsewhere, install Chromium with `npx playwright-core install chromium` and set `BROWSER_CHANNEL=chromium`.

```sh
npm ci
npm test
npm run test:live
```

The build writes `dist/`, `BenchPick.zip`, `BenchPick.html` and the static viewer in `docs/index.html`. Run `npm run media` to regenerate the walkthrough and previews.
