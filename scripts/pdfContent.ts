/** Reads back the PDFs the checks build: streams, pages and drawn paths. */
import {inflateSync} from 'node:zlib';

/** Points per mm. */
export const PT = 72 / 25.4;

/** Every stream's object number, dictionary and (inflated) bytes, as latin1 text. */
export function pdfStreams(pdf: Buffer): {obj: number; dict: string; data: string}[] {
    const text = pdf.toString('latin1');
    const out: {obj: number; dict: string; data: string}[] = [];
    const re = /(\d+) 0 obj\s*<<((?:[^<>]|<<[^<>]*>>)*)>>\s*stream\r?\n/g;
    for (let m = re.exec(text); m; m = re.exec(text)) {
        const length = Number(/\/Length (\d+)/.exec(m[2]!)?.[1]);
        const start = m.index + m[0].length;
        const raw = pdf.subarray(start, start + length);
        const data = /\/FlateDecode/.test(m[2]!) ? inflateSync(raw).toString('latin1') : raw.toString('latin1');
        out.push({obj: Number(m[1]), dict: m[2]!, data});
    }
    return out;
}

/** The page box `name` in the first dictionary of `text` that has one. */
export function pdfBox(text: string, name: string): number[] | null {
    const m = new RegExp(`/${name} \\[([-\\d.\\s]+)\\]`).exec(text);
    return m ? m[1]!.trim().split(/\s+/).map(Number) : null;
}

/** Each page's MediaBox (pt) and drawing commands, in the order the pages show and print. */
export function pdfPages(pdf: Buffer): {media: number[] | null; content: string}[] {
    const text = pdf.toString('latin1');
    const streams = pdfStreams(pdf);
    const kids = /\/Kids \[([^\]]*)\]/.exec(text)?.[1] ?? '';
    return [...kids.matchAll(/(\d+) 0 R/g)].map(([, page]) => {
        const dict = new RegExp(`(?:^|\\n)${page} 0 obj\\s*<<([\\s\\S]*?)endobj`).exec(text)?.[1] ?? '';
        const contents = Number(/\/Contents (\d+) 0 R/.exec(dict)?.[1]);
        return {media: pdfBox(dict, 'MediaBox'), content: streams.find((s) => s.obj === contents)?.data ?? ''};
    });
}

type Matrix = [number, number, number, number, number, number];
const multiply = (m: Matrix, n: Matrix): Matrix => [
    m[0] * n[0] + m[1] * n[2],
    m[0] * n[1] + m[1] * n[3],
    m[2] * n[0] + m[3] * n[2],
    m[2] * n[1] + m[3] * n[3],
    m[4] * n[0] + m[5] * n[2] + n[4],
    m[4] * n[1] + m[5] * n[3] + n[5],
];

export type Segment = [x0: number, y0: number, x1: number, y1: number];

/** The straight segments of every painted path, in page space (pt), with the operator that paints it. */
export function paintedPaths(content: string): {op: string; segments: Segment[]}[] {
    const tokens = content.match(/\/[^\s/[\]()<>]+|-?\d*\.?\d+(?:e-?\d+)?|[A-Za-z*'"]+|\[|\]/g) ?? [];
    let ctm: Matrix = [1, 0, 0, 1, 0, 0];
    const stack: Matrix[] = [];
    const nums: number[] = [];
    let path: Segment[] = [];
    let current: [number, number] | null = null;
    const toPage = (x: number, y: number): [number, number] => [ctm[0] * x + ctm[2] * y + ctm[4], ctm[1] * x + ctm[3] * y + ctm[5]];
    const painted: {op: string; segments: Segment[]}[] = [];
    for (const t of tokens) {
        if (/^-?\d*\.?\d+(?:e-?\d+)?$/.test(t)) {
            nums.push(Number(t));
            continue;
        }
        const args = nums.splice(0);
        switch (t) {
            case 'q':
                stack.push(ctm);
                break;
            case 'Q':
                ctm = stack.pop() ?? [1, 0, 0, 1, 0, 0];
                break;
            case 'cm':
                ctm = multiply(args as Matrix, ctm);
                break;
            case 'm':
                current = toPage(args[0]!, args[1]!);
                break;
            case 'l': {
                const next = toPage(args[0]!, args[1]!);
                if (current) {
                    path.push([current[0], current[1], next[0], next[1]]);
                }
                current = next;
                break;
            }
            case 'S':
            case 's':
            case 'f':
            case 'F':
            case 'f*':
            case 'B':
            case 'B*':
            case 'b':
            case 'b*':
                painted.push({op: t, segments: path});
                path = [];
                break;
            case 'n':
                path = [];
                break;
        }
    }
    return painted;
}
