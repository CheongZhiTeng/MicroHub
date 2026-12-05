// Chromium desktop zoom and accessibility-tree smoke test for the local Pages export.
const assert = require('node:assert/strict');
const { mkdtemp, mkdir, writeFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { chromium } = require('playwright');
const { serve } = require('./performance-browser.cjs');

async function main() {
  const directory = process.argv[2];
  assert.ok(directory, 'Provide a Pages export directory.');
  const temporary = await mkdtemp(join(tmpdir(), 'microhub-zoom-'));
  const extension = join(temporary, 'extension');
  let browser, site;
  try {
    await mkdir(extension);
    await writeFile(
      join(extension, 'manifest.json'),
      JSON.stringify({
        manifest_version: 3,
        name: 'MicroHub local zoom check',
        version: '1.0',
        permissions: ['tabs'],
        background: { service_worker: 'zoom.js' },
      }),
    );
    await writeFile(
      join(extension, 'zoom.js'),
      'chrome.runtime.onInstalled.addListener(() => {});',
    );
    site = await serve(directory);
    browser = await chromium.launchPersistentContext(
      join(temporary, 'profile'),
      {
        executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(),
        ignoreDefaultArgs: ['--disable-extensions'],
        viewport: { width: 768, height: 900 },
        args: [
          '--no-sandbox',
          '--disable-extensions-except=' + extension,
          '--load-extension=' + extension,
        ],
      },
    );
    const worker =
      browser.serviceWorkers()[0] ??
      (await browser.waitForEvent('serviceworker'));
    const page = browser.pages()[0] ?? (await browser.newPage());
    const cdp = await browser.newCDPSession(page);
    const base = process.env.VISUAL_PAGES_BASE_PATH ?? '/MicroHub';
    const url = site.origin + base + '/sign-in/';
    await page.goto(url);
    await page.waitForFunction(
      () => performance.getEntriesByName('microhub:sign-in-ready').length > 0,
    );
    const baselineWidth = await page.evaluate(() => innerWidth);
    const zoom = await worker.evaluate(async (target) => {
      const [tab] = await globalThis.chrome.tabs.query({ url: target });
      await globalThis.chrome.tabs.setZoom(tab.id, 2);
      return globalThis.chrome.tabs.getZoom(tab.id);
    }, url);
    assert.equal(zoom, 2);
    await page.waitForFunction(
      (width) => innerWidth === width / 2,
      baselineWidth,
    );
    const results = [];
    for (const [language, emailLabel, passwordLabel, heading] of [
      ['en', 'School email', 'Password', 'Welcome back'],
      ['zh-Hans', '学校邮箱', '密码', '欢迎回来'],
    ]) {
      if (language !== 'en')
        await page
          .getByRole('button', { name: '切换至简体中文', exact: true })
          .click();
      const email = page.getByLabel(emailLabel, { exact: true });
      const password = page.getByLabel(passwordLabel, { exact: true });
      await email.waitFor();
      await email.focus();
      await page.keyboard.press('Enter');
      assert.ok(
        await password.evaluate((field) => document.activeElement === field),
      );
      const tree = (await cdp.send('Accessibility.getFullAXTree')).nodes;
      for (const [role, name] of [
        ['heading', heading],
        ['textbox', emailLabel],
        ['textbox', passwordLabel],
      ]) {
        assert.ok(
          tree.some(
            (node) =>
              !node.ignored &&
              node.role?.value === role &&
              node.name?.value === name,
          ),
          name + ' is exposed in Chromium accessibility tree',
        );
      }
      const bounds = await page.evaluate(() => ({
        width: innerWidth,
        language: document.documentElement.lang,
        fits:
          document.documentElement.scrollWidth <= innerWidth &&
          [...document.querySelectorAll('input')].every((input) => {
            const rect = input.getBoundingClientRect();
            return rect.left >= 0 && rect.right <= innerWidth;
          }),
      }));
      assert.equal(bounds.language, language);
      assert.equal(bounds.fits, true);
      results.push(bounds);
    }
    console.log(
      JSON.stringify(
        {
          zoom: zoom * 100,
          baselineWidth,
          results,
          chromium:
            browser.browser()?.version() ??
            (await page.evaluate(() => navigator.userAgent)),
        },
        null,
        2,
      ),
    );
  } finally {
    await browser?.close();
    site?.server.close();
    await rm(temporary, { recursive: true, force: true });
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
