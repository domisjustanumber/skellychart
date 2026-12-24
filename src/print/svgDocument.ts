import {resolveQrLinkSourceUrl} from './qrLinkTarget.js';
import {buildCharucoDocumentationUrl} from './charucoDocUrl.js';
import {generateQrSvgFragment} from './qrSvg.js';
import {perfAsync} from './perfDebug.js';
import {renderCharucoPrintSvgCore} from './svgAssemblyCore.js';
import type {PrintedChart, PrintSvgOptions, PrintSvgResult} from './svgAssemblyTypes.js';

export type {PrintedChart} from './svgAssemblyTypes.js';

export async function renderCharucoPrintSvg(chart: PrintedChart, options: PrintSvgOptions = {}): Promise<PrintSvgResult> {
    const docUrl = buildCharucoDocumentationUrl(
        resolveQrLinkSourceUrl(),
        chart.squaresX,
        chart.squaresY,
        chart.squareMm,
        {kind: 'home', paperId: chart.paperId, banner: chart.banner},
    );
    const qrSvgFragment = generateQrSvgFragment(docUrl);

    return perfAsync('renderCharucoPrintSvgCore (board + all sheets)', () =>
        renderCharucoPrintSvgCore({
            ...options,
            chart,
            qrSvgFragment,
            chartUrl: docUrl,
        }),
    );
}

/** Every page of a render in print order: the assembly guide (multi-sheet charts), then the chart sheets. */
export function printOrder(r: PrintSvgResult): string[] {
    return [...(r.guide ? [r.guide] : []), ...r.sheets];
}
