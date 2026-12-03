import { act, renderHook } from '@testing-library/react-native';
import { useSearch } from '../src/features/query/use-search';

test('typing preserves the current page until the final search, and Enter cancels the delayed duplicate', async () => {
  jest.useFakeTimers();
  try {
    const resetPage = jest.fn();
    const { result, unmount } = await renderHook(() =>
      useSearch('first', resetPage),
    );
    await act(() => result.current.change('n'));
    await act(() => {
      jest.advanceTimersByTime(150);
    });
    await act(() => result.current.change('next'));
    await act(() => {
      jest.advanceTimersByTime(299);
    });
    expect(result.current.search).toBe('first');
    expect(resetPage).not.toHaveBeenCalled();
    await act(() => result.current.submit());
    expect(result.current.search).toBe('next');
    await act(() => {
      jest.advanceTimersByTime(301);
    });
    expect(resetPage.mock.calls).toEqual([[0]]);
    await unmount();
  } finally {
    jest.useRealTimers();
  }
});
