import { useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import {
  Keyboard,
  Platform,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Link, useGlobalSearchParams, usePathname } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSession } from '../features/session';
import { useIdentity } from '../features/identity';
import { useLanguage } from '../locales/provider';
import {
  routeForPath,
  routeHref,
  routes,
  type RouteId,
} from '../navigation/routes';
import { useTheme } from '../theme/provider';
import { ClubHeader } from './dashboard';
import { Icon } from './icon';
import { MotionPressable } from './motion';
import { ThemePicker } from './theme-picker';
import { IconButton, LanguageToggle } from './ui';
import { ShellContext, legacyShell } from './layouts/layout-context';
import { LegacyAppShell } from './legacy-app-shell';

const primary = [
  'home',
  'learning',
  'attendance',
  'community',
  'management',
] as const;
const editors = new Set<RouteId>([
  'assignment-editor',
  'resource-editor',
  'event-editor',
  'announcement-editor',
  'attendance-new',
]);

function useKeyboard() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS === 'web') {
      const viewport = window.visualViewport;
      const update = () =>
        setHeight(
          viewport &&
            viewport.scale === 1 &&
            window.innerHeight - viewport.height > 125
            ? viewport.height
            : 0,
        );
      viewport?.addEventListener('resize', update);
      return () => viewport?.removeEventListener('resize', update);
    }
    const show = Keyboard.addListener('keyboardDidShow', () => setHeight(1));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

function skipToMain() {
  const main = document.getElementById('workspace-main');
  main?.focus();
}

function ResponsiveShell({ children }: PropsWithChildren) {
  const { width } = useWindowDimensions();
  const { session, recovery } = useSession();
  const { identity } = useIdentity();
  const pathname = usePathname();
  const { section } = useGlobalSearchParams();
  const { theme } = useTheme();
  const { t } = useLanguage();
  const [collapsed, setCollapsed] = useState(false);
  const keyboardHeight = useKeyboard();
  const current = routeForPath(pathname);
  const workspace =
    current === 'club-tools' && (section === 'rewards' || section === 'privacy')
      ? 'account'
      : current && routes[current].workspace;
  const active = Boolean(session && !recovery && workspace !== 'auth');
  const member = identity?.member && identity.profile.status === 'active';
  const phone = width < 640;
  const desktop = width >= 1024;
  const rail = !desktop || collapsed;
  const editing = phone && Boolean(current && editors.has(current));
  const side = Boolean(active && member && !phone);
  const sideWidth = side ? (rail ? 64 : 208) : 0;
  const contentWidth = width - sideWidth;
  const bottomNavigation = Boolean(
    active && member && phone && !editing && !keyboardHeight,
  );
  const context = useMemo(
    () => ({ width: contentWidth, active, workspace, bottomNavigation }),
    [contentWidth, active, workspace, bottomNavigation],
  );
  useEffect(() => {
    if (Platform.OS !== 'web' || !active) return;
    const frame = requestAnimationFrame(() => {
      const main = document.getElementById('workspace-main');
      const headings = [
        ...(main?.querySelectorAll<HTMLElement>(
          '[data-testid="screen-title"]',
        ) ?? []),
      ];
      headings
        .reverse()
        .find((item) => item.getClientRects().length > 0)
        ?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname, active]);
  const entries = primary.filter(
    (id) => id !== 'management' || identity?.role !== 'member',
  );
  const items = entries.map((id) => {
    const entry = routes[id];
    const selected = workspace === id;
    return (
      <Link key={id} href={routeHref(id)} asChild>
        <MotionPressable
          accessibilityRole="link"
          accessibilityLabel={t('Go to') + ' ' + t(entry.title)}
          accessibilityState={{ selected }}
          aria-current={selected ? 'page' : undefined}
          style={{
            flex: phone ? 1 : undefined,
            minWidth: 0,
            minHeight: 48,
            gap: phone || rail ? 3 : 10,
            flexDirection: phone || rail ? 'column' : 'row',
            alignItems: 'center',
            justifyContent: phone || rail ? 'center' : 'flex-start',
            padding: phone || rail ? 3 : 8,
            borderRadius: 10,
            backgroundColor: selected ? theme.color.selected : 'transparent',
          }}
        >
          <Icon
            name={entry.icon}
            size={21}
            color={selected ? theme.color.primary : theme.color.muted}
          />
          {(!desktop || !rail) && (
            <Text
              style={{
                color: selected ? theme.color.primary : theme.color.text,
                fontSize: phone ? 10 : rail ? 9 : 14,
                fontWeight: selected ? '700' : '500',
                textAlign: phone || rail ? 'center' : 'left',
                flexShrink: 1,
              }}
            >
              {t(entry.title)}
            </Text>
          )}
        </MotionPressable>
      </Link>
    );
  });
  return (
    <ShellContext.Provider value={context}>
      <View
        style={{
          flex: 1,
          maxHeight:
            Platform.OS === 'web' && keyboardHeight
              ? keyboardHeight
              : undefined,
          flexDirection: 'row',
          backgroundColor: theme.color.background,
        }}
      >
        {side && (
          <SafeAreaView
            key="sidebar"
            edges={['top', 'bottom', 'left']}
            accessibilityRole="navigation"
            accessibilityLabel={t('Main navigation')}
            testID={desktop ? 'desktop-sidebar' : 'tablet-rail'}
            style={{
              width: sideWidth,
              borderRightWidth: 1,
              borderColor: theme.color.border,
              backgroundColor: theme.color.surface,
              paddingHorizontal: rail ? 3 : 7,
            }}
          >
            {desktop && (
              <IconButton
                icon="more"
                label={t(
                  collapsed ? 'Expand navigation' : 'Collapse navigation',
                )}
                onPress={() => setCollapsed(!collapsed)}
              />
            )}
            <ScrollView contentContainerStyle={{ gap: 4, paddingVertical: 8 }}>
              {items}
              {!rail && <ThemePicker />}
            </ScrollView>
          </SafeAreaView>
        )}
        <View key="content" style={{ flex: 1, minWidth: 0 }}>
          {active && (
            <SafeAreaView
              key="header"
              edges={['top', 'left', 'right']}
              style={{
                backgroundColor: theme.color.surface,
                borderBottomWidth: 1,
                borderColor: theme.color.border,
                paddingHorizontal: 12,
              }}
            >
              {Platform.OS === 'web' && (
                <SkipLink label={t('Skip to content')} />
              )}
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  minHeight: 56,
                }}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <ClubHeader
                    identity={identity}
                    compact
                    context={
                      workspace && workspace !== 'tools' && workspace !== 'auth'
                        ? t(
                            routes[
                              workspace === 'inbox'
                                ? 'notifications'
                                : workspace === 'account'
                                  ? 'settings'
                                  : workspace
                            ].title,
                          )
                        : undefined
                    }
                  />
                </View>
                <LanguageToggle />
              </View>
            </SafeAreaView>
          )}
          <View
            key="main"
            nativeID="workspace-main"
            accessibilityRole="main"
            tabIndex={Platform.OS === 'web' ? -1 : undefined}
            style={{ flex: 1, minHeight: 0 }}
          >
            {children}
          </View>
          {bottomNavigation && (
            <SafeAreaView
              key="bottom"
              testID="phone-navigation"
              accessibilityRole="navigation"
              accessibilityLabel={t('Main navigation')}
              edges={['bottom', 'left', 'right']}
              style={{
                backgroundColor: theme.color.surface,
                borderTopWidth: 1,
                borderColor: theme.color.border,
              }}
            >
              <View style={{ flexDirection: 'row', padding: 3 }}>{items}</View>
            </SafeAreaView>
          )}
        </View>
      </View>
    </ShellContext.Provider>
  );
}

function SkipLink({ label }: { label: string }) {
  const [focused, setFocused] = useState(false);
  const { theme } = useTheme();
  return (
    <a
      href="#workspace-main"
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onClick={(event) => {
        event.preventDefault();
        skipToMain();
      }}
      style={{
        position: 'absolute',
        top: focused ? 8 : -1000,
        left: 8,
        zIndex: 2,
        padding: 10,
        color: theme.color.primary,
        backgroundColor: theme.color.surface,
      }}
    >
      {label}
    </a>
  );
}

export const AppShell = legacyShell ? LegacyAppShell : ResponsiveShell;
