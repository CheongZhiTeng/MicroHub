// The parent runner restricts every endpoint to the loopback Supabase project.
const { createClient } = require('@supabase/supabase-js');
const { randomUUID } = require('node:crypto');
const assert = require('node:assert/strict');
module.exports = async function listReturn({
  teacher,
  alice,
  api,
  password,
  device,
  login,
  click,
  see,
}) {
  const db = createClient(api, process.env.PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  assert.ifError(
    (await db.auth.signInWithPassword({ email: teacher.email, password }))
      .error,
  );
  const prefix = 'Return ' + randomUUID().slice(0, 8);
  for (let i = 0; i < 21; i++) {
    const id = randomUUID();
    const draft = await db.rpc('hw_save_assignment', {
      p_id: id,
      p_revision: 0,
      p_title: prefix + ' ' + i,
      p_instructions: 'Explain your answer',
      p_due: new Date(Date.now() + (i + 1) * 86400000).toISOString(),
      p_points: null,
      p_text: true,
      p_link: false,
      p_late: true,
      p_audience: 'selected',
      p_targets: [alice.id],
    });
    assert.ifError(draft.error);
    assert.ifError(
      (
        await db.rpc('daily_publish', {
          p_id: id,
          p_revision: draft.data,
          p_expected: 1,
        })
      ).error,
    );
  }
  const phone = await device(390);
  await login(phone, alice);
  await phone.getByRole('tab', { name: /Homework|Assignments/ }).click();
  const search = phone.getByLabel('Search assignments');
  await search.fill(prefix);
  const filters = phone.getByTestId('motion-card').filter({ has: search });
  await filters.getByRole('radio', { name: 'Big class', exact: true }).click();
  await click(phone, 'Next');
  await see(phone, 'Page 2');
  const row = phone.getByRole('button', {
    name: new RegExp(prefix + ' .*Submit homework'),
  });
  await row.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await phone.waitForTimeout(80);
  const scrollTop = () =>
    row.evaluate((el) => {
      for (let node = el.parentElement; node; node = node.parentElement)
        if (node.scrollTop > 0) return Math.round(node.scrollTop);
      return 0;
    });
  const before = await scrollTop();
  assert(before > 50, 'second page must actually be scrolled');
  await row.click();
  await phone.getByLabel('Your response').waitFor();
  await click(phone, 'Back to assignments');
  await row.waitFor();
  await see(phone, 'Page 2');
  assert.equal(await search.inputValue(), prefix);
  await filters
    .getByRole('radio', { name: 'Big class', checked: true, exact: true })
    .waitFor();
  await phone.waitForFunction(
    (y) =>
      Array.from(document.querySelectorAll('div')).some(
        (node) => Math.abs(node.scrollTop - y) <= 8,
      ),
    before,
  );
  await row.click();
  await phone.getByLabel('Your response').fill('Completed');
  await phone.getByText(/Private draft saved ·/).waitFor();
  await click(phone, 'Review submission');
  await click(phone, 'Confirm submission');
  await see(phone, 'Submission received.');
  await click(phone, 'Back to assignments');
  await row.nth(19).waitFor();
  assert.equal(await phone.getByText('Page 2', { exact: true }).count(), 0);
  assert.equal(await search.inputValue(), prefix);
  assert.equal(await row.count(), 20);
  console.log(
    'List return passed: scoped search, page two, scroll offset and last to-do removed after submission.',
  );
};
