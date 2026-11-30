import { DraftWrite } from '../src/features/homework/draft-write';
import { homework, type Detail } from '../src/features/homework/api';
jest.mock('../src/features/homework/api', () => ({ homework: jest.fn() }));
const read = jest.mocked(homework);
function server(revision: number, title = 'Intended', canManage = true) {
  return {
    assignment: { id: 'draft', revision, title, lifecycle: 'draft' },
    can_manage: canManage,
  } as Detail;
}
async function interrupted() {
  const writes = new DraftWrite();
  const commit = jest.fn();
  await expect(
    writes.write(
      {
        revision: 3,
        matches: ({ assignment }) => assignment.title === 'Intended',
        commit,
      },
      async () => {
        throw new Error('Lost response');
      },
    ),
  ).rejects.toThrow();
  return { writes, commit };
}
test('recover an acknowledged version once, even after a failed recovery read', async () => {
  const { writes, commit } = await interrupted();
  read
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(server(4));
  await expect(writes.reconcile('draft')).rejects.toThrow('offline');
  await writes.reconcile('draft');
  await writes.reconcile('draft');
  expect(commit).toHaveBeenCalledTimes(1);
  expect(commit).toHaveBeenCalledWith(4);
});
test('leave the write eligible for retry when the original revision is still current', async () => {
  const { writes, commit } = await interrupted();
  read.mockResolvedValueOnce(server(3));
  await writes.reconcile('draft');
  expect(commit).not.toHaveBeenCalled();
});
test.each([
  server(4, 'Different'),
  server(5),
  server(4, 'Intended', false),
  null,
])('reject conflicting or inaccessible saves', async (detail) => {
  const { writes, commit } = await interrupted();
  read.mockResolvedValueOnce(detail);
  await expect(writes.reconcile('draft')).rejects.toThrow();
  expect(commit).not.toHaveBeenCalled();
});
