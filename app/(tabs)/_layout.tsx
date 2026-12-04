import { legacyShell } from '../../src/components/layouts/layout-context';
import { useLanguage } from '../../src/locales/provider';
import { MotionPressable } from '../../src/components/motion';
import {
  Redirect,
  Tabs,
  usePathname,
  useGlobalSearchParams,
} from 'expo-router';
import { Icon } from '../../src/components/icon';
import { Loading, Screen } from '../../src/components/ui';
import { useSession } from '../../src/features/session';
import { useTheme } from '../../src/theme/provider';
import { useWindowDimensions } from 'react-native';
import { workNavigation } from '../../src/components/work-navigation';
import { useIdentity } from '../../src/features/identity';
import { routeForPath, signInHref } from '../../src/navigation/routes';
export default function TabsLayout() {
  const { t } = useLanguage();
  const { theme } = useTheme();
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const { width } = useWindowDimensions();
  const { session, loading, recovery } = useSession();
  const { identity } = useIdentity();
  const showWork = identity?.member && identity.profile.status === 'active';
  if (loading)
    return (
      <Screen title="MicroHub">
        <Loading />
      </Screen>
    );
  if (!session)
    return <Redirect href={signInHref(routeForPath(pathname), params)} />;
  if (recovery) return <Redirect href="/recover" />;
  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        tabBarButton: ({
          children,
          onPress,
          onLongPress,
          accessibilityLabel,
          accessibilityState,
          testID,
          style,
        }) => (
          <MotionPressable
            accessibilityRole="tab"
            accessibilityLabel={accessibilityLabel}
            accessibilityState={accessibilityState}
            testID={testID}
            onPress={onPress}
            onLongPress={onLongPress}
            style={[
              style,
              { borderRadius: 16, overflow: 'hidden', paddingHorizontal: 0 },
            ]}
          >
            {children}
          </MotionPressable>
        ),
        tabBarActiveTintColor: theme.color.primary,
        tabBarInactiveTintColor: theme.color.muted,
        tabBarActiveBackgroundColor: theme.color.selected,
        tabBarItemStyle: {
          borderRadius: 16,
          marginHorizontal: 1,
          paddingVertical: 7,
        },
        tabBarLabelStyle: {
          fontFamily: theme.font,
          fontSize: 10,
          fontWeight: '600',
        },
        tabBarStyle: {
          display:
            !legacyShell || width >= theme.breakpoint.expanded || !showWork
              ? 'none'
              : 'flex',
          backgroundColor: theme.color.surface,
          borderTopColor: theme.color.border,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          paddingTop: 8,
          paddingHorizontal: 8,
          minHeight: 76,
        },
      }}
    >
      {workNavigation.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title: t(title),
            tabBarIcon: ({ color }) => (
              <Icon name={icon} color={color} size={23} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
