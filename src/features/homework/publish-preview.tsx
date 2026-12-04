import { router } from 'expo-router';
import { Body, Button, Card, Heading, Notice } from '../../components/ui';
import { useLanguage } from '../../locales/provider';
import {
  homework,
  useHomework,
  type Assignment,
  type useHomeworkAction,
} from './api';
import { Schedule } from './operations';

export function DraftPreview({
  action,
  a,
  waitingForFile,
  fileBusy,
  refresh,
  onPublished,
  onRevision,
}: {
  action: ReturnType<typeof useHomeworkAction>;
  a: Assignment;
  waitingForFile: boolean;
  fileBusy: boolean;
  refresh: () => Promise<void>;
  onPublished?: () => void;
  onRevision?: (revision: number) => void;
}) {
  const { t, dueLabel } = useLanguage();
  const id = a.id;
  const audience = useHomework('hw_preview_count', { p_id: id });
  return (
    <>
      <Card>
        <Heading focus={!!onPublished}>{t('Student preview')}</Heading>
        {a.group_id && a.joint !== undefined && (
          <Button
            variant="secondary"
            title={t(
              a.joint
                ? 'Switch to individual submissions'
                : 'Use one shared group submission',
            )}
            busy={action.busy}
            disabled={fileBusy}
            onPress={() =>
              action.run(async () => {
                await homework('hw_work_mode', {
                  p_id: id,
                  p_revision: a.revision,
                  p_joint: !a.joint,
                });
                onRevision?.(a.revision + 1);
                await refresh();
              })
            }
          />
        )}
        <Body>
          {[
            a.group_name || t('Big class'),
            typeof audience.data === 'number'
              ? audience.data +
                t(audience.data === 1 ? ' student' : ' students')
              : t('Recipient count unavailable'),
            t(a.joint ? 'Shared group submission' : 'Individual submissions'),
          ].join(' · ')}
        </Body>
        <Body>
          {t('Effective deadline · ')}
          {dueLabel(a.due_at)}
        </Body>
        {waitingForFile && (
          <Notice
            text={t(
              'Finish or remove pending reference files before publishing.',
            )}
          />
        )}
        {!onPublished && (
          <Button
            title={t('Edit draft')}
            variant="secondary"
            onPress={() =>
              router.push({ pathname: '/assignment-editor', params: { id } })
            }
          />
        )}
        <Button
          title={
            t('Publish to ') +
            (a.group_name || t('Big class')) +
            (a.audience === 'selected' ? t(' (selected students)') : '') +
            (typeof audience.data === 'number'
              ? ' · ' +
                audience.data +
                t(audience.data === 1 ? ' person' : ' people')
              : '')
          }
          disabled={!audience.data || waitingForFile || fileBusy}
          busy={action.busy}
          onPress={() =>
            action.run(async () => {
              const count = await homework('daily_publish', {
                p_expected: audience.data,
                p_id: id,
                p_revision: a.revision,
              }).catch(async (e) => {
                await audience.refresh();
                throw e;
              });
              if (onPublished) onPublished();
              else await refresh();
              return t('Published to ') + count + t(' members.');
            })
          }
        />
      </Card>
      {audience.error && <Notice error text={audience.error} />}
      {a.file_limit !== undefined && (
        <Schedule
          a={a}
          action={onPublished ? action : undefined}
          onRevision={onRevision}
          refresh={refresh}
          canSchedule={!!audience.data && !waitingForFile && !fileBusy}
        />
      )}
    </>
  );
}
