import {
  findFeedItem,
  matchingFeedPage,
} from '../src/features/community-pages';

test('direct object lookup reads only the authorized pages until an exact match', async () => {
  const rows = Array.from({ length: 45 }, (_, i) => ({ id: String(i) }));
  const load = jest.fn(async (page: number) =>
    rows.slice(page * 20, page * 20 + 21),
  );
  const signal = new AbortController().signal;
  await expect(findFeedItem('33', load, signal)).resolves.toEqual({ id: '33' });
  expect(load.mock.calls).toEqual([[0], [1]]);
  await expect(findFeedItem('other-group', load, signal)).resolves.toBeNull();
});

test('filtered pages cross raw page boundaries without duplicating their lookahead', async () => {
  const rows = Array.from({ length: 96 }, (_, i) => i);
  const load = async (page: number) => rows.slice(page * 20, page * 20 + 21);
  const signal = new AbortController().signal;
  const matches = (item: number) => item % 2 === 0;
  expect(await matchingFeedPage(0, load, matches, signal)).toEqual(
    rows.filter(matches).slice(0, 21),
  );
  expect(await matchingFeedPage(1, load, matches, signal)).toEqual(
    rows.filter(matches).slice(20, 41),
  );
});
