# 530V — Printed chart links keep their meaning, and only new codes are appended

**Status:** accepted, 2026-12-23 (user, decided 2026-10-28; moved from the plan of the print-shop
mode). The entry stays accepted: no other document states the rules 2 to 6 in full.

## Decision

1. **Old links work.** Each QR link that a chart carries opens the same board in each later version.
   Do not give a new meaning to a field, a paper code or a print-shop size code. Append new codes.
2. **Codes.** `PAPER_LINK_CODES` and `SHOP_SIZE_LINK_CODES` in `src/print/charucoDocUrl.ts` are
   fixed. The index in the list is the code in the link.
3. **Mode.** A home chart writes the paper field `p`, and `n` when it has no banner. A print-shop
   board writes the trim field `t`. When a link has the two fields, `t` decides.
4. **Field `t`.** It holds the size code, the unit letter when the unit is not the unit of the size,
   then the options in a fixed order: `e` or `b<mm>` for the bleed, `c` for crop marks. A default
   writes nothing. A new option letter must also join the split class of the parser.
5. **Reserved.** The letter `g` is for a monochrome file. The parser reads it, the app ignores it and
   the writer does not write it.
6. **Damaged links.** The parser reads the board, then the size, then the options. A bad size does not
   lose the board, and a bad option does not lose the size. The app shows a notice when it opens a
   default in place of a bad value.
7. **Major version.** A change of a printed label, the printed layout or the meaning of the link needs
   a new major version. The version 2.0.0 was the first with this format.

## Reason

- A printed board cannot change. A user scans it months later.
- The free digits of the paper field cannot hold 13 sizes, the unit and the options.

## Evidence

- `scripts/check-links.ts` holds a table of each link format that was printed, and `npm run build`
  runs it. It also checks that the longest link stays at QR version 4 or lower.
- The site published 2.0.0 on 2026-11-17, from commit `58d245f`. The format is fixed from that day.

## Alternatives rejected

- **The free digits 4 to 9 of the paper field.** They cannot hold the size and the options, and then
  no digit stays for a new home paper.
- **Codes for a custom size and for a size that fits the chart.** They were removed before 2.0.0.
  A parser of version 2 reads such a code as a bad size.
