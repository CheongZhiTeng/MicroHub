const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const {
  resource,
  resourceTitle,
  file,
  filename,
  assignment,
  assignmentTitle,
  answer,
} = require('./ux-baseline-fixture.cjs');

async function checkResource({
  page,
  click,
  snapshot,
  controls,
  measureFailures,
  goHome,
}) {
  const button = (name) => page.getByRole('button', { name, exact: true });
  const text = (value) => page.getByText(value, { exact: true });
  await button(resourceTitle).waitFor();
  assert.equal(await button('New resource').count(), 0);
  await snapshot('resources');

  const openedAt = performance.now();
  await click(resourceTitle);
  const download = button('Download file');
  await download.waitFor();
  const layout = await download.evaluate((element) => ({
    downloadTop: Math.round(element.getBoundingClientRect().top),
    downloadBottom: Math.round(element.getBoundingClientRect().bottom),
    viewportHeight: innerHeight,
    horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
  }));
  assert.equal(layout.horizontalOverflow, false);
  assert.ok(
    layout.downloadTop >= 0 && layout.downloadBottom <= layout.viewportHeight,
  );
  assert.equal(await button('Edit resource').count(), 0);
  const detail = {
    ...layout,
    activationToDownloadMs: Math.round(performance.now() - openedAt),
  };
  await snapshot('resource-detail');

  if (!measureFailures) {
    await page.goBack();
    await page.goBack();
    await goHome();
    return detail;
  }

  const downloadEvent = page.waitForEvent('download');
  await click('Download file');
  const received = await downloadEvent;
  assert.equal(received.suggestedFilename(), filename);
  assert.deepEqual(await readFile(await received.path()), file);
  await page.goBack();
  const search = page.getByRole('textbox', {
    name: 'Search learning resources',
    exact: true,
  });
  await search.fill('no matching resource');
  await click('Search');
  await text('No resources on this page.').waitFor();

  controls.failResource = true;
  await search.fill('Falcons');
  await click('Search');
  await text('Baseline temporary resource failure').waitFor();
  assert.equal(await button(resourceTitle).count(), 0);
  await click('Try again');
  await button(resourceTitle).waitFor();
  await click(resourceTitle);
  await download.waitFor();
  const savedUrl = new URL(page.url());
  assert.equal(savedUrl.searchParams.get('id'), resource);
  await page.goBack();
  await button(resourceTitle).waitFor();
  assert.equal(await search.inputValue(), 'Falcons');

  const outsider = await page.context().newPage();
  controls.inside = false;
  try {
    const outsidersErrors = [];
    outsider.on('pageerror', (error) => outsidersErrors.push(error.message));
    assert.equal((await outsider.goto(savedUrl.href)).status(), 200);
    await outsider
      .getByRole('textbox', { name: 'School email', exact: true })
      .fill('sa000003@foonyewsa.edu.my');
    await outsider
      .getByLabel('Password', { exact: true })
      .filter({ visible: true })
      .fill('Example123');
    await outsider
      .getByRole('button', { name: 'Sign in', exact: true })
      .click();
    await outsider.waitForURL(
      (url) =>
        url.searchParams.get('id') === resource &&
        /\/resources\/?$/.test(url.pathname),
    );
    await outsider
      .getByText('Resource unavailable.', { exact: true })
      .waitFor();
    assert.equal(
      await outsider
        .getByRole('button', { name: 'Download file', exact: true })
        .count(),
      0,
    );
    assert.equal(
      await outsider
        .getByText(resourceTitle, { exact: true })
        .filter({ visible: true })
        .count(),
      0,
    );
    await outsider
      .getByRole('button', { name: 'Back to resources', exact: true })
      .click();
    await outsider
      .getByText('No resources on this page.', { exact: true })
      .waitFor();
    assert.equal(
      await outsider
        .getByRole('button', { name: resourceTitle, exact: true })
        .count(),
      0,
    );
    assert.deepEqual(outsidersErrors, []);
  } finally {
    await outsider.close();
    controls.inside = true;
  }
  await page.goBack();
  await goHome();
  return {
    ...detail,
    downloadBytes: file.length,
    empty: true,
    retry: true,
    backRestoredSearch: true,
    outsiderDenied: true,
  };
}

async function checkHomework({ page, click, snapshot, controls, fixture }) {
  const title = page.getByText(assignmentTitle, { exact: true });
  const row = page.getByRole('button', {
    name: assignmentTitle + ' · Submit homework',
    exact: true,
  });
  controls.homework = true;
  try {
    await click('Assignment workspace');
    await row.waitFor();
    const search = page.getByRole('textbox', {
      name: 'Search assignments',
      exact: true,
    });
    controls.search = [];
    const searched = page.waitForResponse(
      (res) =>
        res.url().endsWith('/rpc/daily_list') &&
        res.request().postDataJSON()?.p_search === 'Vector',
    );
    await search.pressSequentially('Vector', { delay: 100 });
    await searched;
    await row.waitFor();
    const searchTerms = controls.search;
    controls.search = null;
    assert.deepEqual(searchTerms, [
      'V',
      'Ve',
      'Vec',
      'Vect',
      'Vecto',
      'Vector',
    ]);

    await click('Back to home');
    await title.waitFor();
    const started = performance.now();
    const home = page.url();
    await click('Assignment workspace');
    await page.waitForURL((url) => /\/homework\/?$/.test(url.pathname));
    const list = page.url();
    await row.click();
    await page.waitForURL((url) => url.searchParams.get('id') === assignment);
    const detailUrl = page.url();
    const activationRoutes = Number(list !== home) + Number(detailUrl !== list);
    assert.equal(activationRoutes, 2);
    const response = page.getByRole('textbox', {
      name: 'Your response',
      exact: true,
    });
    await response.fill(answer);
    await page.getByText(/Private draft saved ·/).waitFor();
    await click('Review submission');
    assert.equal(page.url(), detailUrl, 'review opens within the assignment');
    await click('Confirm submission');
    await page.waitForURL((url) => url.searchParams.get('mode') === 'receipt');
    const receipt = page.getByRole('heading', {
      name: 'Submission receipt',
      exact: true,
    });
    await receipt.waitFor();
    const box = await receipt.boundingBox();
    assert.ok(
      box && box.y >= 0 && box.y + box.height <= page.viewportSize().height,
    );
    await page.getByText(answer, { exact: true }).waitFor();
    const detail = await fixture.homework('hw_detail', { p_id: assignment });
    assert.equal(detail.versions.length, 1);
    assert.equal(detail.versions[0].version, 1);
    assert.equal(detail.versions[0].body, answer);
    const scriptedElapsedMs = Math.round(performance.now() - started);
    await snapshot('homework-receipt');
    await click('Back to assignments');
    await click('Back to home');
    return {
      homeToAssignment: { activations: 2, routeChanges: activationRoutes },
      submission: {
        activations: 2,
        routeChangesBeforeReceipt: 0,
        receiptRouteChanges: 1,
        versionCount: detail.versions.length,
      },
      search: { terms: searchTerms, requests: searchTerms.length },
      scriptedElapsedMs,
    };
  } finally {
    controls.homework = false;
    controls.search = null;
  }
}

module.exports = { checkResource, checkHomework };
