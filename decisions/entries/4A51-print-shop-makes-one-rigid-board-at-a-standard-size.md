# 4A51 — The print-shop mode makes one rigid board at a standard size

**Status:** accepted, 2026-12-23 (user, decided 2026-10-28; moved from the plan of the print-shop
mode). The entry stays accepted: no other document states its rules in full.

## Decision

1. **One sheet.** The mode "Print shop" makes one board at exactly 1:1, with no tiles, no assembly
   guide and no sheet header. The app refuses a board that does not fit. It does not scale the board.
2. **Rigid boards.** Prices, sizes and file rules come from foam board, corflute, PVC and ACM
   products, not from paper posters.
3. **Standard sizes only.** `SHOP_SIZES` in `src/print/shopSizes.ts` lists them. The default is the
   first size that holds the chart: the sizes of the selected unit by area, then the other sizes.
4. **The 36 in cap.** The trim is at most 36 × 48 in (914.4 × 1219.2 mm). Bleed and crop marks do not
   count. The app tells the user why. The cap can go up later. It must not go down, because printed
   boards then do not open.
5. **End stops.** The square, X and Y stop at the largest value that fits the selected size and at 250
   markers (X·Y ≤ 501). A change of X or Y does not change the square or the distance.
6. **Quiet zone.** `min(25, max(10, s/4))` mm of white on each side, inside the trim. The largest
   square is 288 mm.
7. **Bleed and marks.** The default is the standard bleed (3 mm, or ⅛ in) and no crop marks. The
   bleed comes from a fixed list. Crop marks and the slug are an option.
8. **Units.** The unit starts as inches in US, CA and PR, and as mm in each other region.
9. **The link wins.** A scanned board opens in the same mode, size, unit, bleed and marks. Local
   storage gives only the first bleed and marks of a new session.
10. **Home stays the same.** A change for the print-shop mode does not change a home chart.
    `npm run check:home-golden` checks it.
11. **Advice to the user.** Matte, with no lamination. Foam board of 5 mm up to 24 × 36 in, and 10 mm
    honeycomb or 3 mm ACM above that. The order note tells the shop to print at 100 %.

## Reason

- A calibration board must be flat and have the correct size.
- Walk-in shops sell rigid boards in fixed sizes. The largest size at most of them is 36 × 48 in.
- Most order flows for rigid boards want a page of trim and bleed, with no marks.
- Gloss lamination causes glare, and a camera then loses squares and markers.
- An uncapped quiet zone would take 72 mm on each side at 288 mm.

## Evidence

- [`research/print-shop-boards.md`](../../research/print-shop-boards.md) gives the products, the
  prices and the sources.
- `scripts/check-shop.ts` checks the sizes, the cap, the end stops and the quiet zone.
- No shop has made a board from the PDF yet. The user decided on 2026-10-28 to build the mode before
  that check, and 2.0.0 has it.

## Alternatives rejected

- **A free size or a size that fits the chart.** Shops do not sell such rigid boards.
- **A larger ArUco dictionary, for more than 250 markers.** The detector of FreeMoCap must use the same
  dictionary.
- **Crop marks by default.** A printer that prints on the board would print the marks on it.

## Not repeated

- Do not use the US test for working-distance units or the Letter regions to select the unit. Canadian
  shops sell in inches, and some Letter regions can sell ISO sizes.
- Do not add a print-shop size to `PAPERS`. The home mode puts tiles and its banner on each paper there.
