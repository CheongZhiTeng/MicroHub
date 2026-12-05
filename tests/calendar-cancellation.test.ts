import { eventsInRange } from '../src/features/class-scope';
import { client } from '../src/lib/supabase';

jest.mock('../src/lib/supabase', () => ({ client: jest.fn() }));

test('a superseded calendar request stops before loading more pages', async () => {
  const transport = new AbortController();
  const abortSignal = jest.fn(async () => {
    transport.abort();
    return {
      data: Array.from({ length: 21 }, (_, id) => ({ id: String(id) })),
      error: null,
    };
  });
  const rpc = jest.fn(() => ({ abortSignal }));
  jest
    .mocked(client)
    .mockReturnValue({ rpc } as unknown as ReturnType<typeof client>);
  await expect(
    eventsInRange('all', '2030-01-01', '2030-02-01', transport.signal),
  ).rejects.toThrow('Calendar request was cancelled.');
  expect(abortSignal).toHaveBeenCalledWith(transport.signal);
  expect(rpc).toHaveBeenCalledTimes(1);
});
