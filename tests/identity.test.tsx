import { act, renderHook, waitFor } from '@testing-library/react-native';
import { IdentityProvider, useIdentity } from '../src/features/identity';
import { useSession } from '../src/features/session';
import { client } from '../src/lib/supabase';
jest.mock('expo-router', () => ({
  usePathname: () => '/',
  useFocusEffect: (callback: () => void) => {
    const React = jest.requireActual<typeof import('react')>('react');
    React.useEffect(callback, [callback]);
  },
}));
jest.mock('../src/features/session', () => ({ useSession: jest.fn() }));
jest.mock('../src/lib/supabase', () => ({ client: jest.fn() }));
test('account switch hides previous identity while the new profile loads', async () => {
  let account = 'first';
  let release: (value: unknown) => void = () => {};
  const pending = new Promise((resolve) => {
    release = resolve;
  });
  jest
    .mocked(useSession)
    .mockImplementation(
      () =>
        ({ session: { user: { id: account } } }) as ReturnType<
          typeof useSession
        >,
    );
  jest.mocked(client).mockReturnValue({
    from: (table: string) => {
      const data =
        table === 'profiles'
          ? { id: account, status: 'active', student_id: '000001' }
          : table === 'platform_roles'
            ? { role: 'member' }
            : table === 'memberships'
              ? { status: 'active' }
              : null;
      const result =
        table === 'profiles' && account === 'second'
          ? pending
          : Promise.resolve({ data, error: null });
      const query = {
        abortSignal: () => query,
        select: () => query,
        eq: () => query,
        order: () => query,
        limit: () => query,
        single: () => result,
        maybeSingle: () => result,
      };
      return query;
    },
  } as unknown as ReturnType<typeof client>);
  const { result, rerender } = await renderHook(useIdentity, {
    wrapper: IdentityProvider,
  });
  await waitFor(() =>
    expect(result.current.identity?.profile.id).toBe('first'),
  );
  account = 'second';
  await rerender({});
  expect(result.current.identity).toBeNull();
  await act(() =>
    release({
      data: { id: 'second', status: 'active', student_id: '000002' },
      error: null,
    }),
  );
  await waitFor(() =>
    expect(result.current.identity?.profile.id).toBe('second'),
  );
});

test('consumers share a foreground read and a revoked admin cannot be restored by a late response', async () => {
  const { AppState } =
    jest.requireActual<typeof import('react-native')>('react-native');
  const changes: ((s: 'active' | 'background') => void)[] = [];
  const listener = jest
    .spyOn(AppState, 'addEventListener')
    .mockImplementation((_name, callback) => {
      changes.push(callback);
      return {
        remove: () => {
          const i = changes.indexOf(callback);
          if (i >= 0) changes.splice(i, 1);
        },
      };
    });
  jest.mocked(useSession).mockReturnValue({
    session: { user: { id: 'alice' } },
    generation: 1,
  } as ReturnType<typeof useSession>);
  let role = 'admin';
  let hold = false;
  let release!: (response: unknown) => void;
  const from = jest.fn((table: string) => {
    const read = () =>
      table === 'platform_roles' && hold
        ? new Promise((resolve) => {
            release = resolve;
          })
        : Promise.resolve({
            error: null,
            data:
              table === 'profiles'
                ? { id: 'alice', status: 'active' }
                : table === 'platform_roles'
                  ? { role }
                  : { status: 'active' },
          });
    const builder = {
      select: () => builder,
      eq: () => builder,
      order: () => builder,
      limit: () => builder,
      abortSignal: () => builder,
      single: read,
      maybeSingle: read,
    };
    return builder;
  });
  jest
    .mocked(client)
    .mockReturnValue({ from } as unknown as ReturnType<typeof client>);
  try {
    const { result, unmount } = await renderHook(
      () => [useIdentity(), useIdentity()] as const,
      { wrapper: IdentityProvider },
    );
    await waitFor(() => expect(result.current[0].identity?.role).toBe('admin'));
    expect(from).toHaveBeenCalledTimes(5);
    hold = true;
    let late!: Promise<void>;
    await act(() => {
      late = result.current[0].reload();
      expect(result.current[1].reload()).toBe(late);
    });
    expect(from).toHaveBeenCalledTimes(10);
    await act(() => changes.slice().forEach((signal) => signal('background')));
    expect(result.current[0].identity).toBeNull();
    role = 'member';
    hold = false;
    await act(() => changes.slice().forEach((signal) => signal('active')));
    await waitFor(() =>
      expect(result.current[0].identity?.role).toBe('member'),
    );
    await act(async () => {
      release({ data: { role: 'admin' }, error: null });
      await late;
    });
    expect(result.current[1].identity?.role).toBe('member');
    await unmount();
  } finally {
    listener.mockRestore();
  }
});
