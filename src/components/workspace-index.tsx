import { Access } from '../features/access';
import type { Identity } from '../features/identity';
import { useLanguage } from '../locales/provider';
import { returnToSource } from '../navigation/history';
import { routeHref, routes, type RouteId } from '../navigation/routes';
import { Button, Card, NavigationRow, Screen, SectionTitle } from './ui';
import type { ReactNode } from 'react';

type Item =
  RouteId | { id: RouteId; section?: string; view?: string; title: string };
const reviews = {
  id: 'administration',
  section: '',
  title: 'Administration',
} as const;
const groupMaintenance = {
  id: 'groups',
  view: 'manage',
  title: 'Group maintenance',
} as const;

function clubTool(section: string, title: string): Item {
  return { id: 'club-tools', section, title };
}

function IndexLinks({ items }: { items: readonly Item[] }) {
  const { t } = useLanguage();
  return items.map((item) => {
    const id = typeof item === 'string' ? item : item.id;
    const section = typeof item === 'string' ? undefined : item.section;
    const title = typeof item === 'string' ? routes[id].title : item.title;
    return (
      <NavigationRow
        key={id + (section ?? '')}
        icon={routes[id].icon}
        title={t(title)}
        href={routeHref(id, {
          section,
          view: typeof item === 'string' ? undefined : item.view,
        })}
      />
    );
  });
}

const learning = ['homework', 'submissions', 'resources'] as const;
const community = [
  'groups',
  'members',
  'announcements',
  'calendar',
  'events',
  clubTool('polls', 'Polls & surveys'),
  clubTool('tasks', 'Committee tasks'),
] as const;
const account = [
  'profile',
  'settings',
  clubTool('privacy', 'Privacy requests'),
] as const;

const activeMember = (user: Identity) =>
  user.member && user.profile.status === 'active';

export function CompatibilityIndex({ identity }: { identity: Identity }) {
  const { t } = useLanguage();
  const groups: { id: RouteId; items: readonly Item[] }[] = [];
  const member = activeMember(identity);
  if (member) {
    groups.push(
      { id: 'learning', items: ['learning', ...learning] },
      { id: 'attendance', items: ['attendance'] },
      { id: 'community', items: ['community', ...community] },
    );
    if (identity.role !== 'member')
      groups.push({
        id: 'management',
        items: [
          'management',
          reviews,
          ...(identity.role === 'super_admin' ? ['club-admin' as const] : []),
        ],
      });
    groups.push({ id: 'notifications', items: ['notifications'] });
  }
  groups.push({
    id: 'settings',
    items: member
      ? [...account, clubTool('rewards', 'Points & badges')]
      : account,
  });
  return groups.map(({ id, items }) => (
    <Card key={id}>
      <SectionTitle icon={routes[id].icon}>
        {t(id === 'settings' ? 'Account' : routes[id].title)}
      </SectionTitle>
      <IndexLinks items={items} />
    </Card>
  ));
}

export function WorkspaceIndex({
  id,
  children,
}: {
  id: 'learning' | 'community' | 'management' | 'calendar';
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <Screen
      layout={id === 'management' ? 'administration' : 'dashboard'}
      title={t(routes[id].title)}
    >
      <Access route={id}>
        {(identity) => (
          <>
            {id === 'calendar' && children}
            <Card>
              <IndexLinks
                items={
                  id === 'learning'
                    ? learning
                    : id === 'community'
                      ? community
                      : id === 'calendar'
                        ? ['events']
                        : identity.role === 'super_admin'
                          ? ['administration', 'club-admin', groupMaintenance]
                          : ['administration']
                }
              />
            </Card>
          </>
        )}
      </Access>
      <Button
        title={t('Back')}
        variant="ghost"
        onPress={() => returnToSource(id)}
      />
    </Screen>
  );
}
