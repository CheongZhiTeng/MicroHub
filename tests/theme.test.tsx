import { theme, darkTheme } from '../src/theme/tokens';
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { Text, StyleSheet } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { ThemeProvider, useTheme } from '../src/theme/provider';
import { ThemePicker } from '../src/components/theme-picker';
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
}));
function Preview() {
  const { theme } = useTheme();
  return (
    <>
      <Text testID="ink" style={{ color: theme.color.text }}>
        Preview
      </Text>
      <ThemePicker />
    </>
  );
}
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue(null);
  jest.mocked(SecureStore.setItemAsync).mockResolvedValue();
});
test('restores appearance and persists explicit selection', async () => {
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue('dark');
  await render(
    <ThemeProvider>
      <Preview />
    </ThemeProvider>,
  );
  await waitFor(() =>
    expect(
      StyleSheet.flatten(screen.getByTestId('ink').props.style).color,
    ).toBe('#F2F6FF'),
  );
  await fireEvent.press(
    screen.getByRole('radio', { name: 'light appearance' }),
  );
  expect(StyleSheet.flatten(screen.getByTestId('ink').props.style).color).toBe(
    '#10132E',
  );
  await waitFor(() =>
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      'microhub.appearance',
      'light',
    ),
  );
});
test('storage failure does not prevent a usable in-session appearance change', async () => {
  jest
    .mocked(SecureStore.getItemAsync)
    .mockRejectedValue(new Error('unavailable'));
  jest
    .mocked(SecureStore.setItemAsync)
    .mockRejectedValue(new Error('unavailable'));
  await render(
    <ThemeProvider>
      <Preview />
    </ThemeProvider>,
  );
  await fireEvent.press(screen.getByRole('radio', { name: 'dark appearance' }));
  expect(StyleSheet.flatten(screen.getByTestId('ink').props.style).color).toBe(
    '#F2F6FF',
  );
  await waitFor(() => expect(SecureStore.setItemAsync).toHaveBeenCalled());
});

function luminance(hex: string) {
  function linear(start: number) {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  }
  return linear(1) * 0.2126 + linear(3) * 0.7152 + linear(5) * 0.0722;
}

test.each([theme, darkTheme])(
  'control boundaries and status text meet contrast thresholds',
  ({ color }) => {
    const pairs: [string, string, number][] = [
      [color.borderControl, color.surface, 3],
      [color.focus, color.surface, 3],
      [color.text, color.surfaceRaised, 4.5],
      [color.text, color.selected, 4.5],
      [color.pendingText, color.pendingSurface, 4.5],
      [color.onPrimary, color.primary, 4.5],
      [color.onPrimary, color.primaryPressed, 4.5],
      [color.disabledText, color.disabledSurface, 4.5],
      [color.infoText, color.infoSurface, 4.5],
      [color.warningText, color.warningSurface, 4.5],
      [color.successText, color.successSurface, 4.5],
      [color.error, color.errorSurface, 4.5],
    ];
    for (const [ink, paper, minimum] of pairs) {
      const a = luminance(ink),
        b = luminance(paper);
      expect(
        (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
      ).toBeGreaterThanOrEqual(minimum);
    }
  },
);
