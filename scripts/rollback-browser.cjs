const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const {
  assignment,
  answer,
  resource,
  filename,
  file,
} = require('./ux-baseline-fixture.cjs');

// Swap static files at the same origin, leaving the test database open.
async function checkRollback({
  page,
  origin,
  basePath,
  fixture,
  controls,
  restore,
  email,
}) {
  const site = origin + basePath;
  const signIn = async (address) => {
    await page.getByLabel('School email', { exact: true }).fill(address);
    await page.getByLabel('Password', { exact: true }).fill('Example123');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  };
  const marker = async () => {
    const response = await page.request.get(site + '/microhub-release.txt');
    assert.equal(response.status(), 200);
    const sha = (await response.text()).trim();
    assert.match(sha, /^[a-f0-9]{40}$/);
    return sha;
  };
  const receiptPath = '/assignment/?id=' + assignment + '&mode=receipt';
  const resourcePath = '/resources/?id=' + resource;
  const getReceipt = async () => {
    const result = await fixture.homework('hw_detail', { p_id: assignment });
    assert.equal(result.versions.length, 1);
    assert.equal(result.versions[0].body, answer);
    return result.versions[0].id;
  };
  const candidate = await marker();
  const version = await getReceipt();
  restore();
  const stable = await marker();
  assert.notEqual(stable, candidate);
  try {
    await page.goto(site + '/');
    await signIn(email);
    await page.getByText('Welcome back, Alex Tan!', { exact: true }).waitFor();

    await page.goto(site + receiptPath);
    await page.waitForURL((url) => url.pathname === basePath + '/sign-in');
    assert.equal(await page.getByText(answer, { exact: true }).count(), 0);
    await signIn(email);
    await page
      .getByRole('heading', { name: 'Submission receipt', exact: true })
      .waitFor();
    await page.getByText(answer, { exact: true }).waitFor();

    await page.goto(site + resourcePath);
    await signIn(email);
    const downloaded = page.waitForEvent('download');
    await page
      .getByRole('button', { name: 'Download file', exact: true })
      .click();
    const receipt = await downloaded;
    assert.equal(receipt.suggestedFilename(), filename);
    assert.deepEqual(await readFile(await receipt.path()), file);

    controls.inside = false;
    await page.goto(site + resourcePath);
    await signIn('sa000003@foonyewsa.edu.my');
    await page.getByText('Resource unavailable.', { exact: true }).waitFor();
    assert.equal(
      await page
        .getByRole('button', { name: 'Download file', exact: true })
        .count(),
      0,
    );
    assert.equal(await getReceipt(), version);
    return {
      candidate,
      stable,
      homepage: true,
      loginContinuation: true,
      anonymousReceiptHidden: true,
      sameReceipt: true,
      downloadBytes: file.length,
      outsiderDenied: true,
    };
  } finally {
    controls.inside = true;
  }
}
module.exports = { checkRollback };
