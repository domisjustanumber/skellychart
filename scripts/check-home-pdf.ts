/**
 * Home PDF check: opens chart links in the app itself, clicks Save as PDF, and checks the downloaded file in
 * Node. Run with `npm run check:home-pdf` (also part of `npm run check:all`); it is not in `build`, since it
 * needs Chrome (or set PLAYWRIGHT_CHANNEL=msedge).
 *
 * It asserts: the assembly guide first, then every chart sheet in order; each page the size of its paper;
 * PrintScaling None; and every black square drawn at its exact size, where the sheet's SVG has it. The SVGs
 * themselves are guarded by `check:golden`.
 */
import './useLogo.js';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
import {packedChartQueryValue} from '../src/print/charucoDocUrl.js';
import {printedLayout} from '../src/print/charucoLayout.js';
import {PIXELS_PER_MM} from '../src/print/constants.js';
import {pdfLabels} from '../src/print/labels.js';
import {paperById} from '../src/print/papers.js';
import {renderCharucoPrintSvg} from '../src/print/svgDocument.js';
import {paintedPaths, pdfPages, PT} from './pdfContent.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TOL_MM = 0.01;
const near = (a: number, b: number) => Math.abs(a - b) <= TOL_MM;
const failures: string[] = [];

/** One sheet with the banner and one without, then several sheets with a guide, on mm and inch papers. */
const CASES = [
    {paperId: 'a4', squaresX: 5, squaresY: 3, squareMm: 49, banner: true},
    {paperId: 'tabloid', squaresX: 7, squaresY: 5, squareMm: 40, banner: false},
    {paperId: 'letter', squaresX: 12, squaresY: 9, squareMm: 50, banner: true},
    {paperId: 'a3', squaresX: 7, squaresY: 5, squareMm: 120, banner: true},
] as const;

interface Square {
    x: number;
    y: number;
}

/** Top-left corners (mm from the sheet's) of the board's black squares in a chart sheet's SVG. */
function svgSquares(svg: string): Square[] {
    const board = /<svg x="(\d+)" y="(\d+)" width="\d+" height="\d+" viewBox="(\d+) (\d+) \d+ \d+" overflow="hidden"><rect [^>]*\/><g fill="#000">(.*?)<g /.exec(svg);
    if (!board) {
        return [];
    }
    const [x0, y0, left, top] = board.slice(1, 5).map(Number) as [number, number, number, number];
    return [...board[5]!.matchAll(/<rect x="(\d+)" y="(\d+)"/g)].map(([, x, y]) => ({
        x: (x0 + Number(x) - left) / PIXELS_PER_MM,
        y: (y0 + Number(y) - top) / PIXELS_PER_MM,
    }));
}

/** Top-left corners (mm from the page's) of the filled `squareMm` squares on a PDF page `pageHPt` tall. */
function pdfSquares(content: string, squareMm: number, pageHPt: number): Square[] {
    return paintedPaths(content).flatMap(({op, segments}) => {
        if (!op.startsWith('f') || segments.length < 3) {
            return [];
        }
        const xs = segments.flatMap(([x0, , x1]) => [x0, x1]);
        const ys = segments.flatMap(([, y0, , y1]) => [y0, y1]);
        const [x, y] = [Math.min(...xs), Math.max(...ys)];
        const square = near((Math.max(...xs) - x) / PT, squareMm) && near((y - Math.min(...ys)) / PT, squareMm);
        return square ? [{x: x / PT, y: (pageHPt - y) / PT}] : [];
    });
}

const server = await createServer({root: ROOT, logLevel: 'error', server: {host: '127.0.0.1', port: 0}});
await server.listen();
const browser = await chromium.launch({channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chrome'});
try {
    for (const c of CASES) {
        const {paperId, squaresX, squaresY, squareMm, banner} = c;
        const label = `${paperId} ${squaresX}×${squaresY} at ${squareMm} mm${banner ? '' : ', no banner'}`;
        const paper = paperById(paperId);
        const tiling = printedLayout(squaresX, squaresY, squareMm, paper.wMm, paper.hMm, banner);
        if (!tiling) {
            throw new Error(`${label}: does not print`);
        }
        const {sheets, guide} = await renderCharucoPrintSvg({...c, tiling});

        const page = await browser.newPage();
        page.on('pageerror', (e) => failures.push(`${label}: page error: ${e.message}`));
        const link = packedChartQueryValue('2.0.0', squaresX, squaresY, squareMm, {kind: 'home', paperId, banner});
        await page.goto(`${server.resolvedUrls!.local[0]}?b=${link}`);
        const [download] = await Promise.all([page.waitForEvent('download'), page.click('#btnSavePdf')]);
        const pdf = fs.readFileSync(await download.path());
        await page.close();

        if (!/\/PrintScaling \/None/.test(pdf.toString('latin1'))) {
            failures.push(`${label}: no /PrintScaling /None`);
        }
        const pages = pdfPages(pdf);
        const guidePages = guide ? 1 : 0;
        if (pages.length !== guidePages + sheets.length) {
            failures.push(`${label}: ${pages.length} pages, expected ${guidePages + sheets.length}`);
            continue;
        }
        pages.forEach(({media, content}, i) => {
            const at = `${label}, page ${i + 1}`;
            if (!media || media[0] !== 0 || media[1] !== 0 || !near(media[2]! / PT, tiling.paperWMm) || !near(media[3]! / PT, tiling.paperHMm)) {
                failures.push(`${at}: MediaBox ${media} is not the ${tiling.paperWMm} × ${tiling.paperHMm} mm sheet`);
                return;
            }
            const isGuide = content.includes(`(${pdfLabels.assemblyGuideTitle}) Tj`);
            if (isGuide !== i < guidePages) {
                failures.push(`${at}: ${isGuide ? 'the assembly guide is not first' : 'expected the assembly guide'}`);
            }
            if (i < guidePages) {
                return;
            }
            const want = svgSquares(sheets[i - guidePages]!);
            const got = pdfSquares(content, squareMm, media[3]!);
            if (want.length === 0 || got.length !== want.length || !want.every((w) => got.some((g) => near(g.x, w.x) && near(g.y, w.y)))) {
                failures.push(`${at}: ${got.length} black squares of exactly ${squareMm} mm, expected ${want.length} where the sheet's SVG draws them`);
            }
        });
    }
} finally {
    await browser.close();
    await server.close();
}

if (failures.length > 0) {
    console.error(`\nHome PDF check failed:\n  ${failures.join('\n  ')}`);
    process.exit(1);
}
console.log(`check:home-pdf: ${CASES.length} PDFs OK (guide first, paper size, no print scaling, every square 1:1 and in place)`);
