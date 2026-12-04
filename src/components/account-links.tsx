import { router, type Href } from 'expo-router';
import { useLanguage } from '../locales/provider';
import type { Identity } from '../features/identity';
import { NavigationRow } from './ui';
export function AccountLinks({
  identity,
  close,
  compact = false,
}: {
  identity: Identity | null;
  close?: () => void;
  compact?: boolean;
}) {
  const { t } = useLanguage();
  function go(href: Href) {
    close?.();
    router.push(href);
  }
  if (compact)
    return (
      <>
        <NavigationRow
          icon="user"
          title={t('My profile')}
          onPress={() => go('/profile')}
        />
        <NavigationRow
          icon="settings"
          title={t('Settings')}
          onPress={() => go('/settings')}
        />
        <NavigationRow
          icon="more"
          title={t('All Tools')}
          onPress={() => go('/more')}
        />
      </>
    );
  return (
    <>
      <NavigationRow
        icon="user"
        title={t('My profile')}
        subtitle={t('Your name, class and school identity')}
        onPress={() => go('/profile')}
      />
      {identity?.member && identity.profile.status === 'active' && (
        <NavigationRow
          icon="members"
          title={t('Member directory')}
          subtitle={t('Get to know your club')}
          onPress={() => go('/members')}
        />
      )}
      {identity?.member &&
        identity.profile.status === 'active' &&
        identity.role !== 'member' && (
          <NavigationRow
            icon="shield"
            title={t('Administration')}
            subtitle={t(
              identity.role === 'super_admin' && identity.office !== undefined
                ? 'Club administration'
                : 'Review membership applications',
            )}
            onPress={() =>
              go(
                identity.role === 'super_admin' && identity.office !== undefined
                  ? '/club-admin'
                  : '/administration',
              )
            }
          />
        )}
      {identity?.member && identity.profile.status === 'active' && (
        <>
          {identity.role === 'super_admin' && (
            <>
              <NavigationRow
                icon="calendar"
                title={t('New event')}
                onPress={() => go('/event-editor')}
              />
              <NavigationRow
                icon="calendar"
                title={t('Manage events')}
                onPress={() => go('/events')}
              />
            </>
          )}
          <NavigationRow
            icon="announcement"
            title={t('Announcements')}
            onPress={() => go('/announcements')}
          />
          <NavigationRow
            icon="bell"
            title={t('Notifications')}
            subtitle={t('Homework reminders')}
            onPress={() => go('/notifications')}
          />
          <NavigationRow
            icon="book"
            title={t('Resources')}
            onPress={() => go('/resources')}
          />
          <NavigationRow
            icon="announcement"
            title={t('Polls & surveys')}
            onPress={() =>
              go({ pathname: '/club-tools', params: { section: 'polls' } })
            }
          />
          <NavigationRow
            icon="book"
            title={t('Committee tasks')}
            onPress={() =>
              go({ pathname: '/club-tools', params: { section: 'tasks' } })
            }
          />
          <NavigationRow
            icon="calendar"
            title={t('Points & badges')}
            onPress={() =>
              go({ pathname: '/club-tools', params: { section: 'rewards' } })
            }
          />
        </>
      )}
      <NavigationRow
        icon="settings"
        title={t('Settings')}
        onPress={() => go('/settings')}
      />
    </>
  );
}
