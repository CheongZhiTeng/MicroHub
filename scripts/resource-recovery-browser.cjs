// Use the same wrong-search detour on both versions before checking RPC errors.
async function recoverResourceSearch({ search, submit, empty, target }) {
  await search.fill('no matching resource');
  await submit();
  await empty.waitFor();
  const start = performance.now();
  await search.fill('Falcons');
  await submit();
  await target.waitFor();
  return {
    wrongSearches: 1,
    recoveryActivations: 1,
    recoveryMs: Math.round(performance.now() - start),
  };
}
module.exports = { recoverResourceSearch };
