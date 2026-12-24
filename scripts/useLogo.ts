/** Import before any `src/` module that draws a banner: sets `__FREEMOCAP_LOGO_SVG__` the way Vite's `define` does. */
import fs from 'node:fs';

export const LOGO_SVG: string = fs.readFileSync(new URL('../public/freemocap-logo.svg', import.meta.url), 'utf8');

(globalThis as {__FREEMOCAP_LOGO_SVG__?: string}).__FREEMOCAP_LOGO_SVG__ = LOGO_SVG;
