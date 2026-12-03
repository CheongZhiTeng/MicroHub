import { useSearch } from '../query/use-search';
import { useLanguage } from '../../locales/provider';
import { router, useFocusEffect } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { Access } from '../access';
import { useListPositions } from './unsaved';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Body,
  Button,
  Card,
  CreationActions,
  Field,
  NavigationRow,
  Screen,
} from '../../components/ui';
import { type Identity } from '../identity';
import { useHomework, useAssignmentList, pageSize } from './api';
import { ClassScope } from '../class-scope';
import { Choices, FetchState, Paging } from './controls';

export function AssignmentListScreen({
  submissions = false,
}: {
  submissions?: boolean;
}) {
  const { t } = useLanguage();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  return (
    <Screen
      title={t(submissions ? 'My submissions' : 'Assignments')}
      size={submissions ? 'data' : 'reading'}
      scrollRef={scroll}
      onScroll={(event) => {
        offset.current = event.nativeEvent.contentOffset.y;
      }}
    >
      <Access
        member
        signInParams={submissions ? { next: 'submissions' } : undefined}
      >
        {(identity) => (
          <AssignmentList
            key={identity.profile.id + identity.role}
            identity={identity}
            submissions={submissions}
            scroll={scroll}
            offset={offset}
          />
        )}
      </Access>
    </Screen>
  );
}

function AssignmentList({
  identity,
  submissions = false,
  scroll,
  offset,
}: {
  identity: Identity;
  submissions?: boolean;
  scroll: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  offset: React.RefObject<number>;
}) {
  const { t, dueLabel } = useLanguage();
  const scopes = useHomework('hw_scopes');
  const positions = useListPositions();
  const key = [
    identity.profile.id,
    identity.role,
    submissions ? 'history' : 'assignments',
  ].join(':');
  const initial = positions?.get(key);
  const [staff, setStaff] = useState(
    initial?.staff ?? (!submissions && identity.role !== 'member'),
  );
  const [filter, setFilter] = useState(
    initial?.filter ?? (submissions ? 'submitted' : staff ? 'all' : 'todo'),
  );
  const [page, setPage] = useState(initial?.page ?? 0);
  const searchField = useSearch(initial?.search ?? '', setPage);
  const search = searchField.search;
  const [scope, setScope] = useState(initial?.scope ?? 'all');
  const restore = useRef<number | undefined>(undefined);
  const frame = useRef<number | undefined>(undefined);
  const restoreScroll = useCallback(() => {
    if (restore.current === undefined) return;
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      if (restore.current !== undefined && scroll.current) {
        scroll.current.scrollTo({ y: restore.current, animated: false });
        restore.current = undefined;
      }
    });
  }, [scroll]);
  useFocusEffect(
    useCallback(() => {
      restore.current = positions?.get(key)?.offset;
      positions?.delete(key);
      return () => {
        if (frame.current !== undefined) cancelAnimationFrame(frame.current);
      };
    }, [key, positions]),
  );
  const rows = useAssignmentList({
    p_scope: scope,
    p_staff: staff,
    p_filter: filter,
    p_search: search.trim(),
    p_page: page,
  });
  useEffect(() => {
    if (rows.data?.length) restoreScroll();
  }, [rows.data, restoreScroll]);
  // A refreshed page may lose its last to-do while the detail screen is open.
  if (page > 0 && !rows.updating && !rows.error && rows.data?.length === 0)
    setPage(page - 1);
  const change = (filter: string) => {
    setFilter(filter);
    setPage(0);
  };
  function next(row: NonNullable<typeof rows.data>[number]) {
    if (staff)
      return row.pending
        ? t('Awaiting review') + ' · ' + row.pending
        : t('Manage assignment');
    if (row.modification === 'Revision requested' && !row.blocked)
      return t('Revise and resubmit');
    if (row.grading === 'Returned') return t('View feedback');
    if (row.latest || row.submission === 'Submitted') return t('View receipt');
    if (
      row.blocked ||
      row.detached ||
      row.submission === 'Excused' ||
      row.lifecycle !== 'published'
    )
      return t('View details');
    return t(
      row.draft_revision || row.submission === 'Draft'
        ? 'Continue draft'
        : 'Submit homework',
    );
  }
  return (
    <>
      <Card>
        {!submissions &&
          (identity.role !== 'member' || !!scopes.data?.length) && (
            <Choices
              items={[
                ['staff', t('Manage assignments')],
                ['mine', t('My assignments')],
              ]}
              value={staff ? 'staff' : 'mine'}
              onChange={(value) => {
                setStaff(value === 'staff');
                change(value === 'staff' ? 'all' : 'todo');
              }}
            />
          )}
        {staff && (
          <CreationActions>
            <Button
              title={t('Create assignment')}
              icon="homework"
              onPress={() =>
                router.push({
                  pathname: '/assignment-editor',
                  params: { scope },
                })
              }
            />
          </CreationActions>
        )}
        <ClassScope
          value={scope}
          change={(s) => {
            setScope(s);
            setPage(0);
          }}
          groups={identity.role === 'super_admin' ? scopes.data : []}
        />
        <Field
          label={t('Search assignments')}
          value={searchField.input}
          maxLength={160}
          onSubmitEditing={searchField.submit}
          onChangeText={searchField.change}
        />
        <Choices
          items={
            staff
              ? [
                  ['all', t('All')],
                  ['draft', t('Drafts')],
                  ['published', t('Published')],
                  ['closed', t('Closed assignments')],
                  ['archived', t('Archived assignments')],
                ]
              : submissions
                ? [
                    ['submitted', t('Submitted')],
                    ['returned', t('Returned')],
                  ]
                : [
                    ['todo', t('To do')],
                    ['archived', t('Archived assignments')],
                    ['all', t('All')],
                    ['submitted', t('Submitted')],
                    ['returned', t('Returned')],
                  ]
          }
          value={filter}
          onChange={change}
        />
        <Button
          title={t('Refresh assignments')}
          onPress={rows.refresh}
          variant="ghost"
        />
      </Card>
      {rows.data === undefined ? (
        <FetchState error={rows.error} retry={rows.refresh} />
      ) : (
        <View onLayout={restoreScroll} style={{ gap: 16 }}>
          {rows.error && <FetchState error={rows.error} retry={rows.refresh} />}
          {rows.updating && <Body>{t('Updating…')}</Body>}
          {rows.data.length === 0 && (
            <Card>
              <Body>
                {search || page > 0
                  ? t('No assignments match your search.')
                  : filter === 'all'
                    ? t('No assignments yet.')
                    : filter === 'todo'
                      ? t('You have no assignments to do.')
                      : t('No assignments match this filter.')}
              </Body>
            </Card>
          )}
          {rows.data.slice(0, pageSize).map((row) => (
            <Card key={row.id}>
              <NavigationRow
                icon="homework"
                title={row.title}
                action={next(row)}
                subtitle={
                  (row.group_name ?? t('Big class')) +
                  ' · ' +
                  t('Due ') +
                  dueLabel(row.due_at) +
                  ' · ' +
                  (staff
                    ? t(row.lifecycle)
                    : [
                        row.submission,
                        row.late && 'Late',
                        row.grading,
                        row.modification,
                      ]
                        .flatMap((value) => (value ? [t(value)] : []))
                        .join(' · ')) +
                  (row.blocked &&
                  (!row.latest ||
                    row.modification === 'Revision requested' ||
                    row.detached ||
                    row.submission === 'Excused')
                    ? ' · ' + t(row.blocked)
                    : '')
                }
                onPress={() => {
                  positions?.set(key, {
                    staff,
                    filter,
                    search,
                    page,
                    scope,
                    offset: offset.current,
                  });
                  router.push({
                    pathname: '/assignment',
                    params: {
                      id: row.id,
                      mode: staff
                        ? row.pending
                          ? 'queue'
                          : 'manage'
                        : row.latest &&
                            !(
                              row.modification === 'Revision requested' &&
                              !row.blocked
                            )
                          ? 'receipt'
                          : 'mine',
                    },
                  });
                }}
              />
            </Card>
          ))}
          <Paging page={page} count={rows.data.length} onChange={setPage} />
        </View>
      )}
      {!submissions && (
        <Button
          title={t('My submissions')}
          variant="secondary"
          onPress={() => router.push('/submissions')}
        />
      )}
      <Button
        title={t('Back to home')}
        variant="ghost"
        onPress={() => router.replace('/(tabs)')}
      />
    </>
  );
}
