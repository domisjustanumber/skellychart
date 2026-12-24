# Rigid boards from print shops

**Status:** built. The research is from 2026-10-28.
[ADR-4A51](../decisions/entries/4A51-print-shop-makes-one-rigid-board-at-a-standard-size.md) and
[ADR-V8P7](../decisions/entries/V8P7-print-shop-pdf-is-cmyk-vector-with-no-fonts.md) decided the work.
The section [Not built](#not-built) is open.

## Subject

Where can a user buy a flat, exact ChArUco board, what does it cost, and what file does the shop need?
Prices and pages change. Check a price again before you show it to a user.

Each statement comes from a source of 2026-10-28, unless it says "measured", "calculated" or "guess". A statement
with no marker comes from the same research, but its page was not checked again on 2026-12-23.

## Prices

One board, one side printed.

| Shop | Product | 18×24 in | 24×36 in | 36×48 in | Order |
|---|---|---|---|---|---|
| Staples, US [@staples_foam] | Foam board, direct print, no lamination | $29.99 | $59.99 | $119.99 | delivery |
| Office Depot, US | Foam board, direct print | from $29.99 | $54.99 | $109.99 | delivery |
| FedEx Office [@fedex_posters] | Poster on foam board, matte, no lamination | $33.72 | $67.44 | $134.88 | walk-in |
| FedEx Office [@fedex_mounted] | Mounted poster, always laminated | $40.99 | $69.99 | $145.99 | walk-in |
| FedEx Office [@fedex_corrugate] | Coroplast, direct print | $35.99 | $53.99 | $71.99 | walk-in |
| FedEx Office [@fedex_metal] | Aluminium | $51.99 | $86.99 | none | |
| Staples, US [@staples_outdoor] | Coroplast, 4 mm | $16.99 | $32.99 | $65.99 | |

| Officeworks, Australia, June 2023 [@officeworks_prices] | A2 | A1 | A0 |
|---|---|---|---|
| 5 mm foam board with 160 gsm coated paper | A$35 | A$60 | A$85 |
| 10 mm honeycomb | A$49 | A$84 | A$119 |
| 5 mm corflute poster | A$100 | A$105 | A$115 |

- No shop sells a rigid board for less in black and white.
- The Officeworks plan prints in black and white are cheaper, but they take at most 15 % ink cover. A
  ChArUco board is about 70 to 75 % black (calculated).
- The research found no reliable walk-in price for a rigid board in the UK.

## Board and finish

- Matte with no lamination. Gloss lamination can hide squares and markers from a camera (guess).
- 5 mm foam board bends at A0 and 36 × 48 in (guess). Honeycomb of 10 mm or ACM of 3 mm is stiffer.
- Avoid the mounted poster of FedEx and the paper-mounted board of Staples. They have forced
  lamination.

## File

- Shops ask for a bleed of 3 mm or ⅛ in [@fourover_bleed]. Officeworks uses 5 mm for mounted posters
  and 10 mm for corflute, PVC and ACM.
- A trade printer that trims by hand uses crop marks [@prontaprint_posters]. The order flows for rigid
  boards do not ask for them.
- An online designer can fit the file to its template, and the board then has the wrong size. The page
  size must be the same as the template. A ruler check across some squares finds the error.

## Colour

- C60 K100 is a usual "cool" black with 160 % ink [@fourover_black]. Shops want fine text and QR codes in
  K100 only [@stationeryhq_black].
- The values of the arrows and the logo come from sRGB through the profile GRACoL2013
  [@icc_gracol2013], with Ghostscript 10.03, relative colorimetric with black-point compensation,
  rounded to 5 %. If a shop asks for a profile, use this one. FOGRA51 does not permit redistribution
  [@icc_fogra51].
- Walk-in printers place one colour on another within about 10 to 40 µm. The tolerance of offset print
  is 0.10 mm [@printplanet_registration]. The two are small beside the smallest marker cell, about
  1.1 mm at squares of 10 mm (calculated).
- Ink spread makes each black square larger. A user must measure from one edge to the same edge some
  squares away, because the spread then cancels.

## QR code

A link of 42 bytes or less is QR version 3 at level M, and 62 bytes is the limit of version 4
[@qr_versions]. The longest print-shop link has 51 bytes (measured by `scripts/check-links.ts`).

## Not built

| Option | Status | Reason |
|---|---|---|
| Monochrome file | not built | No shop is cheaper for it. The link letter `g` is reserved. |
| Boards larger than 36 × 48 in, for example 48 × 96 in | not built | They need a sign shop. Append a size code. |
| B0, and 22 × 28 in | not built | B0 is over the cap. Only FedEx sells 22 × 28 in. |
| Custom size, or a size that fits the chart | refused | [ADR-4A51](../decisions/entries/4A51-print-shop-makes-one-rigid-board-at-a-standard-size.md) |
| ICC profile and PDF/X | not built | Walk-in shops use their own profile. |
| Larger ArUco dictionary | refused | [ADR-4A51](../decisions/entries/4A51-print-shop-makes-one-rigid-board-at-a-standard-size.md) |
| Outlined text on home charts | not built | It changes each home chart, so it needs a major version. |

## Next step

Order one board from a shop. Measure the distance across at least 300 mm of squares in the two
directions, and calibrate with the board. When the error is more than the ruler can show, or the camera
does not find all markers, do not advise that product.
