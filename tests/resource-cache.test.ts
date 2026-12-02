import {
  cachedResources,
  cacheResource,
  deleteCachedResource,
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
