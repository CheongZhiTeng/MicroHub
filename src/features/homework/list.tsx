import {
  returnToSource,
  useUpdateListParams,
  useRouteParams,
} from '../../navigation/history';
import { routeHref } from '../../navigation/routes';
import { useSearch } from '../query/use-search';
import { useLanguage } from '../../locales/provider';
import { router, useFocusEffect, useRoute } from 'expo-router';
import { Platform, ScrollView, View } from 'react-native';
import { Access } from '../access';
import { useListPositions } from './unsaved';
import { useCallback, useEffect, useRef } from 'react';
import {
  Body,
  Button,
  Card,
  CreationActions,
  Field,
  NavigationRow,
  Screen,
  ListItem,
  RowList,
  Toolbar,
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
      layout="list"
      title={t(submissions ? 'My submissions' : 'Assignments')}
      size={submissions ? 'data' : 'reading'}
      scrollRef={scroll}
      onScroll={(event) => {
        offset.current = event.nativeEvent.contentOffset.y;
      }}
    >
      <Access route={submissions ? 'submissions' : 'homework'}>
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
  const route = submissions ? 'submissions' : 'homework';
  const params = useRouteParams(route);
  const update = useUpdateListParams(route);
  const scopes = useHomework('hw_scopes');
  const positions = useListPositions();
  const routeKey = useRoute().key;
  const mayManage =
    !submissions &&
    (identity.role !== 'member' || Boolean(scopes.data?.length));
  const staff =
    mayManage &&
    (params.view ? params.view === 'staff' : identity.role !== 'member');
  const filter =
    params.filter ?? (submissions ? 'submitted' : staff ? 'all' : 'todo');
  const page = Number(params.page ?? 0);
  const scope = params.scope ?? 'all';
  const key = JSON.stringify([routeKey, scope, staff]);
  const initial = positions?.get(key);

  const setPage = useCallback(
    (value: number) => {
      update({ page: String(value) });
    },
    [update],
  );
  const searchField = useSearch(initial?.search ?? '', setPage);
  const search = searchField.search;
  const restore =
    useRef<ReturnType<NonNullable<typeof positions>['get']>>(undefined);
  const frame = useRef<number | undefined>(undefined);
  const rowId = useCallback(
    (id: string) => 'assignment-' + routeKey + '-' + id,
    [routeKey],
  );
  const restoreScroll = useCallback(() => {
    if (restore.current === undefined) return;
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      if (restore.current !== undefined && scroll.current) {
        scroll.current.scrollTo({ y: restore.current.offset, animated: false });
        if (Platform.OS === 'web')
          document
            .getElementById(rowId(restore.current.row))
            ?.focus({ preventScroll: true });
        restore.current = undefined;
      }
    });
  }, [scroll, rowId]);
  useFocusEffect(
    useCallback(() => {
      restore.current = positions?.get(key);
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
  useEffect(() => {
    if (page > 0 && !rows.updating && !rows.error && rows.data?.length === 0)
      setPage(page - 1);
  }, [page, rows.updating, rows.error, rows.data, setPage]);
  const compactRows = process.env.EXPO_PUBLIC_ASSIGNMENT_LIST_V2 !== '1';
  const Rows = compactRows ? RowList : View;
  const Row = compactRows ? ListItem : Card;
  const change = (filter: string) => update({ filter, page: '0' });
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
                const params = {
                  view: value,
                  filter: value === 'staff' ? 'all' : 'todo',
                  page: '0',
                };
                router.push(routeHref(route, { scope, ...params }));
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
            update({ scope: s, page: '0' });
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
        <Toolbar label={t('Assignment actions')}>
          <Button
            title={t('Refresh assignments')}
            onPress={rows.refresh}
            variant="ghost"
          />
        </Toolbar>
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
          {rows.data.length > 0 && (
            <Rows>
              {rows.data.slice(0, pageSize).map((row) => (
                <Row key={row.id}>
                  <NavigationRow
                    nativeID={rowId(row.id)}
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
                        search,
                        offset: offset.current,
                        row: row.id,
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
                </Row>
              ))}
            </Rows>
          )}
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
        title={t(submissions ? 'Back to assignments' : 'Back to home')}
        variant="ghost"
        onPress={() => returnToSource(route)}
      />
    </>
  );
}
