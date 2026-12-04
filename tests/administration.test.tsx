import { fireEvent, render, screen } from '@testing-library/react-native';
import Administration from '../app/administration';
import { client } from '../src/lib/supabase';
jest.mock('expo-router', () => ({ router: { replace: jest.fn() } }));
jest.mock('../src/navigation/history', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const subscribers = new Set<() => void>();
  let params: Record<string, string> = {};
  const update = (next: Record<string, string>) => {
    params = next;
    subscribers.forEach((listener) => listener());
  };
  return {
    returnToSource: jest.fn(),
    useUpdateListParams: () => update,
    useRouteParams: () =>
      React.useSyncExternalStore(
        (listener) => {
          subscribers.add(listener);
          return () => subscribers.delete(listener);
        },
        () => params,
      ),
  };
});
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
}));
jest.mock('../src/features/access', () => ({
  Access: ({ children }: { children: (value: unknown) => React.ReactNode }) =>
    children({ role: 'admin', profile: { name_en: null, name_zh: null } }),
}));
jest.mock('../src/lib/supabase', () => ({ client: jest.fn() }));

test('an administrator can reach the 31st pending application and return', async () => {
  const applicants = Array.from({ length: 31 }, (_, i) => ({
    id: String(i),
    created_at: '2026-11-29T02:00:00Z',
    profiles: {
      display_name: 'Applicant ' + (i + 1),
      student_id: String(i),
      class_name: 'A',
    },
  }));
  const query = {
    select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    order: jest.fn().mockReturnThis(),
    range: (start: number, end: number) => ({
      returns: async () => ({
        data: applicants.slice(start, end + 1),
        error: null,
      }),
    }),
  };
  jest
    .mocked(client)
    .mockReturnValue({ from: () => query } as unknown as ReturnType<
      typeof client
    >);
  await render(<Administration />);
  await screen.findByText('Applicant 1');
  expect(screen.queryByText('0 · A')).toBeNull();
  await fireEvent.press(
    screen.getAllByRole('button', { name: 'View application details' })[0]!,
  );
  expect(screen.getByText('0 · A')).toBeTruthy();
  expect(screen.queryByText('Applicant 21')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Next' }));
  await screen.findByText('Applicant 31');
  await fireEvent.press(screen.getByRole('button', { name: 'Previous' }));
  await screen.findByText('Applicant 1');
  expect(query.order).toHaveBeenCalledWith('id');
});
