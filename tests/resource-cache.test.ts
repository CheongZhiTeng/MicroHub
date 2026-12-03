import {
  cachedResources,
  cacheResource,
  deleteCachedResource,
  evictionForRead,
  revalidateResources,
  resetResourceCache,
} from '../src/features/resource-cache';

afterEach(() => resetResourceCache(undefined));

test('offline copies stay with their signed-in account and release older files', async () => {
  resetResourceCache('alice');
  for (const id of ['1', '2', '3', '4']) {
    await cacheResource('alice', async () => ({
      id,
      title: id,
      description: '',
    }));
  }
  expect(cachedResources('alice').map(({ id }) => id)).toEqual(['4', '3', '2']);
  expect(cachedResources('bob')).toEqual([]);
  deleteCachedResource('bob', '4');
  expect(cachedResources('alice')).toHaveLength(3);
  deleteCachedResource('alice', '4');
  expect(cachedResources('alice')).toHaveLength(2);
  resetResourceCache(undefined);
  expect(cachedResources('alice')).toEqual([]);
});

test('a pending download cannot restore an offline copy after sign-out', async () => {
  resetResourceCache('alice');
  let finish!: () => void;
  const wait = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const download = cacheResource('alice', async () => {
    await wait;
    return { id: 'old', title: 'Old copy', description: '' };
  });
  resetResourceCache(undefined);
  resetResourceCache('alice');
  finish();
  await expect(download).resolves.toBe(false);
  expect(cachedResources('alice')).toEqual([]);
});

test('reconnection hides saved files until their revision and visibility are checked again', async () => {
  resetResourceCache('alice');
  await cacheResource('alice', async () => ({
    id: 'notes',
    revision: 1,
    title: 'Notes',
    description: '',
  }));
  let finish!: (allowed: boolean) => void;
  const check = revalidateResources(
    'alice',
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  expect(cachedResources('alice')).toEqual([]);
  finish(false);
  await check;
  expect(cachedResources('alice')).toEqual([]);
});

test('a denied read evicts only the saved copy from its own session', async () => {
  const save = (owner: string) =>
    cacheResource(owner, async () => ({
      id: 'notes',
      title: owner,
      description: '',
    }));
  resetResourceCache('alice');
  await save('alice');
  const deniedAlice = evictionForRead('notes');
  resetResourceCache('bob');
  await save('bob');
  deniedAlice();
  expect(cachedResources('bob')).toHaveLength(1);
  evictionForRead('notes')();
  expect(cachedResources('bob')).toEqual([]);
});
