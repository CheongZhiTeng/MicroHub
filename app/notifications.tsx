import { useCallback, useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { Access } from '../src/features/access';
import { accountV2 } from '../src/features/account/layout';
import { matchingFeedPage } from '../src/features/community-pages';
import { useFocusedQuery } from '../src/features/focused-query';
import { homework, useHomeworkAction } from '../src/features/homework/api';
import {
  Choices,
  FetchState,
  Messages,
  Paging,
} from '../src/features/homework/controls';
import {
  Body,
  Button,
  Card,
  Heading,
  NavigationRow,
  Screen,
} from '../src/components/ui';
import { useLanguage } from '../src/locales/provider';
import {
  returnToSource,
  useRouteParams,
  useUpdateListParams,
} from '../src/navigation/history';
import { routeHref } from '../src/navigation/routes';
import { router } from 'expo-router';

const classic = accountV2('notifications');
const labels = {
  due: 'Deadline reminders',
  feedback: 'Returned feedback',
  grading: 'Grading reminders',
} as const;
const filters = {
  due: ['Overdue', 'Due soon'],
  feedback: ['Feedback returned', 'Revision requested'],
  grading: ['Awaiting review'],
} as const;

function Preferences({
  preferences,
  refresh,
}: {
  preferences: Record<keyof typeof labels, boolean>;
  refresh: () => Promise<void>;
}) {
  const { t } = useLanguage();
  const act = useHomeworkAction();
  return (
    <Card>
      <Heading>{t('Homework reminders')}</Heading>
      {(Object.keys(labels) as (keyof typeof labels)[]).map((key) => (
        <Button
          key={key}
          title={t(labels[key]) + ' · ' + t(preferences[key] ? 'On' : 'Off')}
          variant="secondary"
          busy={act.busy}
          onPress={() =>
            act.run(async () => {
              const next = { ...preferences, [key]: !preferences[key] };
              await homework('hw_preferences', {
                p_due: next.due,
                p_feedback: next.feedback,
                p_grading: next.grading,
              });
              await refresh();
              return 'Notification preferences saved.';
            })
          }
        />
      ))}
      <Messages action={act} />
    </Card>
  );
}

function Inbox({ preferencesOnly }: { preferencesOnly: boolean }) {
  const { t, dueLabel } = useLanguage();
  const params = useRouteParams('notifications');
  const update = useUpdateListParams('notifications');
  const page = preferencesOnly ? 0 : Number(params.page ?? 0);
  const filter =
    !classic && !preferencesOnly
      ? (params.filter as keyof typeof filters | undefined)
      : undefined;
  const inbox = useFocusedQuery(
    useCallback(
      async (signal: AbortSignal) => {
        const load = (p_page: number) =>
          homework('hw_inbox', { p_page }, signal);
        if (!filter) return load(page);
        const first = await load(0);
        const items = await matchingFeedPage(
          page,
          async (source) => (source === 0 ? first : await load(source)).items,
          (item) => filters[filter].some((kind) => item.kind === kind),
          signal,
        );
        return { ...first, items };
      },
      [filter, page],
    ),
  );
  const returnRow = useRef<string>(undefined);
  const hasItems = !!inbox.data?.items.length;
  useEffect(() => {
    if (Platform.OS !== 'web' || !returnRow.current || !hasItems) return;
    const frame = requestAnimationFrame(() => {
      if (returnRow.current)
        document.getElementById(returnRow.current)?.focus();
      returnRow.current = undefined;
    });
    return () => cancelAnimationFrame(frame);
  }, [hasItems]);
  if (!inbox.data)
    return <FetchState retry={inbox.refresh} error={inbox.error} />;
  const { preferences, items } = inbox.data;
  if (preferencesOnly)
    return <Preferences preferences={preferences} refresh={inbox.refresh} />;
  return (
    <>
      {!classic && (
        <Card>
          <NavigationRow
            icon="settings"
            title={t('Notification preferences')}
            href={routeHref('notifications', { view: 'preferences' })}
          />
          <Choices
            items={[
              ['all', t('All notifications')],
              ...(Object.keys(labels) as (keyof typeof labels)[]).map(
                (key) => [key, t(labels[key])] as const,
              ),
            ]}
            value={filter ?? 'all'}
            onChange={(value) =>
              update({ filter: value === 'all' ? undefined : value, page: '0' })
            }
          />
        </Card>
      )}
      <Card>
        <Heading>{t('Homework reminders')}</Heading>
        {items.slice(0, 20).map((item, index) => {
          const row = 'notification-' + item.id + '-' + index;
          return (
            <NavigationRow
              key={row}
              nativeID={row}
              icon="bell"
              title={item.title}
              subtitle={t(item.kind) + ' · ' + dueLabel(item.at_time)}
              onPress={() => {
                returnRow.current = row;
                router.push(
                  routeHref('assignment', { id: item.id, mode: item.mode }),
                );
              }}
            />
          );
        })}
        {!items.length && <Body>{t('No homework notifications.')}</Body>}
        <Paging
          page={page}
          count={items.length}
          onChange={(value) => update({ page: String(value) })}
        />
        <Button title={t('Refresh')} onPress={inbox.refresh} />
      </Card>
      {classic && (
        <Preferences preferences={preferences} refresh={inbox.refresh} />
      )}
    </>
  );
}

export default function Notifications() {
  const { t } = useLanguage();
  const { view } = useRouteParams('notifications');
  const preferencesOnly = !classic && view === 'preferences';
  return (
    <Screen
      layout={preferencesOnly ? 'settings' : 'list'}
      title={t(preferencesOnly ? 'Notification preferences' : 'Notifications')}
    >
      <Access route="notifications">
        {(user) => (
          <Inbox
            key={user.profile.id + preferencesOnly}
            preferencesOnly={preferencesOnly}
          />
        )}
      </Access>
      <Button
        title={t(preferencesOnly ? 'Back' : 'Back to home')}
        onPress={() =>
          returnToSource('notifications', preferencesOnly ? '/settings' : '/')
        }
      />
    </Screen>
  );
}
