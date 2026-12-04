import { useCallback, useState } from 'react';
import { Clipboard, Platform, Text } from 'react-native';
import { ConfirmDialog } from '../../../components/confirm-dialog';
import { Body, Button, Card, Heading } from '../../../components/ui';
import { useLanguage } from '../../../locales/provider';
import { useTheme } from '../../../theme/provider';
import { useHomeworkAction } from '../../homework/api';
import { Choices, FetchState, Messages, Paging } from '../../homework/controls';
import { matchingFeedPage } from '../../community-pages';
import { useFocusedQuery } from '../../focused-query';

import { clubLabel, clubRpc, type Invite } from './data';
export function Invites({
  initial,
  legacy,
}: {
  initial: string;
  legacy: boolean;
}) {
  const { theme } = useTheme();
  const [revoking, setRevoking] = useState<Invite | null>(null);
  const { t, dueLabel } = useLanguage(),
    [page, setPage] = useState(0),
    [code, setCode] = useState(''),
    [issue, setIssue] = useState(false);
  const [filter, setFilter] = useState(initial);
  const q = useFocusedQuery(
    useCallback(
      (signal: AbortSignal) => {
        const read = (p_page: number) =>
          clubRpc<Invite[]>(
            'club_admin_panel',
            {
              p_tab: 'invites',
              p_filter: filter === 'available' ? filter : '',
              p_page,
            },
            signal,
          );
        return filter && filter !== 'available'
          ? matchingFeedPage(page, read, (row) => row.state === filter, signal)
          : read(page);
      },
      [filter, page],
    ),
  );
  const act = useHomeworkAction();
  return (
    <>
      {!legacy && (
        <Choices
          items={['', 'available', 'used', 'expired', 'revoked'].map(
            (state) => [state, t(state ? clubLabel(state) : 'All invitations')],
          )}
          value={filter}
          onChange={(state) => {
            setFilter(state);
            setPage(0);
          }}
        />
      )}
      <Button
        title={t('New invitation')}
        onPress={() => {
          setCode('');
          setIssue(true);
        }}
      />
      <ConfirmDialog
        visible={!!revoking}
        title={t('Revoke invitation')}
        message={
          t('This invitation can no longer be used to join.') +
          ' · ' +
          (revoking?.id.slice(0, 8) ?? '')
        }
        busy={act.busy}
        onCancel={() => setRevoking(null)}
        confirmTitle={t('Revoke invitation')}
        onConfirm={() =>
          void act.run(async () => {
            if (!revoking) return;
            await clubRpc('club_invite_revoke', { p_id: revoking.id });
            setRevoking(null);
            if (page > 0 && q.data?.length === 1 && filter === 'available')
              setPage(page - 1);
            else await q.refresh();
          })
        }
      >
        <Messages action={act} />
      </ConfirmDialog>
      <ConfirmDialog
        visible={issue}
        danger={false}
        title={t('New invitation')}
        message={t('One use. Valid for seven days.')}
        confirmTitle={t(code ? 'Done' : 'Generate code')}
        busy={act.busy}
        onCancel={() => {
          setIssue(false);
          setCode('');
        }}
        onConfirm={() => {
          if (code) {
            setIssue(false);
            setCode('');
            return;
          }
          void act.run(async () => {
            setCode(await clubRpc<string>('club_invite_issue'));
            await q.refresh();
          });
        }}
      >
        {!!code && (
          <>
            <Text
              selectable
              style={{
                color: theme.color.primaryDark,
                fontSize: theme.type.heading,
              }}
            >
              {code}
            </Text>
            <Button
              title={t('Copy code')}
              onPress={() =>
                void act.run(async () => {
                  if (Platform.OS === 'web')
                    await navigator.clipboard.writeText(code);
                  else Clipboard.setString(code);
                  return 'Copied';
                })
              }
            />
          </>
        )}
        <Messages action={act} />
      </ConfirmDialog>
      {!q.data ? (
        <FetchState error={q.error} retry={q.refresh} />
      ) : (
        <>
          {!q.data.length && <Body>{t('No matching invitations.')}</Body>}
          {q.data.slice(0, 20).map((x) => (
            <Card key={x.id}>
              <Heading>
                {t(clubLabel(x.state))} · {x.id.slice(0, 8)}
              </Heading>
              <Body>
                {t('Expires')} · {dueLabel(x.expires)}
              </Body>
              {x.state === 'available' && (
                <Button
                  title={t('Revoke invitation')}
                  busy={act.busy}
                  onPress={() => setRevoking(x)}
                />
              )}
            </Card>
          ))}
          <Paging page={page} count={q.data.length} onChange={setPage} />
        </>
      )}
      <Messages action={act} />
    </>
  );
}
