import { classicComponent } from './component-variants';
import { StyleSheet } from 'react-native';
import { darkTheme, theme as lightTheme, type Theme } from '../theme/tokens';

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: theme.color.background },
    scroll: {
      paddingHorizontal: 18,
      paddingTop: 24,
      paddingBottom: 40,
      flexGrow: 1,
    },
    content: { width: '100%', maxWidth: 820, alignSelf: 'center', gap: 16 },
    authContent: { maxWidth: 520 },
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flex: 1,
      minWidth: 0,
    },
    logo: {
      width: 48,
      height: 48,
      borderRadius: 15,
      backgroundColor: '#104E55',
      alignItems: 'center',
      justifyContent: 'center',
    },
    brand: {
      fontFamily: theme.font,
      fontSize: theme.type.brand,
      fontWeight: '800',
      letterSpacing: -0.8,
      color: theme.color.text,
    },
    brandSubtitle: {
      fontFamily: theme.font,
      fontSize: 12,
      lineHeight: 17,
      color: theme.color.muted,
    },
    flex: { flex: 1, minWidth: 0 },
    intro: { gap: 8, paddingTop: 12 },
    hero: {
      backgroundColor: theme.color.subtle,
      borderRadius: 24,
      padding: 18,
      gap: 10,
      flexDirection: 'row',
      alignItems: 'center',
      overflow: 'hidden',
    },
    dashboardHero: { backgroundColor: theme.color.subtle },
    heroCopy: { flex: 1, minWidth: 0, gap: 8 },
    campus: { width: 96, alignItems: 'center', justifyContent: 'center' },
    title: {
      fontFamily: theme.font,
      fontSize: theme.type.title,
      lineHeight: 36,
      fontWeight: '800',
      letterSpacing: -0.7,
      color: theme.color.text,
    },
    heading: {
      fontFamily: theme.font,
      fontSize: theme.type.heading,
      lineHeight: 25,
      fontWeight: '700',
      letterSpacing: -0.35,
      color: theme.color.text,
    },
    body: {
      fontFamily: theme.font,
      fontSize: theme.type.body,
      lineHeight: 24,
      color: theme.color.muted,
    },
    caption: {
      fontFamily: theme.font,
      color: theme.color.muted,
      fontSize: theme.type.label,
      lineHeight: 20,
    },
    card: {
      backgroundColor: theme.color.surface,
      padding: theme.space.md,
      borderRadius: classicComponent('panel')
        ? theme.radii.card
        : theme.componentRadii.panel,
      gap: theme.space.inset,
      borderWidth: 1,
      borderColor: theme.color.border,
      ...(classicComponent('panel') ? theme.shadow : {}),
    },
    creationActions: {
      gap: 12,
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: theme.color.border,
    },
    sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    badge: {
      alignSelf: 'flex-start',
      backgroundColor: theme.color.subtle,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: theme.radii.pill,
    },
    badgeText: {
      fontFamily: theme.font,
      fontSize: 12,
      fontWeight: '700',
      color: theme.color.primaryDark,
    },
    avatar: {
      backgroundColor: theme.color.selected,
      alignItems: 'center',
      justifyContent: 'center',
    },
    initials: {
      fontFamily: theme.font,
      fontSize: 16,
      fontWeight: '700',
      color: theme.color.primaryDark,
    },
    iconButton: {
      minWidth: 44,
      minHeight: theme.target.minimum,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.pill,
    },
    notice: {
      fontFamily: theme.font,
      padding: 12,
      borderRadius: theme.radii.sm,
      backgroundColor: theme.color.subtle,
      color: theme.color.primaryDark,
      fontSize: 14,
      lineHeight: 22,
    },
    error: {
      color: theme.color.error,
      backgroundColor: theme.color.errorSurface,
    },
    loading: { padding: 24 },
    button: {
      maxWidth: '100%',
      minHeight: classicComponent('button')
        ? theme.target.minimum
        : theme.target.control,
      minWidth: theme.target.minimum,
      flexDirection: 'row',
      gap: 8,
      borderRadius: classicComponent('button')
        ? theme.radii.control
        : theme.componentRadii.control,
      paddingVertical: 10,
      paddingHorizontal: 16,
      backgroundColor: theme.color.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    secondary: {
      backgroundColor: theme.color.surface,
      borderWidth: 1,
      borderColor: theme.color.borderControl,
    },
    quiet: {
      backgroundColor: 'transparent',
      minHeight: theme.target.minimum,
      paddingVertical: 8,
    },
    pressed: { opacity: 0.65 },
    buttonText: {
      fontFamily: theme.font,
      flexShrink: 1,
      textAlign: 'center',
      fontSize: 15,
      lineHeight: 22,
      fontWeight: '600',
      color: theme.color.onPrimary,
    },
    field: { gap: 8 },
    label: {
      fontFamily: theme.font,
      color: theme.color.text,
      fontSize: theme.type.label,
      fontWeight: '600',
    },
    input: {
      fontFamily: theme.font,
      borderWidth: 1,
      borderColor: theme.color.borderControl,
      borderRadius: classicComponent('field')
        ? theme.radii.control
        : theme.componentRadii.control,
      paddingHorizontal: 14,
      paddingVertical: 12,
      minHeight: theme.target.control,
      color: theme.color.text,
      fontSize: 16,
      backgroundColor: theme.color.surface,
    },
    focused: {
      borderColor: theme.color.focus,
      backgroundColor: theme.color.subtle,
    },
    readOnly: { backgroundColor: theme.color.background },
    passwordWrap: { position: 'relative' },
    passwordInput: { paddingRight: 52 },
    passwordToggle: {
      position: 'absolute',
      right: 3,
      top: 3,
      bottom: 3,
      borderRadius: 9,
      width: 44,
      minHeight: theme.target.minimum,
      alignItems: 'center',
      justifyContent: 'center',
    },
    eyeActive: { backgroundColor: theme.color.subtle },
    inputWithSuffix: {
      flexDirection: 'row',
      alignItems: 'stretch',
    },
    suffixInput: {
      flex: 1,
      minWidth: 0,
      borderTopRightRadius: 0,
      borderBottomRightRadius: 0,
    },
    inputSuffix: {
      paddingHorizontal: 8,
      textAlignVertical: 'center',
      alignContent: 'center',
      fontSize: 13,
      color: theme.color.muted,
      backgroundColor: theme.color.background,
      borderColor: theme.color.borderControl,
      borderWidth: 1,
      borderLeftWidth: 0,
      borderTopRightRadius: theme.componentRadii.control,
      borderBottomRightRadius: theme.componentRadii.control,
      paddingVertical: 13,
    },
    steps: {
      flexDirection: 'row',
      gap: 10,
      alignItems: 'center',
      paddingBottom: 8,
      borderBottomWidth: 1,
      borderBottomColor: theme.color.border,
      marginBottom: 4,
    },
    step: { flexDirection: 'row', gap: 7, alignItems: 'center', flex: 1 },
    stepNumber: {
      width: 25,
      height: 25,
      borderRadius: 9,
      backgroundColor: theme.color.background,
      justifyContent: 'center',
      alignItems: 'center',
    },
    stepActive: { backgroundColor: theme.color.primary },
    stepDigit: {
      fontFamily: theme.font,
      fontSize: 12,
      fontWeight: '700',
      color: theme.color.muted,
    },
    stepText: {
      fontFamily: theme.font,
      fontSize: 12,
      color: theme.color.muted,
      flexShrink: 1,
    },
    stepLine: { height: 1, backgroundColor: theme.color.border, flex: 1 },
    privacy: {
      flexDirection: 'row',
      gap: 6,
      justifyContent: 'center',
      alignItems: 'center',
      flexWrap: 'wrap',
      paddingVertical: 8,
    },
    navRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: 60,
      paddingVertical: 8,
    },
    navTitle: {
      fontFamily: theme.font,
      fontSize: 15,
      lineHeight: 24,
      fontWeight: '600',
      color: theme.color.text,
    },
    iconTile: {
      width: 42,
      height: 42,
      borderRadius: 12,
      backgroundColor: theme.color.subtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });

const stylesByTheme = new WeakMap<Theme, ReturnType<typeof createStyles>>();

// Expo collects the server stylesheet before rendering the route tree.
if (process.env.EXPO_PUBLIC_UNCACHED_UI_STYLES !== '1') {
  stylesByTheme.set(lightTheme, createStyles(lightTheme));
  stylesByTheme.set(darkTheme, createStyles(darkTheme));
}

export function makeStyles(theme: Theme) {
  if (process.env.EXPO_PUBLIC_UNCACHED_UI_STYLES === '1')
    return createStyles(theme);
  const cached = stylesByTheme.get(theme);
  if (cached) return cached;
  const styles = createStyles(theme);
  stylesByTheme.set(theme, styles);
  return styles;
}
