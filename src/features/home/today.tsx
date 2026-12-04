import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  Card,
  Body,
  Heading,
  NavigationRow,
  RowList,
  ListItem,
} from '../../components/ui';
import { MonthCalendar } from '../../components/month-calendar';
import { routeHref } from '../../navigation/routes';
import { useLanguage } from '../../locales/provider';
import { client } from '../../lib/supabase';
import type { Identity } from '../identity';
import { ClassScope, useEvents } from '../class-scope';
import { useAnnouncements } from '../announcements';
import { attendance, useAttendanceRead } from '../attendance/api';
import { useToolBoard } from '../club-tools/api';
import { useAssignmentList, useHomework } from '../homework/api';
import { FetchState } from '../homework/controls';
import { useFocusedQuery } from '../focused-query';
import {
  homeworkAction,
  taskAction,
  orderActions,
  type HomeAction,
} from './actions';

const maxPreview = 4;

function Queue({
  title,
  rows,
  empty,
  error,
  retry,
  updating,
  children,
}: {
  title: string;
  rows?: HomeAction[];
  empty: string;
  error?: string;
  updating?: boolean;
  retry: () => void;
  children?: React.ReactNode;
}) {
  const { t, dueLabel } = useLanguage();
  return (
    <Card>
      <Heading>{t(title)}</Heading>
      {error || !rows ? <FetchState error={error} retry={retry} /> : null}
      {updating && rows && <Body>{t('Updating…')}</Body>}
      {rows?.length ? (
        <RowList>
          {rows.slice(0, maxPreview).map((row) => (
            <ListItem key={row.key}>
              <NavigationRow
                title={row.title}
                action={t(row.label)}
                icon={row.icon}
                subtitle={[row.group, dueLabel(row.at)]
                  .filter(Boolean)
                  .join(' · ')}
                href={row.href}
              />
            </ListItem>
          ))}
        </RowList>
      ) : rows && !error ? (
        <Body>{t(empty)}</Body>
      ) : null}
      {children}
    </Card>
  );
}

function useAssignments(scope: string, staff: boolean, filter: string) {
  return useAssignmentList({
    p_scope: scope,
    p_staff: staff,
    p_filter: filter,
    p_search: '',
    p_page: 0,
  });
}

function Teaching({ scope }: { scope: string }) {
  const staff = useAssignments(scope, true, 'all');
  const { t } = useLanguage();
  const rows = staff.data?.map((row) => homeworkAction(row, 'staff'));
  const ordered = rows && [
    ...orderActions(rows.filter((row) => row.href.params.mode === 'queue')),
    ...orderActions(rows.filter((row) => row.href.params.mode !== 'queue')),
  ];
  return (
    <Queue
      title="Teaching work"
      rows={ordered}
      error={staff.error}
      retry={staff.refresh}
      updating={staff.updating}
      empty="No teaching assignments in this scope."
    >
      <NavigationRow
        title={t('Manage assignments')}
        icon="homework"
        href={routeHref('homework', { scope, view: 'staff' })}
      />
    </Queue>
  );
}

function Reviews() {
  const { t } = useLanguage();
  const applications = useFocusedQuery(
    useCallback(async (signal: AbortSignal) => {
      const { data, error } = await client()
        .from('membership_applications')
        .select('id')
        .eq('status', 'pending')
        .limit(1)
        .abortSignal(signal);
      if (error) throw error;
      return Boolean(data?.length);
    }, []),
  );
  return (
    <Card>
      <Heading>{t('Membership review')}</Heading>
      {applications.data === undefined ? (
        <FetchState error={applications.error} retry={applications.refresh} />
      ) : (
        <Body>
          {t(
            applications.data
              ? 'Applications are waiting for review.'
              : 'No pending membership applications.',
          )}
        </Body>
      )}
      <NavigationRow
        icon="shield"
        title={t('Review membership applications')}
        onPress={() => router.push('/administration')}
      />
    </Card>
  );
}

function ClubActions() {
  const { t } = useLanguage();
  const tasks = useToolBoard('tasks');
  const checkIn = useAttendanceRead(
    useCallback(() => attendance('attendance_list'), []),
    30000,
  );
  const myTasks = tasks.data?.items
    .slice(0, 20)
    .filter((item) => item.mine && !item.completed_at && !item.cancelled);
  const checkIns = checkIn.data
    ?.filter((item) => item.personal === 'Waiting')
    .map((item): HomeAction => ({
      key: 'check-in' + item.id,
      title: item.title,
      icon: 'attendance',
      label: 'Check in',
      at: item.ends,
      group: item.group_name,
      href: routeHref('attendance-session', { id: item.id }),
    }));
  return (
    <>
      <Queue
        title="Attendance check-in"
        rows={checkIns && orderActions(checkIns)}
        error={checkIn.error}
        retry={checkIn.refresh}
        empty="No check-in open."
      >
        <NavigationRow
          icon="attendance"
          title={t('Attendance')}
          href={routeHref('attendance')}
        />
      </Queue>
      <Queue
        title="Committee tasks"
        rows={myTasks && orderActions(myTasks.map(taskAction))}
        error={tasks.error}
        retry={tasks.refresh}
        empty="No open personal tasks in this preview."
      >
        <NavigationRow
          icon="book"
          title={t('Committee tasks')}
          href={routeHref('club-tools', { section: 'tasks' })}
        />
      </Queue>
      {tasks.data?.manage && (
        <Card>
          <Heading>{t('Committee management')}</Heading>
          <NavigationRow
            icon="book"
            title={t('Manage committee tasks')}
            href={routeHref('club-tools', { section: 'tasks' })}
          />
          <NavigationRow
            icon="announcement"
            title={t('Polls & surveys')}
            href={routeHref('club-tools', { section: 'polls' })}
          />
        </Card>
      )}
    </>
  );
}

export function Today({ identity }: { identity: Identity }) {
  const { t, dueLabel } = useLanguage();
  const [scope, setScope] = useState('all');
  const groups = useHomework('hw_scopes');
  const todo = useAssignments(scope, false, 'todo');
  const returned = useAssignments(scope, false, 'returned');
  const announcements = useAnnouncements(0, true, scope);
  const events = useEvents(scope);
  const upcoming = events.data?.filter((event) => !event.cancelled).slice(0, 3);
  const canTeach = identity.role !== 'member' || !!groups.data?.length;
  return (
    <>
      <ClassScope
        value={scope}
        change={setScope}
        groups={identity.role === 'super_admin' ? groups.data : []}
      />
      <Queue
        title="My actions"
        rows={
          todo.data &&
          orderActions(todo.data.map((row) => homeworkAction(row, 'todo')))
        }
        error={todo.error}
        retry={todo.refresh}
        updating={todo.updating}
        empty="No assignments to work on in this scope."
      >
        <NavigationRow
          icon="homework"
          title={t('Assignment workspace')}
          href={routeHref('homework', { scope, view: 'mine' })}
        />
      </Queue>
      {canTeach && <Teaching scope={scope} />}
      {identity.role !== 'member' && <Reviews />}
      {identity.role === 'member' && groups.error && (
        <FetchState error={groups.error} retry={groups.refresh} />
      )}
      <Queue
        title="Returned feedback"
        rows={returned.data?.map((row) => homeworkAction(row, 'returned'))}
        error={returned.error}
        retry={returned.refresh}
        updating={returned.updating}
        empty="No returned feedback in this scope."
      />
      <ClubActions />
      <Card>
        <Heading>{t('Announcements')}</Heading>
        {!announcements.data ? (
          <FetchState
            error={announcements.error}
            retry={announcements.refresh}
          />
        ) : announcements.data.items.length ? (
          announcements.data.items.map((item) => (
            <NavigationRow
              key={item.id}
              icon="announcement"
              title={item.title}
              href={routeHref('announcements', { id: item.id, scope })}
            />
          ))
        ) : (
          <Body>{t('No announcements yet.')}</Body>
        )}
        <NavigationRow
          icon="announcement"
          title={t('Club announcements')}
          href={routeHref('announcements', { scope })}
        />
      </Card>
      <Card>
        <Heading>{t('Upcoming agenda')}</Heading>
        {!events.data ? (
          <FetchState error={events.error} retry={events.refresh} />
        ) : upcoming?.length ? (
          upcoming.map((event) => (
            <Body key={event.id}>
              {event.title} · {dueLabel(event.starts_at)}
            </Body>
          ))
        ) : (
          <Body>{t('No upcoming events.')}</Body>
        )}
        <NavigationRow
          icon="book"
          title={t('Resources')}
          href={routeHref('resources')}
        />
        <NavigationRow
          icon="calendar"
          title={t('Your club calendar')}
          href={routeHref('events', { scope })}
        />
      </Card>
      <MonthCalendar scope={scope} />
    </>
  );
}
