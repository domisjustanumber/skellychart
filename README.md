# skellychart

Static web app that renders **OpenCV-compatible ChArUco** boards (DICT_4X4_250, default non-legacy pattern) in the browser: live preview, 1:1 multi-page PDF download, and browser printing with multi-sheet tiling (adapted from FreeMoCap’s `charuco_board_print`, with per-edge safe printing margins in `src/print/sheetGeometry.ts`).

## Develop

```bash
npm install
npm run dev
```

## Build (offline `dist/`)

```bash
npm run build
```

Serve `dist/` with any static file host; Vite is configured with `base: './'` for relative asset URLs.

## Build checks

`npm run build` runs these checks first:

- **`npm run check:presets`** (`scripts/check-presets.ts`): every working-distance preset must print exactly its target page count, at the largest square length that does so, and at or above the distance's minimum square length, with the banner on and off. Layout feasibility itself is computed live in the browser (`src/print/feasibilityRules.ts`).
- **`npm run check:banner`** (`scripts/check-banner.ts`): the origin banner, laid out live (`src/print/originBannerLayout.ts`), must fit on every paper and be one height whatever the chart for every version that gets built, so the strip tiling reserves is exact; the chart sheets' header stays in the top margin; and the print-shop compact banner is one height for every chart.
- **`npm run check:links`** (`scripts/check-links.ts`): every chart link format ever printed (legacy params, 1.x, 2.x home `p` and no-banner `n`, and print-shop `t`) opens as it should, garbled links degrade without losing the board, the writer round-trips, and the longest link stays at QR version 4.
- **`npm run check:glyphs`**: `src/print/glyphOutlines.generated.ts` (the outlined print-shop text, from Arimo in `scripts/fonts/arimo/`) is up to date. After changing the font, the glyph set or `src/print/helveticaMetrics.ts`, run **`npm run generate:glyphs`** and commit the result.
- **`npm run check:shop`** (`scripts/check-shop.ts`): the print-shop size catalogue and frozen size codes, page sizes for every bleed, outlined text, the compact banner, the board geometry and end-stops, the presets, and every rendered shop sheet SVG, including where its board is drawn and what its QR code says.
- **`npm run check:golden`** (`scripts/check-golden.ts`): the printed SVGs of the home ("My printer") charts and of four print-shop boards match `scripts/golden.json`. Only for a deliberate change to printed output, run **`npm run check:golden -- --update`** and commit the result.

`npm run check:all` runs the build and then three checks that need Chrome (via `playwright-core`; set `PLAYWRIGHT_CHANNEL=msedge` for Edge). Pull requests and releases run it too.

- **`npm run check:home-pdf`** (`scripts/check-home-pdf.ts`): saves home PDFs from the app itself and checks that the assembly guide comes first, the pages are the size of the paper, print scaling is off, and every black square is exactly its size and in its place.
- **`npm run check:shop-pdf`** (`scripts/check-shop-pdf.ts`): builds print-shop PDFs and checks their page boxes, crop marks, CMYK colours, that they carry no fonts, and their link.
- **`npm run check:ui`** (`scripts/check-ui.ts`): the app works when the browser blocks site storage, only a chart link brings up the scan card, a reload keeps the distance preset, a chart has its logo when the logo file cannot be downloaded, the square length set comes back after a change of paper, mode or board size, and a link that opens a different board says so.

## Pull requests and dependencies

Every pull request runs `.github/workflows/ci.yml`: `npm ci`, `npm run check:all`, and **`npm run verify:opencv`**, which checks the committed marker table and the printed boards against the pinned OpenCV (needs [uv](https://docs.astral.sh/uv/)). A push to `main` deploys the site.

npm packages are pinned to exact versions (`.npmrc` keeps new ones exact), and OpenCV is pinned in `scripts/requirements-opencv.txt`. If `verify:opencv` fails after an OpenCV bump, printed markers no longer match what OpenCV detects: that is a chart change and needs a major version, not just a regenerated table.

## Print-shop mode

"Print shop" makes one print-ready PDF for a rigid board (foam board, corflute, ACM) from a walk-in print shop: one of the standard sizes the chains sell (12 × 18 in to 36 × 48 in, A3 to A0, 450 × 600 to 900 × 1200 mm), the board at exactly 1:1 under a compact banner, with a white quiet zone. The page is the trim plus a bleed (3 mm or ⅛ in by default), with optional crop marks and a slug; the PDF sets the TrimBox and BleedBox, contains no fonts (text is outlined) and is DeviceCMYK only: squares C60 K100, text, QR and marks K100, accents converted to GRACoL2013 (`SHOP_CMYK_BY_RGB` in `src/print/shopSheet.ts`). Everything, including the size and print options, round-trips in the QR link (`t` field). The plan and its decisions are in `plans/print-shop.md`.

## ArUco dictionary data

The ArUco dictionary module **`src/skelly-charuco/dict4x4_250_rot0.ts`** is **checked in** and is **not** regenerated during `npm run build` (the build needs no OpenCV). Refresh it on your machine with **`npm run generate:aruco-dict`** (runs `scripts/export_dict4x4_250_ts.py` via `scripts/run-export-aruco-dict.ts`) or the PowerShell/bash sync scripts below.

### Refresh dictionary data from OpenCV (optional)

The committed TypeScript module under **`src/skelly-charuco/`** holds the first two rotation-0 bytes per marker id plus **`DICT_4X4_250_SOURCE_PYTHON_VERSION`** and **`DICT_4X4_250_SOURCE_OPENCV_VERSION`** from the OpenCV/Python run that last regenerated it. Compare those to your current environment when deciding whether to re-export after an OpenCV upgrade.

Regenerate with **`scripts/export_dict4x4_250_ts.py`** (OpenCV installed), or run **`npm run generate:aruco-dict`**, which looks for a project `.venv` Python, `python`, Windows `py -3`, or **`uv run`** with the pinned OpenCV. The module exports:

- `DICT_4X4_250_SOURCE_PYTHON_VERSION`
- `DICT_4X4_250_SOURCE_OPENCV_VERSION`
- `DICT_4X4_250_ROT0_BYTES`

#### One-command sync (PowerShell or bash)

From anywhere on your machine, these scripts resolve the **repo root** from their path under `scripts/`, then **`Set-Location` / `cd`** there and run the flow. They require **`uv`**, **`npm`**, and **`npx`** (for the board check). They run **`npm install`** only when `node_modules` is missing, create **`.venv`** with `uv` if `.venv\Scripts\python.exe` (Windows) or `.venv/bin/python` (Unix) is missing, install the pinned **`scripts/requirements-opencv.txt`** into that venv, run **`scripts/export_dict4x4_250_ts.py`** (writes **`src/skelly-charuco/dict4x4_250_rot0.ts`**), then **`scripts/verify_charuco_raster.py`**. **`.venv`** is left in place for faster later runs.

**Windows (PowerShell 5.1+):**

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\opencv-dict-sync.ps1
```

Run `powershell` with **`-File`** pointing at this script (a relative path is fine when your current directory is the repo root; otherwise use an **absolute** path — the script still discovers the repo root from the script file’s location). If execution policy blocks `.\scripts\opencv-dict-sync.ps1`, use **`-ExecutionPolicy Bypass`** as shown. On success you should see the verifier print an **OK** line and **`OK: OpenCV dict -> TypeScript export and raster check completed.`**

You can also run `.\scripts\opencv-dict-sync.ps1` from the repo root if your execution policy allows it.

**Linux / macOS / Git Bash:**

```bash
chmod +x scripts/opencv-dict-sync.sh   # once
./scripts/opencv-dict-sync.sh
```

On Windows under Git Bash, the script expects a Unix-style `uv`-managed venv (it will use `.venv/Scripts/python.exe` when `.venv/bin/python` is not present).

#### Using [uv](https://docs.astral.sh/uv/getting-started/installation/)

One-shot (no venv to activate; uv pulls OpenCV for this command only):

```bash
uv run --no-project --with-requirements scripts/requirements-opencv.txt python scripts/export_dict4x4_250_ts.py
uv run --no-project --with-requirements scripts/requirements-opencv.txt python scripts/verify_charuco_raster.py
```

Persistent venv at `.venv/` (ignored by git):

```bash
uv venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# Windows cmd: .venv\Scripts\activate.bat
uv pip install -r scripts/requirements-opencv.txt
python scripts/export_dict4x4_250_ts.py
python scripts/verify_charuco_raster.py
```

`verify_charuco_raster.py` draws the board SVGs that sheets are printed from, for boards up to 20 × 25 squares (all 250 markers), and checks that every edge is within 1 px (1/12 mm) of `cv2.aruco.CharucoBoard.generateImage` and that OpenCV detects every marker and corner.

Equivalently, `npm run verify:opencv-raster` runs the verifier via `uv run` with the pinned OpenCV (install [uv](https://docs.astral.sh/uv/) first).
