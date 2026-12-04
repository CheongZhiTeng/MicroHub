import { useContentWidth } from '../src/components/layouts/layout-context';
import {
  returnToSource,
  useRouteParams,
  useUpdateListParams,
} from '../src/navigation/history';
import {
  hasBilingualNames,
  profileName,
  type ProfileNames,
} from '../src/lib/profile-name';
import { useLanguage } from '../src/locales/provider';
import { ConfirmDialog } from '../src/components/confirm-dialog';
import { useBusy } from '../src/features/busy';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Body,
  Button,
  Card,
  Heading,
  Loading,
  Notice,
  Screen,
  Badge,
  SectionTitle,
} from '../src/components/ui';
import { Paging } from '../src/features/homework/controls';
import { pageSize } from '../src/features/homework/api';
import { Access } from '../src/features/access';
import { client } from '../src/lib/supabase';
import { errorMessage } from '../src/lib/validation';
type Application = {
  id: string;
  created_at: string;
  profiles: ProfileNames & { student_id: string | null; class_name: string };
};
const classic = (process.env.EXPO_PUBLIC_ADMIN_V2_SECTIONS ?? '')
  .split(',')
  .includes('applications');
function Applications({ bilingual }: { bilingual: boolean }) {
  const { t, language, dayLabel } = useLanguage();
  const width = useContentWidth();
  const [decline, setDecline] = useState<string | null>(null);
  const [legacyPage, setLegacyPage] = useState(0);
  const [details, setDetails] = useState<string | null>(null);
  const params = useRouteParams('administration');
  const update = useUpdateListParams('administration');
  const page = classic ? legacyPage : Number(params.page ?? 0);
  const setPage = useCallback(
    (next: number) => {
      if (classic) setLegacyPage(next);
      else update({ page: String(next) });
    },
    [update],
  );
  const generation = useRef(0);
  const [rows, setRows] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const { busy, start, finish } = useBusy();
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    const requestId = ++generation.current;
    setLoading(true);
    setError('');
    try {
      const { data, error } = await client()
        .from('membership_applications')
        .select(
          `id,created_at,profiles!membership_applications_user_id_fkey(display_name,student_id,class_name${bilingual ? ',name_zh,name_en' : ''})`,
        )
        .eq('status', 'pending')
        .order('created_at')
        .order('id')
        .range(page * pageSize, (page + 1) * pageSize)
        .returns<Application[]>();
      if (error) throw error;
      if (requestId === generation.current) {
        if (!data?.length && page > 0) setPage(page - 1);
        setRows(data ?? []);
      }
    } catch (error) {
      if (requestId !== generation.current) return;
      setError(errorMessage(error));
      setRows([]);
    } finally {
      if (requestId === generation.current) setLoading(false);
    }
  }, [bilingual, page, setPage]);
  // Remote query loading state is synchronized with its network request.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const counter = generation;
    return () => {
      counter.current++;
    };
  }, [load]);
  const review = async (id: string, approve: boolean) => {
    if (!start()) return;
    setError('');
    try {
      const { error } = await client().rpc('review_membership', {
        p_application_id: id,
        p_approve: approve,
      });
      if (error) throw error;
      await load();
    } catch (error) {
      if (errorMessage(error) === 'Application already reviewed') {
        await load();
      }
      setError(errorMessage(error));
    } finally {
      finish();
    }
  };
  return (
    <>
      <ConfirmDialog
        visible={decline !== null}
        title={t('Decline application?')}
        message={t('The student can apply again after the waiting period.')}
        busy={busy}
        onCancel={() => setDecline(null)}
        onConfirm={() => {
          if (decline) void review(decline, false).then(() => setDecline(null));
        }}
      />
      {loading ? (
        <Loading />
      ) : (
        <>
          {Boolean(error) && <Notice error text={error} />}
          {rows.length === 0 && !error && (
            <Card>
              <SectionTitle icon="check">{t('All caught up')}</SectionTitle>
              <Body>{t('No applications are waiting for review.')}</Body>
            </Card>
          )}
          {rows.slice(0, pageSize).map((row) => (
            <Card
              key={row.id}
              style={
                width >= 840
                  ? {
                      flexDirection: 'row',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 24,
                    }
                  : undefined
              }
            >
              <Badge label={t('Awaiting review')} />
              <Heading>{profileName(row.profiles, language)}</Heading>
              {(classic || details === row.id) && (
                <Body>
                  {[row.profiles.student_id, row.profiles.class_name]
                    .filter(Boolean)
                    .join(' · ')}
                </Body>
              )}
              <Body>
                {t('Applied')} {dayLabel(row.created_at)}
              </Body>
              {!classic && (
                <Button
                  title={t(
                    details === row.id
                      ? 'Hide application details'
                      : 'View application details',
                  )}
                  variant="ghost"
                  onPress={() => setDetails(details === row.id ? null : row.id)}
                />
              )}
              <Button
                icon="check"
                title={t('Approve membership')}
                busy={busy}
                onPress={() => void review(row.id, true)}
              />
              <Button
                title={t('Decline application')}
                variant="secondary"
                busy={busy}
                onPress={() => setDecline(row.id)}
              />
            </Card>
          ))}
          <Button
            title={t('Refresh applications')}
            variant="secondary"
            busy={busy}
            onPress={() => void load()}
          />
          <Paging page={page} count={rows.length} onChange={setPage} />
        </>
      )}
    </>
  );
}
export default function Administration() {
  const { t } = useLanguage();
  return (
    <Screen
      layout="administration"
      size="data"
      title={t('Administration')}
      subtitle={t('Membership applications')}
    >
      <Access route="administration">
        {(identity) => (
          <>
            {identity.role === 'super_admin' && (
              <Button
                title={t('Club administration')}
                onPress={() => router.push('/club-admin')}
              />
            )}
            <Applications bilingual={hasBilingualNames(identity.profile)} />
          </>
        )}
      </Access>
      <Button
        title={t('Back')}
        variant="secondary"
        onPress={() => returnToSource('administration')}
      />
    </Screen>
  );
}
