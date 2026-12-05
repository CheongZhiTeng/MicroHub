/* Compare static exports in Chromium. Usage: node scripts/performance-browser.cjs BASELINE CANDIDATE */
const { chromium } = require('playwright');
const { createServer } = require('node:http');
const { readFile, readdir } = require('node:fs/promises');
const { join, resolve, extname } = require('node:path');
const { gzipSync } = require('node:zlib');

const base = process.env.VISUAL_PAGES_BASE_PATH ?? '/MicroHub';
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};
const widths = [320, 390, 430, 768, 820, 1024, 1280, 1440, 1920];

async function serve(directory) {
  const root = resolve(directory);
  const assets = new Map();
  async function index(folder, prefix = '') {
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      const file = join(folder, entry.name);
      const key = prefix + '/' + entry.name;
      if (entry.isDirectory()) await index(file, key);
      else if (types[extname(file)]) {
        const raw = await readFile(file);
        assets.set(key, {
          raw,
          gzip: gzipSync(raw),
          type: types[extname(file)],
        });
      }
    }
  }
  await index(root);
  const server = createServer((request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    const relative = pathname.slice(base.length);
    const asset =
      pathname.startsWith(base + '/') &&
      assets.get(relative.endsWith('/') ? relative + 'index.html' : relative);
    if (!asset) return response.writeHead(404).end();
    response.setHeader('Content-Type', asset.type);
    response.setHeader(
      'Cache-Control',
      relative.startsWith('/_expo/') ? 'public, max-age=3600' : 'no-store',
    );
    if (request.headers['accept-encoding']?.includes('gzip')) {
      response.setHeader('Content-Encoding', 'gzip');
      return response.end(asset.gzip);
    }
    response.end(asset.raw);
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return { server, origin: 'http://127.0.0.1:' + server.address().port };
}

async function measure(browser, site) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });
  try {
    await context.addInitScript(() => {
      window.lab = { lcp: 0, cls: 0, longTasks: 0 };
      for (const [type, observe] of [
        [
          'largest-contentful-paint',
          (event) => {
            window.lab.lcp = event.startTime;
          },
        ],
        [
          'layout-shift',
          (event) => {
            if (!event.hadRecentInput) window.lab.cls += event.value;
          },
        ],
        [
          'longtask',
          () => {
            window.lab.longTasks++;
          },
        ],
      ]) {
        new PerformanceObserver((list) =>
          list.getEntries().forEach(observe),
        ).observe({ type, buffered: true });
      }
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 150,
      downloadThroughput: 200000,
      uploadThroughput: 93750,
    });
    const run = async () => {
      const response = await page.goto(site.origin + base + '/sign-in/', {
        waitUntil: 'domcontentloaded',
      });
      await page.getByLabel('School email', { exact: true }).waitFor();
      const prerendered = (await response.text()).includes(
        'aria-label="School email"',
      );
      if (prerendered)
        await page.waitForFunction(
          () =>
            performance.getEntriesByName('microhub:sign-in-ready').length > 0,
        );
      const usable = await page.evaluate(
        () =>
          performance.getEntriesByName('microhub:sign-in-ready')[0]
            ?.startTime ?? performance.now(),
      );
      await page.waitForFunction(() => window.lab.lcp > 0);
      // Include the paint and layout work following hydration in the sample.
      await page.evaluate(
        () =>
          new Promise((resolve) => {
            requestAnimationFrame(() => requestAnimationFrame(resolve));
          }),
      );
      return page.evaluate((ready) => {
        const events = performance.getEntriesByType('resource');
        const js = events.filter((resource) =>
          new URL(resource.name).pathname.endsWith('.js'),
        );
        return {
          ...window.lab,
          usable: Math.round(ready),
          ttfb: Math.round(
            performance.getEntriesByType('navigation')[0].responseStart,
          ),
          requests: events.length,
          jsRaw: js.reduce((sum, entry) => sum + entry.decodedBodySize, 0),
          jsTransfer: js.reduce((sum, entry) => sum + entry.transferSize, 0),
          heap: performance.memory?.usedJSHeapSize,
        };
      }, usable);
    };
    return { cold: await run(), warm: await run() };
  } finally {
    await context.close();
  }
}

async function reflow(browser, site) {
  const page = await browser.newPage();
  const cases = [];
  try {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 844 });
      for (const colorScheme of ['light', 'dark']) {
        await page.emulateMedia({ colorScheme });
        await page.goto(site.origin + base + '/sign-in/');
        const email = page.getByLabel('School email', { exact: true });
        await email.waitFor();
        await email.focus();
        await page.keyboard.press('Enter');
        const keyboard = await page
          .getByLabel('Password', { exact: true })
          .evaluate((input) => document.activeElement === input);
        const english = await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        );
        await page
          .getByRole('button', { name: '切换至简体中文', exact: true })
          .click();
        await page.getByLabel('学校邮箱', { exact: true }).waitFor();
        const chinese = await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        );
        await page
          .getByRole('button', { name: 'Switch to English', exact: true })
          .click();
        cases.push({ width, colorScheme, english, chinese, keyboard });
      }
    }
    return cases;
  } finally {
    await page.close();
  }
}

async function main() {
  const [baseline, candidate] = process.argv.slice(2);
  if (!baseline || !candidate)
    throw new Error('Provide baseline and candidate export directories.');
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  const sites = [];
  try {
    sites.push(await serve(baseline), await serve(candidate));
    const samples = [[], []];
    for (let run = 0; run < 5; run++)
      for (const index of run % 2 ? [1, 0] : [0, 1])
        samples[index].push(await measure(browser, sites[index]));
    const layout = await reflow(browser, sites[1]);
    console.log(
      JSON.stringify(
        {
          chromium: browser.version(),
          baseline: samples[0],
          candidate: samples[1],
          layout,
        },
        null,
        2,
      ),
    );
    if (layout.some((test) => !test.english || !test.chinese || !test.keyboard))
      process.exitCode = 1;
  } finally {
    await browser.close();
    for (const site of sites) site.server.close();
  }
}
if (require.main === module)
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
module.exports = { serve };
