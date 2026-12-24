/**
 * A banner drawn from its layout (`originBannerLayout.ts`): logo, instructions, chart info and QR. Home
 * sheets and the assembly guide draw the full banner; print-shop boards draw the compact one with
 * outlined text.
 */
import {APP_VERSION_DISPLAY} from '../appVersion.js';
import {PIXELS_PER_MM} from './constants.js';
import {pdfLabels} from './labels.js';
import {LOGO_SVG_INNER} from './logoSvg.js';
import {
    BANNER_LOGO_PX,
    BANNER_QR_PX,
    BANNER_TYPE_PX,
    type BannerBoxPx,
    type BannerInstructions,
    type BannerLayout,
    layoutOriginBanner,
} from './originBannerLayout.js';
import {SKELLY_LOGO_VIEWBOX_H, SKELLY_LOGO_VIEWBOX_W} from './skellyLogo.js';
import {type SvgTextEmitter, svgTextLines} from './svgPrimitives.js';

/** The chart and artwork a home banner is drawn from; its layout depends only on these and the sheet. */
export interface OriginBannerInputs {
    squaresX: number;
    squaresY: number;
    squareLengthMm: number;
    qrSvgFragment: string;
}

/**
 * A laid-out banner's SVG parts: the right-aligned chart info (bold title, then the body pieces and the
 * write-in box for the measured square length), logo, any instructions and the QR. With `emitText`
 * (print-shop outlines), each line of text is drawn by it.
 */
export function svgBannerParts(b: BannerLayout, qrSvgFragment: string, emitText?: SvgTextEmitter): string[] {
    const {titleFontPx, bodyFontPx, bodyLineLead} = BANNER_TYPE_PX;
    const {writeInBox} = b;
    const sw = Math.max(1, Math.round(0.25 * PIXELS_PER_MM));
    const parts = [
        svgTextLines([{text: b.boardTitle, x: b.boardInfoRight, y: b.titleY}], {fontPx: titleFontPx, bold: true, anchor: 'end'}, emitText),
        svgTextLines(b.boardInfoLines.map(({text, right, y}) => ({text, x: right, y})), {fontPx: bodyFontPx, anchor: 'end'}, emitText),
        `<rect x="${writeInBox.x + sw / 2}" y="${writeInBox.y + sw / 2}" width="${writeInBox.w - sw}" height="${writeInBox.h - sw}" fill="#fff" stroke="#000" stroke-width="${sw}"/>`,
        `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" x="${b.left}" y="${b.top}" width="${BANNER_LOGO_PX.widthPx}" height="${BANNER_LOGO_PX.heightPx}" viewBox="0 0 ${SKELLY_LOGO_VIEWBOX_W} ${SKELLY_LOGO_VIEWBOX_H}" preserveAspectRatio="xMidYMin meet" overflow="hidden">${LOGO_SVG_INNER}</svg>`,
    ];
    if (b.instructionLines.length > 0) {
        parts.push(
            svgTextLines([{text: pdfLabels.originInstructionsTitle, x: b.besideLogoX, y: b.titleY}], {fontPx: titleFontPx, bold: true}, emitText),
            svgTextLines(b.instructionLines.map((text, i) => ({text, x: b.besideLogoX, y: b.bodyY + i * bodyLineLead})), {fontPx: bodyFontPx}, emitText),
        );
    }
    parts.push(
        `<svg x="${b.qrX}" y="${b.top}" width="${BANNER_QR_PX}" height="${BANNER_QR_PX}" overflow="hidden">${qrSvgFragment}</svg>`,
    );
    return parts;
}

/** A home sheet's banner in `box`; `bottom` includes the gap below it. */
export function originBannerSvg(
    {qrSvgFragment, ...chart}: OriginBannerInputs,
    box: BannerBoxPx,
    instructions: BannerInstructions,
): {parts: string[]; bottom: number} {
    const b = layoutOriginBanner({...chart, version: APP_VERSION_DISPLAY}, box, instructions);
    return {parts: svgBannerParts(b, qrSvgFragment), bottom: b.bottom};
}
