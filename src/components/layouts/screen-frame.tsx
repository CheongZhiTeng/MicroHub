import {
  useContext,
  useState,
  useSyncExternalStore,
  type PropsWithChildren,
  type ReactNode,
  type Ref,
} from 'react';
import {
  View,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
  type ScrollViewProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/provider';
import { useLanguage } from '../../locales/provider';
import { EditorActionHost } from './editor-actions';
import {
  ContentWidth,
  ShellContext,
  layoutWidths,
  usingLegacyScreen,
  type Layout,
} from './layout-context';
import { Campus } from '../illustrations/campus';
import { ThemePicker } from '../theme-picker';
import { Reveal } from '../motion';
import { Icon } from '../icon';
import { makeStyles } from '../ui-styles';

export type ScreenProps = PropsWithChildren<{
  title: string;
  subtitle?: string;
  auth?: boolean;
  header?: React.ReactNode;
  dashboard?: boolean;
  size?: 'reading' | 'workspace' | 'data';
  layout?: Layout;
  wideEditor?: boolean;
  immediate?: boolean;
  scrollRef?: Ref<React.ComponentRef<typeof ScrollView>>;
  onScroll?: ScrollViewProps['onScroll'];
}>;

function subscribeToViewport(onChange: () => void) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('resize', onChange);
  return () => window.removeEventListener('resize', onChange);
}

const viewportWidth = () => window.innerWidth;
// The pre-rendered sign-in and registration pages use the single-column layout.
const staticViewportWidth = () => 0;
const noViewportSubscription = () => () => {};

function ScreenBody({ children }: PropsWithChildren) {
  return children;
}
export function ScreenFrame({
  brand,
  languageControl,
  children,
  title,
  subtitle,
  auth = false,
  header,
  dashboard = false,
  size = 'reading',
  layout,
  wideEditor = false,
  immediate,
  scrollRef,
  onScroll,
}: ScreenProps & { brand: ReactNode; languageControl: ReactNode }) {
  const { t } = useLanguage();
  const { theme } = useTheme();
  const styles = makeStyles(theme);
  const { width } = useWindowDimensions();
  const shell = useContext(ShellContext);
  const [legacy] = useState(() => usingLegacyScreen(shell.workspace));
  const [measured, setMeasured] = useState(0);
  const authWebWidth = useSyncExternalStore(
    auth && Platform.OS === 'web'
      ? subscribeToViewport
      : noViewportSubscription,
    auth && Platform.OS === 'web' ? viewportWidth : staticViewportWidth,
    staticViewportWidth,
  );
  const screenWidth =
    auth && Platform.OS === 'web' ? authWebWidth : shell.width || width;
  const desktop = screenWidth >= theme.breakpoint.expanded;
  const sideAuth = auth && desktop;
  const gutters = desktop
    ? theme.space.xl
    : screenWidth >= theme.breakpoint.medium
      ? theme.space.lg
      : theme.space.md;
  const kind =
    layout ??
    (auth
      ? 'authentication'
      : dashboard
        ? 'dashboard'
        : size === 'data'
          ? 'administration'
          : size === 'workspace'
            ? 'list'
            : 'detail');
  const maxWidth = legacy
    ? auth
      ? theme.measure.workspace
      : theme.measure[size]
    : wideEditor && screenWidth >= 900
      ? 1120
      : sideAuth
        ? 850
        : layoutWidths[kind];
  const contentWidth = Math.min(
    measured || Math.max(0, screenWidth - gutters * 2),
    maxWidth,
  );
  const hero = auth || (dashboard && legacy);
  const FooterLayout =
    kind === 'editor' && !legacy ? EditorActionHost : ScreenBody;
  return (
    <SafeAreaView
      style={styles.safe}
      edges={
        shell.active
          ? shell.bottomNavigation
            ? ['left', 'right']
            : ['bottom', 'left', 'right']
          : ['top', 'bottom', 'left', 'right']
      }
    >
      <KeyboardAvoidingView
        style={styles.safe}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <FooterLayout>
          <ScrollView
            ref={scrollRef}
            onScroll={onScroll}
            scrollEventThrottle={onScroll ? 16 : undefined}
            keyboardShouldPersistTaps="handled"
            style={{ flex: 1 }}
            contentContainerStyle={[
              styles.scroll,
              { paddingHorizontal: gutters },
            ]}
          >
            <Reveal
              testID="screen-content"
              immediate={immediate}
              style={{
                width: '100%',
                maxWidth,
                alignSelf: 'center',
                gap: 28,
              }}
            >
              {!shell.active && (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 16,
                  }}
                >
                  <View style={{ flex: 1 }}>{header ?? brand}</View>
                  {languageControl}
                  {sideAuth && <ThemePicker />}
                </View>
              )}
              <View
                style={{
                  flexDirection: sideAuth ? 'row' : 'column',
                  gap: sideAuth ? 28 : 24,
                  alignItems: sideAuth ? 'center' : undefined,
                  paddingVertical: sideAuth ? 20 : 0,
                }}
              >
                <View
                  style={[
                    styles.intro,
                    hero && styles.hero,
                    sideAuth && { flex: 1, minHeight: 168, padding: 20 },
                  ]}
                >
                  <View style={styles.heroCopy}>
                    <Text
                      testID="screen-title"
                      tabIndex={Platform.OS === 'web' ? -1 : undefined}
                      accessibilityRole="header"
                      style={[
                        styles.title,
                        desktop && {
                          fontSize: sideAuth ? 30 : 38,
                          lineHeight: sideAuth ? 36 : 46,
                        },
                      ]}
                    >
                      {title}
                    </Text>
                    {Boolean(subtitle) && (
                      <Text style={styles.body}>{subtitle}</Text>
                    )}
                  </View>
                  {hero && (
                    <View pointerEvents="none" style={styles.campus}>
                      <Campus
                        width={sideAuth ? 68 : 112}
                        height={sideAuth ? 60 : 100}
                      />
                    </View>
                  )}
                </View>
                <View
                  style={[
                    { gap: 20, minWidth: 0 },
                    auth && {
                      width: '100%',
                      maxWidth: 440,
                      alignSelf: 'center',
                    },
                    sideAuth && { flex: 1 },
                  ]}
                >
                  <View
                    onLayout={(event) =>
                      setMeasured(event.nativeEvent.layout.width)
                    }
                    style={{ gap: 20, minWidth: 0 }}
                  >
                    <ContentWidth.Provider value={contentWidth}>
                      {children}
                    </ContentWidth.Provider>
                  </View>
                  {auth && (
                    <View style={styles.privacy}>
                      <Icon name="shield" size={16} />
                      <Text style={styles.caption}>
                        {t(
                          'Private club · Verified school accounts                    ',
                        )}
                      </Text>
                    </View>
                  )}
                  {auth && !sideAuth && <ThemePicker />}
                </View>
              </View>
            </Reveal>
          </ScrollView>
        </FooterLayout>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
