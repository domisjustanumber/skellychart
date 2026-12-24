/**
 * The print-shop sheet: one SVG page of trim plus bleed (plus a crop-mark margin and slug when crop marks
 * are on), with the compact banner, the board at exactly 1:1 and the corner marker, and every glyph an
 * outlined path, so the PDF carries no fonts. The same SVG feeds the preview and the PDF.
 *
 * Load this module with `await import()`: it pulls in the glyph outline table.
 */
import {APP_VERSION_DISPLAY} from '../appVersion.js';
import {renderCharucoBoardSvgFragment} from '../charuco/board.js';
import {buildCharucoDocumentationUrl} from './charucoDocUrl.js';
import {PIXELS_PER_MM} from './constants.js';
import {GLYPH_CAP_HEIGHT_EM} from './glyphOutlines.generated.js';
import {helveticaTextWidthPx} from './helveticaMetrics.js';
import {interpolate, pdfLabels} from './labels.js';
import {layoutCompactBanner} from './originBannerLayout.js';
import {svgBannerParts} from './originBannerSvg.js';
import {outlineText} from './outlineText.js';
import {resolveQrLinkSourceUrl} from './qrLinkTarget.js';
import {generateQrSvgFragment} from './qrSvg.js';
import type {ShopLayout} from './shopLayout.js';
import {
    bleedMmForUnit,
    formatShopTrim,
    SHOP_CROP_MARK_LENGTH_MM,
    shopMediaMarginMm,
    type ShopPrintOptions,
    type ShopSizeChoice,
} from './shopSizes.js';
import {printedBoard, svgCornerMarker} from './svgPrimitives.js';
import {svgRootOuterSizeAttrsUnit, svgSheetRoot} from './svgUtils.js';

/**
 * Fill marking the board's squares and marker cells, which print as rich black (C60 K100). Only print-shop
 * sheets use it; the PDF export maps it through {@link SHOP_CMYK_BY_RGB}, and it never reaches home output.
 */
export const SHOP_RICH_BLACK_FILL = 'rgb(0,0,1)';

/**
 * CMYK (0..1) for every colour a print-shop sheet draws, keyed by rounded `r,g,b`. Large black areas (squares,
 * marker cells) get cyan under K100 for a deeper black (160% ink); fine features (text, QR, crop marks, the
 * logo outline) are K100 only, so misregistration cannot fringe them. The arrows and logo colours are sRGB →
 * GRACoL2013_CRPC6, relative colorimetric with black-point compensation, rounded to 5%.
 */
export const SHOP_CMYK_BY_RGB: Readonly<Record<string, readonly [number, number, number, number]>> = {
    '0,0,1': [0.6, 0, 0, 1],
    '0,0,0': [0, 0, 0, 1],
    '255,255,255': [0, 0, 0, 0],
    '165,40,37': [0, 0.95, 0.8, 0.35],
    '51,108,52': [0.7, 0.1, 0.85, 0.45],
    '148,196,199': [0.45, 0.1, 0.2, 0],
    '217,81,87': [0, 0.8, 0.55, 0.1],
};

/** Crop-mark stroke: 0.25 pt. */
const CROP_MARK_STROKE_MM = (0.25 * 25.4) / 72;
/** Slug type: 6 pt. */
const SLUG_FONT_MM = (6 * 25.4) / 72;
/** Slug baseline below the bleed edge, and its inset from the trim's sides (mm). */
const SLUG_BASELINE_BELOW_BLEED_MM = 3.5;
const SLUG_SIDE_INSET_MM = 3;

/** A box in mm on the page (MediaBox coordinates, from the top-left corner). */
export interface PageBoxMm {
    x: number;
    y: number;
    w: number;
    h: number;
}

/** A print-shop board as laid out on its size, and how to print it. */
export interface ShopBoard {
    squaresX: number;
    squaresY: number;
    squareMm: number;
    layout: ShopLayout;
    size: ShopSizeChoice;
    options: ShopPrintOptions;
}

export interface ShopSheetSvg {
    svg: string;
    mediaMm: {w: number; h: number};
    trimBoxMm: PageBoxMm;
    bleedBoxMm: PageBoxMm;
    /** The chart link its QR opens (with the shop `t` field). */
    chartUrl: string;
}

/** Slug text, dropping parts from the right until it fits `maxWidthPx` (outlined text advances by the AFM widths). */
function slugLine(parts: string[], fontPx: number, maxWidthPx: number): string {
    for (let n = parts.length; n > 0; n--) {
        const line = parts.slice(0, n).join(' | ');
        if (helveticaTextWidthPx(line, fontPx) <= maxWidthPx) {
            return line;
        }
    }
    return '';
}

/** Renders the print-shop sheet with its QR. */
export function renderShopPrintSvg({squaresX, squaresY, squareMm, layout, size, options}: ShopBoard): ShopSheetSvg {
    const ppm = PIXELS_PER_MM;
    const version = APP_VERSION_DISPLAY;
    const chartUrl = buildCharucoDocumentationUrl(resolveQrLinkSourceUrl(), squaresX, squaresY, squareMm, {kind: 'shop', size, options});
    const bleedMm = bleedMmForUnit(options.bleed, size.unit);
    const marginMm = shopMediaMarginMm(bleedMm, options.cropMarks);
    const mediaW = layout.trimWMm + 2 * marginMm;
    const mediaH = layout.trimHMm + 2 * marginMm;

    // Content origin on whole px; banner and board keep their exact sizes relative to it.
    const cx = Math.round(layout.content.x * ppm);
    const cy = Math.round(layout.content.y * ppm);
    const contentW = Math.round(layout.content.w * ppm);
    const bannerH = Math.round(layout.banner.h * ppm);
    const boardW = Math.round(squaresX * squareMm * ppm);
    const boardH = Math.round(squaresY * squareMm * ppm);
    const boardX = cx + Math.round((contentW - boardW) / 2);
    const boardY = cy + bannerH;

    const banner = layoutCompactBanner(
        {version, squareLengthMm: squareMm, squaresX, squaresY, capHeightEm: GLYPH_CAP_HEIGHT_EM},
        {left: cx, top: cy, right: cx + contentW},
    );

    const {geom} = printedBoard(squaresX, squaresY, squareMm);
    const trimParts = [
        ...svgBannerParts(banner, generateQrSvgFragment(chartUrl), outlineText),
        `<svg x="${boardX}" y="${boardY}" width="${boardW}" height="${boardH}" viewBox="0 0 ${boardW} ${boardH}" overflow="hidden">` +
            `<rect width="${boardW}" height="${boardH}" fill="#fff"/>` +
            renderCharucoBoardSvgFragment(boardW, boardH, geom, undefined, SHOP_RICH_BLACK_FILL) +
            `</svg>`,
        svgCornerMarker(ppm, boardX, boardY, outlineText),
    ];

    const m = marginMm * ppm;
    const parts = [
        '<rect width="100%" height="100%" fill="#fff"/>',
        `<g transform="translate(${+m.toFixed(3)} ${+m.toFixed(3)})">${trimParts.join('')}</g>`,
    ];
    if (options.cropMarks) {
        const x0 = m;
        const y0 = m;
        const x1 = m + layout.trimWMm * ppm;
        const y1 = m + layout.trimHMm * ppm;
        const near = bleedMm * ppm;
        const far = (bleedMm + SHOP_CROP_MARK_LENGTH_MM) * ppm;
        const n = (v: number) => +v.toFixed(3);
        const d = [
            // Each corner: one mark on each trim edge line, from the bleed edge outward.
            `M${n(x0 - far)} ${n(y0)}H${n(x0 - near)}M${n(x0)} ${n(y0 - far)}V${n(y0 - near)}`,
            `M${n(x1 + near)} ${n(y0)}H${n(x1 + far)}M${n(x1)} ${n(y0 - far)}V${n(y0 - near)}`,
            `M${n(x0 - far)} ${n(y1)}H${n(x0 - near)}M${n(x0)} ${n(y1 + near)}V${n(y1 + far)}`,
            `M${n(x1 + near)} ${n(y1)}H${n(x1 + far)}M${n(x1)} ${n(y1 + near)}V${n(y1 + far)}`,
        ].join('');
        parts.push(`<path d="${d}" fill="none" stroke="#000" stroke-width="${n(CROP_MARK_STROKE_MM * ppm)}"/>`);

        const fontPx = SLUG_FONT_MM * ppm;
        const vars = {
            trim: formatShopTrim(layout.trimWMm, layout.trimHMm, size.unit),
            squaresX,
            squaresY,
            mm: squareMm,
            version,
        };
        const slug = slugLine(
            pdfLabels.shopSlugParts.map((t) => interpolate(t, vars)),
            fontPx,
            (layout.trimWMm - 2 * SLUG_SIDE_INSET_MM) * ppm,
        );
        parts.push(
            outlineText(slug, {
                x: x0 + SLUG_SIDE_INSET_MM * ppm,
                y: y1 + (bleedMm + SLUG_BASELINE_BELOW_BLEED_MM) * ppm,
                fontPx,
            }),
        );
    }

    return {
        svg: svgSheetRoot(mediaW, mediaH, svgRootOuterSizeAttrsUnit(mediaW, mediaH), parts.join('')),
        mediaMm: {w: mediaW, h: mediaH},
        trimBoxMm: {x: marginMm, y: marginMm, w: layout.trimWMm, h: layout.trimHMm},
        bleedBoxMm: {x: marginMm - bleedMm, y: marginMm - bleedMm, w: layout.trimWMm + 2 * bleedMm, h: layout.trimHMm + 2 * bleedMm},
        chartUrl,
    };
}

/**
 * PDF document properties for the print-shop file. The subject carries the same facts as the slug and the
 * order note (100%, trim, square size); the keywords carry the chart link.
 */
export function shopPdfProperties(
    {squaresX, squaresY, squareMm, layout, size}: Omit<ShopBoard, 'options'>,
    chartUrl: string,
): {title: string; subject: string; keywords: string; creator: string} {
    const trim = formatShopTrim(layout.trimWMm, layout.trimHMm, size.unit).replace(/ × /g, ' x ');
    return {
        title: `FreeMoCap ChArUco calibration board ${squaresX} x ${squaresY}, ${squareMm} mm squares`,
        subject: `Trim ${trim} - print at 100%, do not scale - square ${squareMm} mm - CMYK, print as supplied`,
        keywords: `FreeMoCap, ChArUco, calibration, print shop, ${chartUrl}`,
        creator: `skellychart v${APP_VERSION_DISPLAY}`,
    };
}
