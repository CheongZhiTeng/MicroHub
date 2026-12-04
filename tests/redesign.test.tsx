import { fireEvent, render, screen } from '@testing-library/react-native';
import { QueryContext } from '../src/features/identity';
import { QueryCoordinator } from '../src/features/query/coordinator';
import Home from '../app/(tabs)/index';
import More from '../app/(tabs)/more';
import { useIdentity, type Identity } from '../src/features/identity';
import { useSession } from '../src/features/session';
import { PlannedModule } from '../src/components/planned-module';
import { client } from '../src/lib/supabase';
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn() },
  useFocusEffect: (cb: () => void) =>
    jest.requireActual('react').useEffect(cb, [cb]),
  Redirect: () => null,
  Link: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView:
    jest.requireActual<typeof import('react-native')>('react-native').View,
}));
jest.mock('../src/features/identity', () => ({
  ...jest.requireActual('../src/features/identity'),
  useIdentity: jest.fn(),
}));
jest.mock('../src/features/session');
jest.mock('../src/lib/supabase', () => ({ client: jest.fn() }));
const member: Identity = {
  profile: {
    id: 'user',
    student_id: '000001',
    display_name: 'Alex Tan',
    class_name: 'S2',
    status: 'active',
  },
  role: 'member',
  member: true,
  clubName: 'School Club',
  application: 'approved',
};
function identity(value: Identity) {
  jest.mocked(useIdentity).mockReturnValue({
    identity: value,
    loading: false,
    error: null,
    reload: jest.fn(),
  });
}
function requestOf<T>(value: T) {
  const response = Promise.resolve(value);
  return Object.assign(response, { abortSignal: () => response });
}
beforeEach(() => {
  jest.mocked(client).mockReturnValue({
    rpc: jest.fn((name: string) =>
      requestOf({
        data:
          name === 'announcement_feed'
            ? {
                items: [
                  {
                    id: 'post',
                    title: 'Group practice',
                    body: null,
                    group_name: 'Falcons',
                    published_at: '2026-11-21T00:00:00Z',
                  },
                ],
                groups: [],
                can_publish_club: false,
              }
            : name === 'v2_board'
              ? { items: [], manage: false }
              : name === 'hw_summary'
                ? { todo: 0, next: null, pending: null, submitted: null }
                : [],
        error: null,
      }),
    ),
  } as unknown as ReturnType<typeof client>);
  identity(member);
  jest.mocked(useSession).mockReturnValue({
    session: { user: { id: 'user' } } as never,
    generation: 0,
    loading: false,
    error: null,
    recovery: false,
    setRecovery: jest.fn(),
    retry: jest.fn(),
  });
});
test('member home shows actual identity and a confirmed empty queue without management actions', async () => {
  await render(
    <QueryContext.Provider value={new QueryCoordinator()}>
      <Home />
    </QueryContext.Provider>,
  );
  expect(screen.getByText('Welcome back, Alex Tan!')).toBeTruthy();
  expect(screen.getByText('S2')).toBeTruthy();
  expect(await screen.findByText('Group practice')).toBeTruthy();
  expect(screen.queryByText('56')).toBeNull();
  expect(
    screen.queryByRole('button', { name: 'Review membership applications' }),
  ).toBeNull();
  expect(
    await screen.findByText('No assignments to work on in this scope.'),
  ).toBeTruthy();
  expect(
    screen.getByRole('link', { name: 'Assignment workspace' }),
  ).toBeTruthy();
  expect(screen.queryByText('Teaching work')).toBeNull();
});
test('pending applicant retains status action and cannot see member dashboard', async () => {
  identity({ ...member, member: false, application: 'pending' });
  await render(
    <QueryContext.Provider value={new QueryCoordinator()}>
      <Home />
    </QueryContext.Provider>,
  );
  expect(
    screen.getByRole('button', { name: 'Check application status' }),
  ).toBeTruthy();
  expect(
    screen.queryByRole('button', { name: 'Apply for membership' }),
  ).toBeNull();
  expect(
    screen.queryByRole('button', { name: 'Assignment workspace' }),
  ).toBeNull();
});
test('suspended account retains suspension message and no club cards', async () => {
  identity({ ...member, profile: { ...member.profile, status: 'suspended' } });
  await render(
    <QueryContext.Provider value={new QueryCoordinator()}>
      <Home />
    </QueryContext.Provider>,
  );
  expect(screen.getByRole('alert')).toHaveTextContent(/suspended/);
  expect(
    screen.queryByRole('button', { name: 'Assignment workspace' }),
  ).toBeNull();
});
test('application action still invokes the existing RPC', async () => {
  identity({ ...member, member: false, application: null });
  const rpc = jest.fn().mockResolvedValue({ error: null });
  jest
    .mocked(client)
    .mockReturnValue({ rpc } as unknown as ReturnType<typeof client>);
  await render(
    <QueryContext.Provider value={new QueryCoordinator()}>
      <Home />
    </QueryContext.Provider>,
  );
  await fireEvent.press(
    screen.getByRole('button', { name: 'Apply for membership' }),
  );
  expect(rpc).toHaveBeenCalledWith('apply_for_membership');
});
test('More shows admin navigation only to an active administrator', async () => {
  const view = await render(<More />);
  expect(screen.queryByRole('link', { name: 'Administration' })).toBeNull();
  identity({ ...member, role: 'admin' });
  await view.rerender(<More />);
  expect(screen.getByRole('link', { name: 'Administration' })).toBeTruthy();
});
test('planned resource screen is gated and clearly states availability', async () => {
  const view = await render(<PlannedModule name="resources" />);
  expect(screen.getByText('Coming in V2')).toBeTruthy();
  identity({ ...member, member: false });
  await view.rerender(<PlannedModule name="resources" />);
  expect(
    screen.getByText('An approved club membership is required.'),
  ).toBeTruthy();
  expect(screen.queryByText('Coming in V2')).toBeNull();
});

test('home distinguishes a pending or failed assignment read from an empty queue', async () => {
  let finish!: (value: { data: null; error: Error }) => void;
  const pending = new Promise<{ data: null; error: Error }>((resolve) => {
    finish = resolve;
  });
  const rpc = jest.fn((name, params) => {
    if (name === 'daily_list' && params?.p_filter === 'todo') return pending;
    if (name === 'announcement_feed' || name === 'v2_board')
      return Promise.resolve({ data: { items: [] }, error: null });
    return Promise.resolve({ data: [], error: null });
  });
  // PostgREST exposes the request as a thenable with transport cancellation.
  const request = (...args: [string, Record<string, unknown>?]) => {
    const response = rpc(...args);
    return Object.assign(response, { abortSignal: () => response });
  };
  jest.mocked(client).mockReturnValue({
    rpc: request,
  } as unknown as ReturnType<typeof client>);
  await render(
    <QueryContext.Provider value={new QueryCoordinator()}>
      <Home />
    </QueryContext.Provider>,
  );
  expect(
    screen.queryByText('No assignments to work on in this scope.'),
  ).toBeNull();
  finish({ data: null, error: new Error('Assignments interrupted') });
  expect(await screen.findByText('Assignments interrupted')).toBeTruthy();
  expect(
    screen.queryByText('No assignments to work on in this scope.'),
  ).toBeNull();
});

test('group staff can open the grading queue without a platform admin role', async () => {
  const id = '00000000-0000-4000-8000-000000000024';
  const rpc = jest.fn((name: string, params?: Record<string, unknown>) => {
    const data =
      name === 'hw_scopes'
        ? [{ id, name: 'Falcons' }]
        : name === 'daily_list' && params?.p_staff
          ? [
              {
                id,
                title: 'Group homework',
                due_at: '2026-12-04T00:00:00Z',
                lifecycle: 'published',
                pending: 1,
              },
            ]
          : name === 'announcement_feed' || name === 'v2_board'
            ? { items: [] }
            : [];
    const response = Promise.resolve({ data, error: null });
    return Object.assign(response, { abortSignal: () => response });
  });
  jest
    .mocked(client)
    .mockReturnValue({ rpc } as unknown as ReturnType<typeof client>);
  await render(
    <QueryContext.Provider value={new QueryCoordinator()}>
      <Home />
    </QueryContext.Provider>,
  );
  expect(
    await screen.findByRole('link', { name: 'Group homework · Start grading' }),
  ).toBeTruthy();
  expect(screen.queryByText('Membership review')).toBeNull();
});
