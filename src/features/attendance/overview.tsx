import {
  returnToSource,
  useRouteParams,
  useUpdateListParams,
} from '../../navigation/history';
import { useCallback, useState } from 'react';
import { router } from 'expo-router';
import { useLanguage } from '../../locales/provider';
import {
  Badge,
  Body,
  Button,
  Card,
  CreationActions,
  Heading,
  NavigationRow,
  RowList,
  ListItem,
} from '../../components/ui';
import { Choices, FetchState, Paging } from '../homework/controls';
import { attendance, markLabel, useAttendanceRead } from './api';

export function AttendanceHome() {
  const { t } = useLanguage();
  const result = useAttendanceRead(
    useCallback(() => attendance('attendance_list'), []),
    30000,
  );
  if (result.error) return <Body>{t(result.error)}</Body>;
  if (!result.data) return <Body>{t('Loading…')}</Body>;
  return (
    <Body>
      {result.data.length
        ? t('Open now') + ' · ' + result.data[0]!.title
        : t('No check-in open.')}
    </Body>
  );
}
function PlainRows({ children }: React.PropsWithChildren) {
  return children;
}

export function AttendanceOverview({ teach }: { teach: boolean }) {
  const { t, dueLabel } = useLanguage();
  const [legacyHistory, setHistory] = useState(false);
  const [legacyPage, setLegacyPage] = useState(0);
  const classic = process.env.EXPO_PUBLIC_ATTENDANCE_V2 === '1';
  const params = useRouteParams('attendance');
  const update = useUpdateListParams('attendance');
  const history = classic ? legacyHistory : params.view === 'past';
  const page = classic ? legacyPage : Number(params.page ?? 0);
  const setPage = (value: number) =>
    classic ? setLegacyPage(value) : update({ page: String(value) });
  const Rows = classic ? PlainRows : RowList;
  const SessionRow = classic ? Card : ListItem;
  const scopes = useAttendanceRead(
    useCallback(
      () => (teach ? attendance('attendance_scopes') : Promise.resolve([])),
      [teach],
    ),
  );
  const result = useAttendanceRead(
    useCallback(
      () => attendance('attendance_list', { p_history: history, p_page: page }),
      [history, page],
    ),
    history ? 0 : 10000,
  );
  const stats = useAttendanceRead(
    useCallback(() => attendance('attendance_summary'), []),
    30000,
  );
  return (
    <>
      <Card>
        {teach && (classic || Boolean(scopes.data?.length)) && (
          <CreationActions>
            <Button
              title={t('New attendance session')}
              icon="attendance"
              onPress={() => router.push('/attendance-new')}
            />
          </CreationActions>
        )}
        <Choices
          items={[
            ['now', t('Open now')],
            ['past', t('Session history')],
          ]}
          value={history ? 'past' : 'now'}
          onChange={(s) => {
            if (classic) {
              setHistory(s === 'past');
              setLegacyPage(0);
            } else update({ view: s, page: '0' });
          }}
        />
      </Card>
      {teach && !classic && scopes.error && (
        <FetchState error={scopes.error} retry={scopes.refresh} />
      )}
      {history && !teach && stats.error && (
        <FetchState error={stats.error} retry={stats.refresh} />
      )}
      {history && !teach && stats.data && (
        <Card>
          <Heading>{t('My attendance rate')}</Heading>
          <Body>
            {stats.data.total
              ? Math.round((100 * stats.data.attended) / stats.data.total) +
                '% · ' +
                stats.data.attended +
                ' / ' +
                stats.data.total
              : t('No completed sessions yet.')}
          </Body>
          <Body>
            {t('Late arrivals')} · {stats.data.late}
          </Body>
        </Card>
      )}
      {!result.data ? (
        <FetchState error={result.error} retry={result.refresh} />
      ) : (
        <>
          {!result.data.length && (
            <Card>
              <Body>
                {t(
                  history ? 'No completed sessions yet.' : 'No check-in open.',
                )}
              </Body>
            </Card>
          )}
          {result.data.length > 0 && (
            <Rows>
              {result.data.slice(0, 20).map((s) => (
                <SessionRow key={s.id}>
                  <Badge label={s.group_name ?? t('Big class')} />
                  {s.personal && <Badge label={t(markLabel(s.personal))} />}
                  <NavigationRow
                    icon="attendance"
                    title={s.title}
                    subtitle={
                      t(history ? 'Check-in ended' : 'Check-in ends') +
                      ' · ' +
                      dueLabel(s.ends)
                    }
                    onPress={() =>
                      router.push({
                        pathname: '/attendance-session',
                        params: { id: s.id },
                      })
                    }
                  />
                </SessionRow>
              ))}
            </Rows>
          )}
          <Paging page={page} count={result.data.length} onChange={setPage} />
        </>
      )}
      <Button
        title={t('Refresh')}
        variant="ghost"
        onPress={() => {
          void result.refresh();
          void stats.refresh();
        }}
      />
      <Button
        title={t('Back to home')}
        variant="ghost"
        onPress={() => returnToSource('attendance')}
      />
    </>
  );
}
