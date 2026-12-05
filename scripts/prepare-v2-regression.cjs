// Instrument only the historical browser test in a disposable worktree.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { copyFileSync, writeFileSync } = require('node:fs');
const { join, resolve } = require('node:path');

assert.ok(process.argv[2], 'Provide the disposable phase-0 worktree path');
const worktree = resolve(process.argv[2]);
const git = (...args) =>
  execFileSync('git', ['-C', worktree, ...args], { encoding: 'utf8' }).trim();
assert.equal(git('rev-parse', '--short=7', 'HEAD'), '16d64a8');
const relative = 'scripts/ux-baseline-browser.cjs';
const original = execFileSync(
  'git',
  ['-C', worktree, 'show', 'HEAD:' + relative],
  { encoding: 'utf8' },
);
const start = original.indexOf("  await search.fill('no matching resource');");
const end = original.indexOf('  controls.failResource = true;', start);
assert.ok(start >= 0 && end > start);
const helper = 'resource-recovery-browser.cjs';
copyFileSync(require.resolve('./' + helper), join(worktree, 'scripts', helper));
const call = `  detail.wrongSearch = await recoverResourceSearch({
    search,
    submit: () => click('Search'),
    empty: text('No resources on this page.'),
    target: button(resourceTitle),
  });

`;
const rest = original
  .slice(end)
  .replace(
    "await search.fill('Falcons');",
    "await search.fill('Falcons practice');",
  )
  .replace(
    "search.inputValue(), 'Falcons'",
    "search.inputValue(), 'Falcons practice'",
  );
writeFileSync(
  join(worktree, relative),
  `const { recoverResourceSearch } = require('./${helper}');\n` +
    original.slice(0, start) +
    call +
    rest,
);
