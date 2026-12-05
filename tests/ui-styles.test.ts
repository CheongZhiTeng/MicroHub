import { makeStyles } from '../src/components/ui-styles';
import { darkTheme, theme } from '../src/theme/tokens';

test('shared controls reuse styles while light and dark themes retain their own colors', () => {
  const light = makeStyles(theme);
  const dark = makeStyles(darkTheme);
  expect(makeStyles(theme)).toBe(light);
  expect(makeStyles(darkTheme)).toBe(dark);
  expect(light.safe.backgroundColor).not.toBe(dark.safe.backgroundColor);
});
