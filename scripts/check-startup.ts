/**
 * Start-up check, in Chrome (or set PLAYWRIGHT_CHANNEL=msedge). Run with `npm run check:startup` (also part of
 * `npm run check:all`). It asserts that the app works when the browser blocks site storage, that only a chart
 * link brings up the scan card (a reload of the app's own address does not, and keeps the distance preset), and
 * that a chart has its logo when the logo file cannot be downloaded.
 */
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {type Browser, chromium, type Page} from 'playwright-core';
import {createServer} from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const failures: string[] = [];
const expect = (ok: boolean, message: string) => {
    if (!ok) {
        failures.push(message);
    }
};

const server = await createServer({root: ROOT, logLevel: 'error', server: {host: '127.0.0.1', port: 0}});
await server.listen();
const url = server.resolvedUrls!.local[0]!;

/** Runs `test` on a page of its own, with no stored settings. */
async function onPage(browser: Browser, name: string, test: (page: Page) => Promise<void>): Promise<void> {
    const context = await browser.newContext({colorScheme: 'dark'});
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    page.on('pageerror', (e) => failures.push(`${name}: page error: ${e.message}`));
    try {
        await test(page);
    } catch (e) {
        failures.push(`${name}: ${(e as Error).message.split('\n')[0]}`);
    }
    await context.close();
}

const preview = (page: Page) => page.locator('#thumbGrid img').first();
const board = async (page: Page) => [await page.inputValue('#sx'), await page.inputValue('#sy'), await page.inputValue('#distance')].join(' ');
const scanCardShown = (page: Page) => page.locator('#scanCard').isVisible();
/** Waits until the app has written the board, on A4 (link code 0), to the address bar, then reloads. */
async function reloadA4(page: Page): Promise<void> {
    const [x, y] = (await board(page)).split(' ');
    await page.waitForURL(new RegExp(`w${x}h${y}s\\d+p0$`));
    await page.reload();
    await preview(page).waitFor();
}

const browser = await chromium.launch({channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chrome'});
try {
    await onPage(browser, 'blocked storage', async (page) => {
        await page.addInitScript(() => {
            Object.defineProperty(window, 'localStorage', {
                get() {
                    throw new DOMException('Access is denied for this document.', 'SecurityError');
                },
            });
        });
        await page.goto(url);
        await preview(page).waitFor();
        await page.click('[data-theme-pick="light"]');
        const theme = await page.evaluate(() => document.documentElement.dataset.theme);
        const pressed = await page.getAttribute('[data-theme-pick="light"]', 'aria-pressed');
        expect(theme === 'light' && pressed === 'true', `blocked storage: picking the light theme gives ${theme}, pressed ${pressed}`);
    });

    await onPage(browser, 'reload', async (page) => {
        await page.goto(url);
        await page.selectOption('#paper', 'a4');
        // A close preset's square length also meets the next distance's minimum, so the address alone cannot tell.
        await page.selectOption('#distance', 'close');
        const preset = await board(page);
        await reloadA4(page);
        expect(!(await scanCardShown(page)), 'reload: the app takes its own address for a scanned chart');
        expect((await board(page)) === preset, `reload: ${preset} comes back as ${await board(page)}`);
        await page.selectOption('#distance', 'far');
        await page.selectOption('#paper', 'a3');
        const farA3 = await board(page);
        await page.selectOption('#paper', 'a4');
        await reloadA4(page);
        await page.selectOption('#paper', 'a3');
        expect((await board(page)) === farA3, `reload: the far preset on A3 is ${await board(page)}, not ${farA3}`);
    });

    await onPage(browser, 'chart link', async (page) => {
        await page.goto(`${url}?b=2.0.0w6h4s30p0`);
        await preview(page).waitFor();
        expect(await scanCardShown(page), 'chart link: no scan card');
        await reloadA4(page);
        expect(!(await scanCardShown(page)), 'chart link: the scan card comes back on reload');
        await page.selectOption('#paper', 'a3');
        expect((await board(page)).startsWith('6 4 '), `chart link: after a reload a new paper changes the board to ${await board(page)}`);
    });

    await onPage(browser, 'blocked logo', async (page) => {
        await page.route('**/freemocap-logo.svg', (route) => route.abort());
        await page.goto(url);
        await preview(page).waitFor();
        const svg = decodeURIComponent((await preview(page).getAttribute('src')) ?? '');
        expect(svg.includes('id="path968"'), 'blocked logo: the chart has no logo');
    });
} finally {
    await browser.close();
    await server.close();
}

if (failures.length > 0) {
    console.error(`\nStart-up check failed:\n  ${failures.join('\n  ')}`);
    process.exit(1);
}
console.log('check:startup: blocked storage, reload, chart link and blocked logo OK');
