import { QueryCoordinator } from '../src/features/query/coordinator';

test('overlapping readers share transport and cancelling one preserves the other', async () => {
  const pool = new QueryCoordinator();
  let finish!: (value: string) => void;
  const load = jest.fn(
    (_signal: AbortSignal) =>
      new Promise<string>((resolve) => {
        finish = resolve;
      }),
  );
  const first = pool.acquire('resources:list:one', load, true);
  const second = pool.acquire('resources:list:one', load, true);
  await Promise.resolve();
  first.release();
  expect(load).toHaveBeenCalledTimes(1);
  expect(load.mock.calls[0]![0].aborted).toBe(false);
  finish('visible');
  await expect(second.promise).resolves.toBe('visible');
  expect(await pool.acquire('resources:list:one', load, true).promise).toBe(
    'visible',
  );
  pool.clear();
});

test('superseded responses cannot refill the cache after a scope change, even if transport ignores abort', async () => {
  const pool = new QueryCoordinator();
  let finish!: (value: string) => void;
  const first = pool.acquire(
    'resources:file',
    () =>
      new Promise<string>((resolve) => {
        finish = resolve;
      }),
    true,
  );
  await Promise.resolve();
  pool.clear();
  const current = pool.acquire('resources:file', async () => 'new scope', true);
  finish('private previous scope');
  await expect(first.promise).rejects.toThrow('cancelled');
  await expect(current.promise).resolves.toBe('new scope');
  expect(
    await pool.acquire('resources:file', async () => 'wrong', true).promise,
  ).toBe('new scope');
  pool.clear();
});

test('pagination, invalidation and private detail reads remain independent', async () => {
  const pool = new QueryCoordinator();
  const load = jest.fn(async () => 1);
  for (const key of ['list:0', 'list:1', 'private:1', 'private:1'])
    await pool.acquire(key, load, key.startsWith('list')).promise;
  expect(load).toHaveBeenCalledTimes(4);
  pool.clear('list:1');
  await pool.acquire('list:0', load, true).promise;
  await pool.acquire('list:1', load, true).promise;
  expect(load).toHaveBeenCalledTimes(5);
  pool.clear();
});
