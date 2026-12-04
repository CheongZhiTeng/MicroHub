import {
  returnToSource,
  useRouteParams,
  useUpdateListParams,
} from '../src/navigation/history';
import { EventAttendanceButton } from '../src/features/attendance/event-button';
import { useState } from 'react';
import { router } from 'expo-router';
import { Access } from '../src/features/access';
import {
  ClassScope,
  useEvent,
  useEvents,
  type ClassEvent,
} from '../src/features/class-scope';

import { useLanguage } from '../src/locales/provider';
import {
  Button,
  Card,
  CreationActions,
  Body,
  SectionTitle,
  NavigationRow,
  Field,
  Screen,
  Notice,
  Badge,
} from '../src/components/ui';
import { useHomework } from '../src/features/homework/api';
import { Paging, FetchState } from '../src/features/homework/controls';

const classic = process.env.EXPO_PUBLIC_COMMUNITY_CONTENT_V2 === '1';

function Calendar({ teach }: { teach: boolean }) {
  const { t, dueLabel } = useLanguage();
  const params = useRouteParams('events');
  const scope = params.scope ?? 'all';
  const update = useUpdateListParams('events');
  const page = Number(params.page ?? 0);
  const [day, setDay] = useState(params.day ?? '');
  const setPage = (value: number) => update({ page: String(value) });
  const events = useEvents(scope, day, page),
    groups = useHomework('hw_scopes');
  return (
    <>
      <Card>
        {teach && (
          <CreationActions>
            <Button
              title={t('New event')}
              onPress={() =>
                router.push({
                  pathname: '/event-editor',
                  params: {
                    scope,
                    ...(day && params.day === day ? { mode: day } : {}),
                  },
                })
              }
            />
          </CreationActions>
        )}
        <ClassScope
          value={scope}
          change={(scope) => update({ scope, page: '0' })}
          groups={teach ? groups.data : []}
        />

        <Field
          label={t('Event date (MYT)')}
          hint={t('YYYY-MM-DD · Leave blank for upcoming events.')}
          value={day}
          onChangeText={(s) => {
            setDay(s);
            if (!s) update({ day: undefined, page: '0' });
            else if (/^\d{4}-\d{2}-\d{2}$/.test(s))
              update({ day: s, page: '0' });
            else setPage(0);
          }}
        />
      </Card>
      {!events.data ? (
        <FetchState error={events.error} retry={events.refresh} />
      ) : (
        <>
          {!events.data.length && (
            <Card>
              <Body>{t('No events in this view.')}</Body>
            </Card>
          )}
          {events.data.slice(0, 20).map((e) =>
            classic ? (
              <EventCard key={e.id} e={e} teach={teach} />
            ) : (
              <Card key={e.id}>
                <NavigationRow
                  icon="calendar"
                  title={e.title}
                  subtitle={
                    dueLabel(e.starts_at) +
                    ' · ' +
                    (e.cancelled
                      ? t('Cancelled')
                      : (e.group_name ?? t('Big class')))
                  }
                  href={{
                    pathname: '/events',
                    params: { id: e.id, scope, day: eventDay(e) },
                  }}
                />
              </Card>
            ),
          )}
          <Paging page={page} count={events.data.length} onChange={setPage} />
        </>
      )}
      <Button title={t('Refresh')} variant="ghost" onPress={events.refresh} />
    </>
  );
}
function eventDay(event: ClassEvent) {
  return new Date(Date.parse(event.starts_at) + 8 * 3600000)
    .toISOString()
    .slice(0, 10);
}
function EventCard({ e, teach }: { e: ClassEvent; teach: boolean }) {
  const { t, dueLabel } = useLanguage();
  return (
    <Card>
      <SectionTitle icon="calendar">{e.title}</SectionTitle>
      <Badge label={e.group_name ?? t('Big class')} />
      {e.cancelled && <Notice text={t('Cancelled')} />}
      <Body>
        {dueLabel(e.starts_at)} – {dueLabel(e.ends_at)}
      </Body>
      {!!e.location && (
        <Body>
          {t('Location')} · {e.location}
        </Body>
      )}
      {!!e.description && <Body>{e.description}</Body>}
      <EventAttendanceButton event={e} />
      {teach && !e.cancelled && (
        <Button
          title={t('Edit event')}
          onPress={() =>
            router.push({
              pathname: '/event-editor',
              params: {
                id: e.id,
                mode: new Date(Date.parse(e.starts_at) + 8 * 3600000)
                  .toISOString()
                  .slice(0, 10),
              },
            })
          }
        />
      )}
    </Card>
  );
}
function Detail({
  id,
  scope,
  day,
  teach,
}: {
  id: string;
  scope: string;
  day?: string;
  teach: boolean;
}) {
  const { t } = useLanguage();
  const result = useEvent(id, scope, day);
  if (result.data === undefined)
    return <FetchState error={result.error} retry={result.refresh} />;
  return result.data ? (
    <EventCard e={result.data} teach={teach} />
  ) : (
    <Body>{t('Event unavailable.')}</Body>
  );
}
export default function Events() {
  const { t } = useLanguage();
  const { id, scope, day } = useRouteParams('events');
  return (
    <Screen layout={id ? 'detail' : 'list'} title={t('Club events')}>
      <Access route="events">
        {(user) =>
          id ? (
            <Detail
              key={user.profile.id + id}
              id={id}
              scope={scope ?? 'all'}
              day={day}
              teach={user.role === 'super_admin'}
            />
          ) : (
            <Calendar
              key={user.profile.id}
              teach={user.role === 'super_admin'}
            />
          )
        }
      </Access>
      <Button title={t('Back')} onPress={() => returnToSource('events')} />
    </Screen>
  );
}
