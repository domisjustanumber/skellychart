/**
 * Banner geometry, shared by the sheet renderer and tiling, which reserves a single-sheet chart's banner
 * strip from this same layout ({@link originBannerReserveMm}). Every banner has the logo, the chart info and
 * the QR ({@link layoutBannerFrame}); home sheets add instructions between the logo and the chart info
 * ({@link layoutOriginBanner}), print-shop boards do not ({@link layoutCompactBanner}).
 *
 * Text is measured with fixed Helvetica metrics rather than a browser canvas, so the banner wraps
 * identically on every device and in both Print and Save as PDF, and the reserved strip is exactly the
 * rendered banner height.
 */
import {APP_VERSION_DISPLAY} from '../appVersion.js';
import {
    BOARD_GRID_MAX,
    CHARUCO_SQUARE_MM_MAX,
    MM_ORIGIN_BANNER_BELOW_GAP_MM,
    ORIGIN_BANNER_TEXT_BASELINE_OFFSET_MM,
    ORIGIN_BANNER_VISUAL_SCALE,
    ORIGIN_GAP_BOARD_INFO_TO_INSTRUCTIONS_MM,
    ORIGIN_GAP_QR_TO_BOARD_INFO_MM,
    ORIGIN_GAP_SKELLY_TO_INSTRUCTIONS_MM,
    ORIGIN_WRITE_IN_BOX_GAP_MM,
    ORIGIN_WRITE_IN_BOX_H_MM,
    ORIGIN_WRITE_IN_BOX_W_MM,
    PIXELS_PER_MM,
    QR_SIZE_MM,
    SKELLY_TOP_HEIGHT_MM,
} from './constants.js';
import {HELVETICA_CAP_HEIGHT_EM, helveticaTextWidthPx} from './helveticaMetrics.js';
import {type SafeRectPx, sheetSafeRectPx} from './sheetGeometry.js';
import {interpolate, pdfLabels} from './labels.js';
import {SKELLY_LOGO_NATURAL_W_OVER_H} from './skellyLogo.js';

const bannerBodyFontPx = Math.round(26 * (PIXELS_PER_MM / 12) * ORIGIN_BANNER_VISUAL_SCALE);

/** Banner type (px at `PIXELS_PER_MM`); the assembly guide's own text is set in its body size too. */
export const BANNER_TYPE_PX = {
    titleFontPx: Math.round(24 * (PIXELS_PER_MM / 12) * ORIGIN_BANNER_VISUAL_SCALE),
    bodyFontPx: bannerBodyFontPx,
    bodyLineLead: bannerBodyFontPx + Math.max(4, Math.round(0.52 * PIXELS_PER_MM * ORIGIN_BANNER_VISUAL_SCALE)),
    /** Gap between a column title and its first body line. */
    vGap: Math.max(4, Math.round(PIXELS_PER_MM * ORIGIN_BANNER_VISUAL_SCALE)),
};

/** QR code side (px at `PIXELS_PER_MM`) on every banner. */
export const BANNER_QR_PX = Math.max(32, Math.round(QR_SIZE_MM * PIXELS_PER_MM));

const bannerLogoHeightPx = Math.max(1, Math.round(SKELLY_TOP_HEIGHT_MM * PIXELS_PER_MM));

/** Logo box (px at `PIXELS_PER_MM`) on every banner: fixed height, natural aspect of `public/freemocap-logo.svg`. */
export const BANNER_LOGO_PX = {
    widthPx: Math.max(1, Math.round(SKELLY_LOGO_NATURAL_W_OVER_H * bannerLogoHeightPx)),
    heightPx: bannerLogoHeightPx,
};

const BELOW_GAP_PX = Math.round(MM_ORIGIN_BANNER_BELOW_GAP_MM * PIXELS_PER_MM);

/** The chart a banner describes. */
export interface BannerChart {
    /** Version as printed in the chart-info title (`APP_VERSION_DISPLAY`). */
    version: string;
    squareLengthMm: number;
    squaresX: number;
    squaresY: number;
    /**
     * Cap height (em) of the face the banner is drawn in, for centring the write-in label on its box:
     * `HELVETICA_CAP_HEIGHT_EM` (default); outlined shop text passes `GLYPH_CAP_HEIGHT_EM`.
     */
    capHeightEm?: number;
}

/** Where a banner goes (px): its top and sides. A home sheet's safe area is one. */
export type BannerBoxPx = Pick<SafeRectPx, 'left' | 'top' | 'right'>;

/** Whose measuring line the instructions carry: a single-sheet chart's, or a multi-sheet chart's assembly guide's. */
export type BannerInstructions = 'chart' | 'guide';

export interface BannerLayout {
    left: number;
    /** Top edge of the logo and the QR. */
    top: number;
    /** `hanging` baseline of the column titles. */
    titleY: number;
    /** `hanging` baseline of the first body line under a column title. */
    bodyY: number;
    /** Left edge of what stands beside the logo: the instructions, or the chart info at its widest. */
    besideLogoX: number;
    qrX: number;
    /** Right edge the chart-info block is anchored to. */
    boardInfoRight: number;
    boardTitle: string;
    /** Chart-info body text, each piece right-aligned at `right` with its `hanging` baseline at `y`. */
    boardInfoLines: {text: string; right: number; y: number}[];
    /** Empty box for writing the measured square length in. */
    writeInBox: {x: number; y: number; w: number; h: number};
    /** Left edge of the widest chart-info line. */
    infoLeft: number;
    /** Instruction body lines; none on a compact banner. */
    instructionLines: string[];
    /** Bottom of the banner including the gap below it. */
    bottom: number;
}

/** Greedy word wrap with Helvetica metrics; a word wider than `maxW` gets a line of its own. */
export function wrapHelvetica(text: string, fontPx: number, bold: boolean, maxW: number): string[] {
    const lines: string[] = [];
    for (const para of text.split('\n')) {
        const stripped = para.trim();
        if (!stripped) {
            lines.push('');
            continue;
        }
        let lineWords: string[] = [];
        for (const w of stripped.split(/\s+/)) {
            const trial = [...lineWords, w].join(' ');
            if (helveticaTextWidthPx(trial, fontPx, bold) <= maxW || lineWords.length === 0) {
                lineWords.push(w);
            } else {
                lines.push(lineWords.join(' '));
                lineWords = [w];
            }
        }
        if (lineWords.length) {
            lines.push(lineWords.join(' '));
        }
    }
    return lines;
}

const chartLabel = ({squareLengthMm, squaresX, squaresY, version}: BannerChart): string =>
    `${squareLengthMm} mm, ${squaresX}×${squaresY}, v${version}`;

/**
 * What every banner has: the logo, the chart info and the QR, with at least `instructionsPx` left free between
 * the logo and the chart info (which wraps to leave it).
 */
function layoutBannerFrame(chart: BannerChart, box: BannerBoxPx, instructionsPx: number): BannerLayout {
    const {version, squareLengthMm, squaresX, squaresY} = chart;
    const ppm = PIXELS_PER_MM;
    const {titleFontPx, bodyFontPx, bodyLineLead, vGap} = BANNER_TYPE_PX;
    const {left, top} = box;
    const titleY = top + Math.round(ORIGIN_BANNER_TEXT_BASELINE_OFFSET_MM * ppm);
    const bodyY = titleY + titleFontPx + vGap;
    const qrX = box.right - BANNER_QR_PX;
    const besideLogoX = left + BANNER_LOGO_PX.widthPx + Math.round(ORIGIN_GAP_SKELLY_TO_INSTRUCTIONS_MM * ppm);

    // The chart-info block is right-anchored at `boardInfoRight`, so it grows left into the
    // instructions column instead of toward the QR code.
    const boardInfoRight = qrX - Math.round(ORIGIN_GAP_QR_TO_BOARD_INFO_MM * ppm);
    const infoMaxW = Math.max(1, boardInfoRight - besideLogoX - instructionsPx);
    const info = pdfLabels.originChartInfo;
    const vars = {version, mm: squareLengthMm, squaresX, squaresY};
    const boardTitle = interpolate(info.title, vars);
    const boardInfoLines: BannerLayout['boardInfoLines'] = [];
    let infoLeft = boardInfoRight - helveticaTextWidthPx(boardTitle, titleFontPx, true);
    let y = bodyY;
    for (const line of info.lines.flatMap((para) => wrapHelvetica(interpolate(para, vars), bodyFontPx, false, infoMaxW))) {
        boardInfoLines.push({text: line, right: boardInfoRight, y});
        infoLeft = Math.min(infoLeft, boardInfoRight - helveticaTextWidthPx(line, bodyFontPx));
        y += bodyLineLead;
    }
    // "label [box] unit" on one line, the text centred on the box: right to left from the anchor.
    const {before, after} = info.writeIn;
    const gap = Math.round(ORIGIN_WRITE_IN_BOX_GAP_MM * ppm);
    const w = Math.round(ORIGIN_WRITE_IN_BOX_W_MM * ppm);
    const h = Math.round(ORIGIN_WRITE_IN_BOX_H_MM * ppm);
    const boxTop = y + gap;
    // The `hanging` baseline sits at the cap top.
    const textY = boxTop + Math.round((h - (chart.capHeightEm ?? HELVETICA_CAP_HEIGHT_EM) * bodyFontPx) / 2);
    let right = boardInfoRight;
    boardInfoLines.push({text: after, right, y: textY});
    right -= helveticaTextWidthPx(after, bodyFontPx) + gap;
    const writeInBox = {x: right - w, y: boxTop, w, h};
    right -= w + gap;
    boardInfoLines.push({text: before, right, y: textY});
    right -= helveticaTextWidthPx(before, bodyFontPx);
    infoLeft = Math.min(infoLeft, right);
    const infoBottom = boxTop + h + gap + (bodyLineLead - bodyFontPx);

    return {
        left,
        top,
        titleY,
        bodyY,
        besideLogoX,
        qrX,
        boardInfoRight,
        boardTitle,
        boardInfoLines,
        writeInBox,
        infoLeft,
        instructionLines: [],
        bottom: Math.max(infoBottom, top + BANNER_QR_PX, top + BANNER_LOGO_PX.heightPx) + BELOW_GAP_PX,
    };
}

/** A home sheet's banner. Throws when the instructions and the chart info do not fit side by side in `box`. */
export function layoutOriginBanner(chart: BannerChart, box: BannerBoxPx, instructions: BannerInstructions): BannerLayout {
    const gapPx = Math.round(ORIGIN_GAP_BOARD_INFO_TO_INSTRUCTIONS_MM * PIXELS_PER_MM);
    const minWidthPx = Math.max(1, Math.round(12 * PIXELS_PER_MM));
    const frame = layoutBannerFrame(chart, box, gapPx + minWidthPx);
    const widthPx = frame.infoLeft - gapPx - frame.besideLogoX;
    if (widthPx < minWidthPx) {
        throw new Error(
            `Origin banner columns do not fit side by side in ${(box.right - box.left) / PIXELS_PER_MM} mm (${chartLabel(chart)}); shorten the chart-info text or reduce the gaps.`,
        );
    }
    const measure = instructions === 'guide' ? pdfLabels.originMeasureGuide : pdfLabels.originMeasureChart;
    const {bodyFontPx, bodyLineLead} = BANNER_TYPE_PX;
    const instructionLines = wrapHelvetica(interpolate(pdfLabels.originInstructionsBody, {measure}), bodyFontPx, false, widthPx);
    const instructionsBottom = frame.bodyY + instructionLines.length * bodyLineLead;
    return {...frame, instructionLines, bottom: Math.max(frame.bottom, instructionsBottom + BELOW_GAP_PX)};
}

/** A print-shop board's banner, without instructions. Throws when the chart info would wrap or reach the logo. */
export function layoutCompactBanner(chart: BannerChart, box: BannerBoxPx): BannerLayout {
    const frame = layoutBannerFrame(chart, box, 0);
    // The write-in line is two more pieces.
    if (frame.boardInfoLines.length > pdfLabels.originChartInfo.lines.length + 2) {
        throw new Error(`The compact banner's chart info wraps in its box (${chartLabel(chart)}).`);
    }
    if (frame.infoLeft < frame.besideLogoX) {
        throw new Error(`The compact banner's chart info runs into the logo (${chartLabel(chart)}).`);
    }
    return frame;
}

/** Reserved strips (mm) by sheet size; the version is fixed for the whole run, so the size is the key. */
const reserveMmBySheet = new Map<string, number>();

/**
 * Origin-banner strip (mm, from the safe top margin through the gap below the banner) on a sheet this
 * size. Tiling (`tiling.ts`, and so `feasibilityRules.ts`) reserves it above a single-sheet chart and the
 * renderer (`svgAssemblyCore.ts`) draws the banner in it, so the sheet count shown in the UI is the sheet
 * count printed. It is the banner laid out for the largest grid and square length: Helvetica digits all
 * have the same width, so those give the widest chart info and the narrowest instructions column, and
 * so the tallest banner. `npm run check:banner` proves every chart's banner is exactly this tall.
 */
export function originBannerReserveMm(paperWMm: number, paperHMm: number): number {
    const key = `${paperWMm}x${paperHMm}`;
    let mm = reserveMmBySheet.get(key);
    if (mm === undefined) {
        const largest = {
            version: APP_VERSION_DISPLAY,
            squareLengthMm: CHARUCO_SQUARE_MM_MAX,
            squaresX: BOARD_GRID_MAX,
            squaresY: BOARD_GRID_MAX,
        };
        const {top, bottom} = layoutOriginBanner(largest, sheetSafeRectPx(paperWMm, paperHMm, PIXELS_PER_MM), 'chart');
        mm = (bottom - top) / PIXELS_PER_MM;
        reserveMmBySheet.set(key, mm);
    }
    return mm;
}

/** A box so wide that the compact banner never wraps in it. */
const COMPACT_PROBE_BOX: BannerBoxPx = {left: 0, top: 0, right: 1e6};

/** Narrowest box (px) the compact banner fits without wrapping: logo, gap, widest chart-info line, gap, QR. */
export function compactBannerMinWidthPx(chart: BannerChart): number {
    const {besideLogoX, infoLeft} = layoutCompactBanner(chart, COMPACT_PROBE_BOX);
    return Math.ceil(besideLogoX + (COMPACT_PROBE_BOX.right - infoLeft));
}

/** Compact banner height (mm) from its top through the gap below it; it does not depend on the box width. */
export function compactBannerHeightMm(chart: BannerChart): number {
    return layoutCompactBanner(chart, COMPACT_PROBE_BOX).bottom / PIXELS_PER_MM;
}
