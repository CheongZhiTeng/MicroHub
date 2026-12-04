const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function main() {
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROMIUM_PATH === 'playwright'
        ? undefined
        : process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  try {
    for (const colorScheme of ['light', 'dark']) {
      const page = await browser.newPage({
        viewport: { width: 640, height: 900 },
        colorScheme,
        reducedMotion: 'reduce',
      });
      await page.goto(
        process.env.COMPONENT_STUDIO_URL ||
          'http://localhost:8094/design-system',
      );
      const trigger = page.getByRole('button', {
        name: 'Primary action',
        exact: true,
      });
      const dialog = page.getByRole('alertdialog', {
        name: 'Example confirmation',
      });
      await trigger.click();
      await dialog.waitFor();
      await page.waitForFunction(
        () => document.activeElement?.getAttribute('aria-label') === 'Cancel',
      );
      await page.keyboard.press('Shift+Tab');
      await page.waitForFunction(
        () => document.activeElement?.getAttribute('aria-label') === 'Confirm',
      );
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      await page.waitForFunction(
        () =>
          document.activeElement?.getAttribute('aria-label') ===
          'Primary action',
      );

      const name = page.getByRole('textbox', { name: 'Name', exact: true });
      assert.equal(await name.getAttribute('aria-invalid'), 'true');
      assert.ok(
        await name.evaluate((el) =>
          el
            .getAttribute('aria-describedby')
            .split(' ')
            .every((id) => document.getElementById(id)),
        ),
      );
      await name.fill('Long example name');
      assert.equal(await name.getAttribute('aria-invalid'), null);

      // At 200% zoom, a 640 CSS-pixel window has 320 CSS pixels of layout width.
      await page.setViewportSize({ width: 320, height: 450 });
      const row = page.getByRole('button', {
        name: 'Learning resources',
        exact: true,
      });
      await row.click();
      assert.equal(await row.getAttribute('aria-pressed'), 'true');
      for (const label of ['切换至简体中文', 'Switch to English']) {
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
          true,
        );
        await page.getByRole('button', { name: label, exact: true }).click();
      }
      console.log(
        colorScheme +
          ': controls, dialog focus, long bilingual content and 320 CSS px reflow passed',
      );
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
