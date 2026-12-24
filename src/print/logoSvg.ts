/** The FreeMoCap logo every banner draws: `public/freemocap-logo.svg`, built into the bundle by `vite.config.ts`. */

function stripOuterSvgWrapper(svgXml: string): string {
    const t = svgXml.trim().replace(/^<\?xml[\s\S]*?\?>/, '').trimStart();
    const m = t.match(/<svg\b[\s\S]*?>([\s\S]*)<\/svg>\s*$/i);
    return m?.[1]?.trim() ?? t;
}

/**
 * Embedded `<image xlink:href="*.png">` from Illustrator export — files are not shipped; drop so
 * Inkscape does not show missing-image tiles when editing the chart.
 */
function stripEmbeddedPngImages(svgInner: string): string {
    return svgInner.replace(
        /<image\b[\s\S]*?(?:xlink:href|href)\s*=\s*["'][^"']*\.png["'][\s\S]*?(?:\/>|>[\s\S]*?<\/image>)/gi,
        '',
    );
}

/**
 * Inline logo markup (nested `<svg>`) so exported charts open in Inkscape; a top-level `<image
 * href="data:image/svg+xml,...">` is often shown as broken there, and `xlink:href` on `<image>` is
 * still what many SVG 1.1 tools expect for external images.
 */
export const LOGO_SVG_INNER = stripEmbeddedPngImages(stripOuterSvgWrapper(__FREEMOCAP_LOGO_SVG__));
