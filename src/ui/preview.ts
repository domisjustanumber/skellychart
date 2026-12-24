/**
 * The preview panel: debounced thumbnails of the sheets as printed (the guide first), the print-shop
 * board as the PDF draws it, and the chart to scale in the scale scene.
 */
import {IS_DEV} from '../env.js';
import {renderCharucoPrintSvg} from '../print/svgDocument.js';
import {svgAssembledChartWithSheetNumbers} from '../print/assemblyGuideSvg.js';
import {sheetColorRgb} from '../print/charucoLayout.js';
import {printedSheetCount} from '../print/tiling.js';
import {perfLog} from '../print/perfDebug.js';
import {PIXELS_PER_MM} from '../print/constants.js';
import {rgbCss} from '../print/svgUtils.js';
import {mountScaleScene, type ScaleSceneChart, scaleSceneMaxPxPerMm} from './scaleScene.js';
import {yieldToMain, yieldToMainUnlessAborted} from './yieldToMain.js';
import {IMPERIAL, snapshotChart, snapshotShopBoard, state} from './appState.js';
import {byId} from './dom.js';
import {shopSummaryText} from './shopControls.js';
import {interpolate, S} from './strings.js';

const MAX_PREVIEW_PAGES = 5;
/** Debounce after the user stops manipulating ranges (keyboard / one-off changes). */
export const PREVIEW_DEBOUNCE_IDLE_MS = 320;
/** Tighter debounce while a range input pointer is active so previews keep up while dragging. */
const PREVIEW_DEBOUNCE_INTERACTIVE_MS = 96;

function svgToDataUrl(svg: string): string {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** The chart to scale in front of two people; mounted by {@link mountPreviewScaleScene}. */
let scaleScene: ReturnType<typeof mountScaleScene> | null = null;

/** Mounts the scale scene; called once in boot. */
export function mountPreviewScaleScene(): void {
    scaleScene = mountScaleScene(byId('scaleScene'), IMPERIAL);
}

function setPreviewBusyMarkup(root: HTMLElement, message: string): void {
    root.replaceChildren();
    const spin = document.createElement('span');
    spin.className = 'preview-busy-ring';
    spin.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.className = 'preview-busy-msg';
    label.textContent = message;
    root.append(spin, label);
}

function setThumbGridPlaceholder(message: string): void {
    const thumbs = byId('thumbGrid');
    thumbs.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'thumb-grid-loading';
    setPreviewBusyMarkup(box, message);
    thumbs.appendChild(box);
}

/** Empties the preview: no sheets, so nothing that describes them (e.g. after a render error). */
function clearPreview(): void {
    byId('fullChartHint').classList.add('hidden');
    byId('previewTruncated').classList.add('hidden');
    byId('thumbGrid').innerHTML = '';
    scaleScene?.update(null);
}

let previewTimer: ReturnType<typeof setTimeout> | null = null;
/** The running preview's; a new run aborts it, so a stale run sees its signal aborted. */
let previewAbort: AbortController | null = null;

export function schedulePreview(delayOverride: number | undefined, pointerGestureHeld: boolean): void {
    if (previewTimer) {
        clearTimeout(previewTimer);
    }
    const scheduleBaselineMs = performance.now();
    const delayMs =
        delayOverride !== undefined
            ? delayOverride
            : pointerGestureHeld
              ? PREVIEW_DEBOUNCE_INTERACTIVE_MS
              : PREVIEW_DEBOUNCE_IDLE_MS;
    previewTimer = setTimeout(() => {
        previewTimer = null;
        void runPreview(scheduleBaselineMs, delayMs);
    }, delayMs);
}

function waitAnimationFrames(count: number): Promise<void> {
    if (count <= 0) {
        return Promise.resolve();
    }
    return new Promise((resolve) => {
        const step = (left: number): void => {
            if (left <= 0) {
                resolve();
                return;
            }
            requestAnimationFrame(() => step(left - 1));
        };
        step(count);
    });
}

/**
 * After assigning SVG data URLs to `<img>`, the slow part is often **paint/composite**, which
 * happens *after* `decode()` resolves. We still `decode()` (readiness), then wait
 * **2× requestAnimationFrame** as a rough proxy for “about to paint”.
 */
async function awaitPreviewImagesDecodedAndPaint(thumbsRoot: HTMLElement): Promise<void> {
    const tDecode = IS_DEV ? performance.now() : 0;
    const pending: Promise<void>[] = Array.from(thumbsRoot.querySelectorAll<HTMLImageElement>('img.thumb-img'), (im) =>
        im.decode().catch(() => {}),
    );
    await Promise.all(pending);
    if (IS_DEV) {
        perfLog('browser <img> decode()', performance.now() - tDecode, `${pending.length} images`);
    }

    const tRaf = IS_DEV ? performance.now() : 0;
    await waitAnimationFrames(2);
    if (IS_DEV) {
        perfLog('2× requestAnimationFrame after decode (paint proxy)', performance.now() - tRaf);
    }
}

/** One preview thumbnail: the sheet image, under its caption when it has one. */
function thumb(caption: string | null, src: string, alt: string, border?: string): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'thumb-wrap';
    if (caption !== null) {
        const cap = document.createElement('p');
        cap.className = 'cap';
        cap.textContent = caption;
        wrap.appendChild(cap);
    }
    const img = document.createElement('img');
    img.className = 'thumb-img';
    img.src = src;
    img.alt = alt;
    if (border) {
        img.style.border = border;
    }
    wrap.appendChild(img);
    return wrap;
}

/** What the preview panel shows once its sheets are rendered. */
interface PreviewContent {
    thumbs: HTMLElement[];
    scene: ScaleSceneChart;
    /** Set when not every sheet has a thumbnail. */
    truncated?: string;
}

/** A preview to render: what it draws is read from the controls when it is made, so a later change cannot mix two. */
interface PreviewJob {
    /** Assembly instructions only make sense when the chart spans several sheets. */
    multi: boolean;
    render(signal: AbortSignal): Promise<PreviewContent>;
}

function homePreview(): PreviewJob | null {
    const chart = snapshotChart();
    if (!chart) {
        return null;
    }
    const {tiling} = chart;
    const multi = tiling.pageCount > 1;
    return {
        multi,
        async render(signal) {
            // Only the thumbnails that are shown are rendered; sheet headers still count every chart sheet.
            const {sheets, guide} = await renderCharucoPrintSvg(chart, {
                maxSheets: MAX_PREVIEW_PAGES,
                betweenSheets: () => yieldToMainUnlessAborted(signal),
            });
            const thumbs = sheets.map((svg, i) => {
                const label = interpolate(S.pageLabel, {n: i + 1});
                // A single sheet is the whole chart, so it has no page caption. Several share the full-chart
                // blocks' palette, so each thumbnail matches its block's colour.
                return multi
                    ? thumb(label, svgToDataUrl(svg), label, `2px solid ${rgbCss(sheetColorRgb(i + 1, tiling.pageCount))}`)
                    : thumb(null, svgToDataUrl(svg), label);
            });
            if (guide) {
                // The assembly guide prints first and is unnumbered.
                thumbs.unshift(thumb(S.assemblyGuideLabel, svgToDataUrl(guide), S.assemblyGuideLabel));
            }
            const widthMm = chart.squaresX * chart.squareMm;
            const heightMm = chart.squaresY * chart.squareMm;
            return {
                thumbs,
                // A single sheet is shown as printed; several as the assembled chart with its sheet numbers.
                scene: multi
                    ? {svg: svgAssembledChartWithSheetNumbers(chart, scaleSceneMaxPxPerMm(heightMm)), widthMm, heightMm, isSheet: false}
                    : {svg: sheets[0]!, widthMm: tiling.paperWMm, heightMm: tiling.paperHMm, isSheet: true},
                // Counts printed sheets, like the sheets stepper: the guide thumbnail is one of them.
                truncated:
                    tiling.pageCount > MAX_PREVIEW_PAGES
                        ? interpolate(S.truncatedPreview, {shown: thumbs.length, total: printedSheetCount(tiling.pageCount)})
                        : undefined,
            };
        },
    };
}

/** The one board, exactly the SVG the PDF is made from (page, bleed, marks and slug). */
function shopPreview(): PreviewJob | null {
    const board = snapshotShopBoard();
    if (!board) {
        return null;
    }
    const alt = shopSummaryText(board.layout);
    return {
        multi: false,
        async render() {
            const {renderShopPrintSvg} = await import('../print/shopSheet.js');
            const {svg, mediaMm, trimBoxMm: t} = renderShopPrintSvg(board);
            const sheetImage = svgToDataUrl(svg);
            // The scale scene shows the board as trimmed: the page cropped to its trim box.
            const ppm = PIXELS_PER_MM;
            const trimmed =
                `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${t.x * ppm} ${t.y * ppm} ${t.w * ppm} ${t.h * ppm}">` +
                `<image href="${sheetImage}" width="${mediaMm.w * ppm}" height="${mediaMm.h * ppm}"/></svg>`;
            return {
                thumbs: [thumb(null, sheetImage, alt)],
                scene: {svg: trimmed, widthMm: t.w, heightMm: t.h, isSheet: true},
            };
        },
    };
}

async function runPreview(scheduleBaselineMs: number, scheduledDelayMs: number): Promise<void> {
    previewAbort?.abort();
    previewAbort = new AbortController();
    const signal = previewAbort.signal;

    const statusEl = byId('previewStatus');
    const panelPreview = byId('panelPreview');
    const thumbs = byId('thumbGrid');
    const trunc = byId('previewTruncated');

    statusEl.textContent = '';
    const job = state.mode === 'shop' ? shopPreview() : homePreview();
    if (!job) {
        panelPreview.setAttribute('aria-busy', 'false');
        clearPreview();
        return;
    }
    panelPreview.setAttribute('aria-busy', 'true');
    byId('fullChartHint').classList.toggle('hidden', !job.multi);
    setThumbGridPlaceholder(S.loadingPreviews);
    try {
        await yieldToMain();
        const content = await job.render(signal);
        if (signal.aborted) {
            return;
        }
        scaleScene?.update(content.scene);
        trunc.classList.toggle('hidden', content.truncated === undefined);
        trunc.textContent = content.truncated ?? '';
        thumbs.replaceChildren(...content.thumbs);
        await awaitPreviewImagesDecodedAndPaint(thumbs);
        if (IS_DEV) {
            perfLog(
                'wall: schedulePreview → paint proxy',
                performance.now() - scheduleBaselineMs,
                `debounce target ${scheduledDelayMs}ms`,
            );
        }
    } catch (e) {
        // A newer preview owns the panel once this one is aborted.
        if (!signal.aborted) {
            statusEl.textContent = e instanceof Error ? e.message : String(e);
            clearPreview();
        }
    } finally {
        if (!signal.aborted) {
            panelPreview.setAttribute('aria-busy', 'false');
        }
    }
}
