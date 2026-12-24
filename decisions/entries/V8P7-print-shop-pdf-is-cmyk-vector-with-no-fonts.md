# V8P7 — The print-shop PDF is CMYK vectors with no fonts

**Status:** accepted, 2026-12-23 (user, decided 2026-10-28; moved from the plan of the print-shop
mode). The entry stays accepted: no other document states its rules in full.

## Decision

1. **Vectors only.** The PDF has one page with no font, image, gradient, pattern or transparency. Each
   character is an outline from Arimo.
2. **Large black areas.** The squares and the marker cells are C60 M0 Y0 K100.
3. **Fine black parts.** Text, the QR code, crop marks and the logo outline are K100 only.
4. **Other colours.** `SHOP_CMYK_BY_RGB` in `src/print/shopSheet.ts` gives the CMYK value of each
   colour. The export stops at a colour that is not in the table.
5. **Marked black.** Only print-shop sheets use the fill `rgb(0,0,1)` for the squares. A home chart
   must not have it.
6. **No colour profile.** The file holds no ICC profile and no output intent. Do not say that it is
   PDF/X.
7. **Page boxes.** The PDF sets the TrimBox and the BleedBox.
8. **Release only.** Only a released version with QR links to `skelly.cam/c` makes the file. A
   development build asks first.
9. **Font source.** The outlines come from Arimo 1.33 at commit
   [`4a6255f`](https://github.com/googlefonts/Arimo/tree/4a6255f269916ae7ad3fc2706b0935e7621396b8),
   which has the licence OFL-1.1. The build keeps the licence text.

## Reason

- K100 in each black gives contrast in infrared light. The cyan makes a large area darker, and the
  total ink is 160 %.
- A small shift between two inks gives a fine part a coloured edge. A part with only black has no edge.
- An RGB black can become about 300 % ink on a flatbed printer, with raised edges.
- A shop can replace a font. An outline cannot change.
- jsPDF cannot write all the data that PDF/X needs.

## Consequences

- The export depends on internals of jsPDF 4.2.1 and svg2pdf.js 2.8.1. Keep the two versions exact, and
  run `npm run check:shop-pdf` after a change of one.
- `outlineText` stops at a character that is not in the glyph table, for example `·`.

## Evidence

- `scripts/check-shop-pdf.ts` checks the page boxes, the colours, the crop marks and that there is no
  font.
- [`research/print-shop-boards.md`](../../research/print-shop-boards.md#colour) gives the sources of
  the ink values.
- The colours have no check on a printed board yet.

## Alternatives rejected

- **C60 M40 Y40 K100, the neutral rich black.** The user selected the black with cyan only.
- **Arimo at commit `77fdf7e`.** The outlines are the same, but its licence file is Apache-2.0.
- **Trapping in the file.** The software of an offset printer does that itself.

## Not repeated

- An empty `/Font` dictionary stays in the PDF. A check must look for a font object, not for `/Font`.
- jsPDF adds 14 fonts to the file when `putOnlyUsedFonts` is not `true`.
