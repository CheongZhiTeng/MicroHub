const { recoverResourceSearch } = require('./resource-recovery-browser.cjs');
const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const {
  resource,
  resourceTitle,
  file,
  filename,
  assignment,
  assignmentTitle,
  committeeTask,
  committeeTitle,
  answer,
} = require('./ux-baseline-fixture.cjs');

async function checkResource({
  page,
  click,
  snapshot,
  controls,
  measureFailures,
  identityReads,
  goHome,
}) {
  const button = (name) => page.getByRole('button', { name, exact: true });
  const text = (value) => page.getByText(value, { exact: true });
  await button(resourceTitle).waitFor();
  assert.equal(await button('New resource').count(), 0);
  await snapshot('resources');

  const beforeDetail = identityReads();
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
  const extraIdentityReads = identityReads() - beforeDetail;
  assert.ok(
    extraIdentityReads <= 1,
    'opening a detail may revalidate identity once',
  );
  const detail = {
    extraIdentityReads,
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

  if (process.env.VISUAL_RESOURCE_STRESS === '1') {
    const cdp = await page.context().newCDPSession(page);
    const retained = async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      return (await cdp.send('Runtime.getHeapUsage')).usedSize;
    };
    const before = await retained();
    const warmMs = [];
    for (let cycle = 0; cycle < 30; cycle++) {
      await page.goBack();
      await button(resourceTitle).waitFor();
      const start = performance.now();
      await click(resourceTitle);
      await download.waitFor();
      warmMs.push(Math.round(performance.now() - start));
    }
    detail.stress = { before, after: await retained(), warmMs };
    await cdp.detach();
    await page.evaluate(() => {
      const create = URL.createObjectURL.bind(URL);
      const revoke = URL.revokeObjectURL.bind(URL);
      const live = new Set();
      window.visualBlobUrls = live;
      URL.createObjectURL = (blob) => {
        const url = create(blob);
        live.add(url);
        return url;
      };
      URL.revokeObjectURL = (url) => {
        live.delete(url);
        revoke(url);
      };
    });
  }

  const downloadEvent = page.waitForEvent('download');
  await click('Download file');
  const received = await downloadEvent;
  assert.equal(received.suggestedFilename(), filename);
  assert.deepEqual(await readFile(await received.path()), file);
  if (detail.stress) {
    assert.equal(await page.evaluate(() => window.visualBlobUrls.size), 1);
    await page.clock.fastForward(31000);
    assert.equal(await page.evaluate(() => window.visualBlobUrls.size), 0);
    detail.stress.blobReleased = true;
  }
  await page.goBack();
  const search = page.getByRole('textbox', {
    name: 'Search learning resources',
    exact: true,
  });
  detail.wrongSearch = await recoverResourceSearch({
    search,
    submit: () => click('Search'),
    empty: text('No resources on this page.'),
    target: button(resourceTitle),
  });

  controls.failResource = true;
  await search.fill('practice');
  await click('Search');
  await text('Baseline temporary resource failure').waitFor();
  assert.equal(
    await button(resourceTitle).count(),
    1,
    'authorized row remains readable during retry',
  );
  await click('Try again');
  await text('Baseline temporary resource failure').waitFor({
    state: 'hidden',
  });
  await button(resourceTitle).waitFor();
  await click(resourceTitle);
  await download.waitFor();
  const savedUrl = new URL(page.url());
  assert.equal(savedUrl.searchParams.get('id'), resource);
  await page.goBack();
  await button(resourceTitle).waitFor();
  assert.equal(await search.inputValue(), 'practice');

  // Same session, new server-side group placement. Previously successful pages
  // must not be resurrected by revisiting a cached search after refresh.
  controls.inside = false;
  await click('Refresh');
  await text('No resources on this page.').filter({ visible: true }).waitFor();
  const movedSearch = page.waitForResponse(
    (res) =>
      res.url().endsWith('/rpc/resource_library') &&
      res.request().postDataJSON()?.p_search === 'Falcons',
  );
  await search.fill('Falcons');
  await click('Search');
  const movedResponse = await movedSearch;
  assert.deepEqual((await movedResponse.json()).items, []);
  await text('No resources on this page.').filter({ visible: true }).waitFor();
  assert.equal(await button(resourceTitle).count(), 0);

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
    await outsider.waitForURL(
      (url) =>
        /\/resources\/?$/.test(url.pathname) && !url.searchParams.has('id'),
    );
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
    groupRemovalVerified: true,
  };
}

async function checkHomework({ page, click, snapshot, controls, fixture }) {
  const title = page.getByText(assignmentTitle, { exact: true });
  const row = page.getByRole('button', {
    name: assignmentTitle + ' · Submit homework',
    exact: true,
  });
  const leaveAssignments = () =>
    page
      .getByTestId('screen-content')
      .filter({
        has: page.getByRole('heading', { name: 'Assignments', exact: true }),
      })
      .getByRole('button', { name: 'Back to home', exact: true })
      .click();
  controls.homework = true;
  try {
    await page
      .getByRole('link', { name: 'Assignment workspace', exact: true })
      .click();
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
    assert.deepEqual(searchTerms, ['Vector']);

    await row.click();
    await page.waitForURL((url) => url.searchParams.get('id') === assignment);
    await click('Back to assignments');
    await row.waitFor();
    assert.equal(await search.inputValue(), 'Vector');
    await page.waitForFunction(() =>
      document.activeElement?.id.startsWith('assignment-'),
    );
    await leaveAssignments();
    await title.waitFor();
    const started = performance.now();
    const home = page.url();
    await page
      .getByRole('link', {
        name: assignmentTitle + ' · Submit homework',
        exact: true,
      })
      .click();
    await page.waitForURL((url) => url.searchParams.get('id') === assignment);
    const detailUrl = page.url();
    const activationRoutes = Number(detailUrl !== home);
    assert.equal(activationRoutes, 1);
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
    await page.getByRole('heading', { name: 'My actions' }).waitFor();
    await page
      .getByRole('link', {
        name: committeeTitle + ' · Open committee task',
        exact: true,
      })
      .click();
    await page.waitForURL(
      (url) => url.searchParams.get('id') === committeeTask,
    );
    await page
      .getByText('Prepare the agenda for the next meeting.', { exact: true })
      .waitFor();
    await click('Back');
    await page.getByRole('heading', { name: 'My actions' }).waitFor();
    return {
      homeToAssignment: { activations: 1, routeChanges: activationRoutes },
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
