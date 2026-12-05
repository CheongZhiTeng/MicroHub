// Usage: node scripts/compare-ux-evidence.cjs V2.json V3.json [PERFORMANCE.json]
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

function read(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

function summarize(report) {
  const resource = report.resourceDetails.find(
    ({ width, scheme }) => width === 390 && scheme === 'light',
  );
  assert.ok(resource, '390 px light resource flow is required');
  assert.equal(resource.downloadBytes, 23);
  for (const key of ['empty', 'retry', 'backRestoredSearch', 'outsiderDenied'])
    assert.equal(resource[key], true, key);
  assert.equal(resource.horizontalOverflow, false);
  assert.equal(resource.wrongSearch?.wrongSearches, 1);
  assert.equal(resource.wrongSearch?.recoveryActivations, 1);
  assert.equal(report.homework.submission.versionCount, 1);
  return {
    pages: report.screenChecks,
    assignment: report.homework.homeToAssignment,
    submission: report.homework.submission,
    searchRequests: report.homework.search.requests,
    wrongSearch: resource.wrongSearch,
    downloadBytes: resource.downloadBytes,
    extraIdentityReads: resource.extraIdentityReads,
    navigation: report.navigation,
  };
}

function p75(samples, phase, key) {
  const values = samples
    .map((sample) => sample[phase][key])
    .sort((a, b) => a - b);
  return values[Math.ceil(values.length * 0.75) - 1];
}

const [v2Path, v3Path, performancePath] = process.argv.slice(2);
assert.ok(v2Path && v3Path, 'Provide V2 and V3 browser evidence paths');
const v2 = read(v2Path);
const v3 = read(v3Path);
for (const key of [
  'baseline',
  'clock',
  'chromium',
  'playwright',
  'timezone',
  'basePath',
  'roles',
  'groupReach',
])
  assert.deepEqual(v2[key], v3[key], key);

const baseline = summarize(v2);
const candidate = summarize(v3);
assert.equal(candidate.assignment.activations, 1);
assert.equal(candidate.searchRequests, 1);
assert.equal(candidate.extraIdentityReads, 0);
for (const scenario of [
  'continuation',
  'editorResize',
  'authorAndGrader',
  'community',
  'administration',
  'accounts',
])
  assert.equal(candidate.navigation?.[scenario], true, scenario);

const output = { baseline, candidate };
if (performancePath) {
  const performance = read(performancePath);
  output.performance = Object.fromEntries(
    ['baseline', 'candidate'].map((version) => [
      version,
      Object.fromEntries(
        ['cold', 'warm'].map((phase) => [
          phase,
          Object.fromEntries(
            ['lcp', 'cls', 'usable', 'jsTransfer', 'requests'].map((key) => [
              key,
              p75(performance[version], phase, key),
            ]),
          ),
        ]),
      ),
    ]),
  );
}
console.log(JSON.stringify(output, null, 2));
