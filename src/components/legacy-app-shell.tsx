import { workNavigation } from './work-navigation';
import { useLanguage } from '../locales/provider';
import { View, Text, ScrollView, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, usePathname, type Href } from 'expo-router';
import { useSession } from '../features/session';
import { useIdentity } from '../features/identity';
import { useTheme } from '../theme/provider';
import { Brand } from './ui';
import { Icon, type IconName } from './icon';
import { ThemePicker } from './theme-picker';
import { MotionPressable } from './motion';
import type { PropsWithChildren } from 'react';
function DesktopNavigation() {
  const { t } = useLanguage();
  const { theme } = useTheme();
  const { identity } = useIdentity();
  const path = usePathname();
  const member = identity?.member && identity.profile.status === 'active';
  const links: [string, Href, IconName][] = [
    ...workNavigation
      .filter(
        (item) => item.name === 'index' || (member && item.name !== 'more'),
      )
      .map(({ title, href, icon }): [string, Href, IconName] => [
        t(title),
        href,
        icon,
      ]),
    [t('Profile'), '/profile', 'user'],
    [t('Settings'), '/settings', 'settings'],
  ];
  if (member)
    links.push(
      [t('Members'), '/members', 'members'],
      [t('Announcements'), '/announcements', 'announcement'],
      [t('Events'), '/events', 'calendar'],
      [t('Notifications'), '/notifications', 'bell'],
    );
  if (member && identity.role !== 'member')
    links.push([
      t('Administration'),
      identity.role === 'super_admin' && identity.office !== undefined
        ? '/club-admin'
        : '/administration',
      'shield',
    ]);
  links.push([t('All Tools'), '/more', 'more']);
  return (
    <SafeAreaView
      edges={['top', 'bottom', 'left']}
      testID="desktop-sidebar"
      style={{
        width: 232,
        borderRightWidth: 1,
        borderColor: theme.color.border,
        backgroundColor: theme.color.surface,
        padding: 16,
        gap: 20,
      }}
    >
      <View style={{ height: 60 }}>
        <Brand subtitle={t('Your campus. Your people.')} />
      </View>
      <ScrollView contentContainerStyle={{ gap: 4, flexGrow: 1 }}>
        {links.map(([label, href, icon]) => (
          <Link key={label} href={href} asChild>
            <MotionPressable
              accessibilityLabel={t('Go to') + ' ' + label}
              accessibilityState={{ selected: path === href }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                minHeight: 44,
                marginTop: href === '/more' ? 'auto' : undefined,
                padding: 12,
                borderRadius: 12,
                backgroundColor:
                  path === href ? theme.color.selected : 'transparent',
              }}
            >
              <Icon name={icon} size={20} />
              <Text
                style={{
                  color: theme.color.text,
                  fontSize: 14,
                  fontWeight: path === href ? '700' : '500',
                }}
              >
                {label}
              </Text>
            </MotionPressable>
          </Link>
        ))}
      </ScrollView>
      <ThemePicker />
    </SafeAreaView>
  );
}
export function LegacyAppShell({ children }: PropsWithChildren) {
  const { width } = useWindowDimensions();
  const { session, recovery } = useSession();
  const path = usePathname();
  const { theme } = useTheme();
  const showSidebar =
    width >= theme.breakpoint.expanded &&
    Boolean(session) &&
    !recovery &&
    !['/sign-in', '/register', '/recover'].includes(path);
  // Keep the routed subtree mounted while the window crosses breakpoints.
  return (
    <View
      style={{
        flex: 1,
        flexDirection: 'row',
        backgroundColor: theme.color.background,
      }}
    >
      {showSidebar && <DesktopNavigation />}
      <View key="content" style={{ flex: 1, minWidth: 0 }}>
        {children}
      </View>
    </View>
  );
}
