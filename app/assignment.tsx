import { DisclosurePanel } from '../src/components/disclosure-panel';
import { DraftPreview } from '../src/features/homework/publish-preview';
import { returnToSource, useRouteParams } from '../src/navigation/history';
import { Discussion } from '../src/features/homework/discussion';
import { useRef, useState } from 'react';
import { ScrollView } from 'react-native';
import { useLanguage } from '../src/locales/provider';
import { router } from 'expo-router';
import { Button, Notice, Screen } from '../src/components/ui';
import { Access } from '../src/features/access';
import {
  useHomework,
  useHomeworkAction,
  type Detail,
} from '../src/features/homework/api';
import {
  Brief,
  FetchState,
  Messages,
  Receipt,
} from '../src/features/homework/controls';
import { StudentWork } from '../src/features/homework/student';
import { PolicyEditor } from '../src/features/homework/policies';
import { Grading } from '../src/features/homework/grading';
import { AssignmentActions } from '../src/features/homework/maintenance';
import { FileList, FilePanel } from '../src/features/homework/files';
import { Reports, ChangeHistory } from '../src/features/homework/operations';
function TeachingTools({
  data,
  refresh,
}: {
  data: Detail;
  refresh: () => Promise<void>;
}) {
  const a = data.assignment;
  return (
    <>
      {a.file_limit !== undefined && a.lifecycle !== 'draft' && (
        <>
          <Reports a={a} refresh={refresh} />
          <ChangeHistory id={a.id} />
        </>
      )}
      {data.can_manage && (
        <PolicyEditor key={a.revision} assignment={a} refresh={refresh} />
      )}
      <AssignmentActions assignment={a} refresh={refresh} />
    </>
  );
}

function Workspace({
  id,
  mode,
  requested,
  legacy,
  showReceipt,
}: {
  id: string;
  mode?: string;
  requested: boolean;
  legacy: boolean;
  showReceipt: () => void;
}) {
  const { t } = useLanguage();
  const action = useHomeworkAction();
  const [fileBusy, setFileBusy] = useState(false);
  const result = useHomework('hw_detail', { p_id: id });
  if (result.data === undefined)
    return <FetchState error={result.error} retry={result.refresh} />;
  const data = result.data;
  if (!data)
    return (
      <>
        <Notice text={t('This assignment is unavailable to your account.')} />
        <Button title={t('Refresh assignment')} onPress={result.refresh} />
      </>
    );
  const a = data.assignment;
  const manage = requested && (data.can_manage ?? legacy);
  const receipt =
    mode === 'receipt' && !manage && data.status ? data.versions[0] : undefined;
  return (
    <>
      {manage && mode === 'queue' && (
        <Button
          title={t('Recipient roster')}
          variant="ghost"
          onPress={() =>
            router.replace({
              pathname: '/assignment',
              params: { id, mode: 'manage' },
            })
          }
        />
      )}
      {receipt && (
        <>
          <Receipt version={receipt} assignmentTitle={a.title} />
          <FileList
            files={(data.files ?? []).filter(
              (f) => f.version_id === receipt.id,
            )}
          />
        </>
      )}
      <Brief
        assignment={a}
        status={!manage ? data.status : undefined}
        due={manage ? undefined : data.status?.effective_due_at}
      />
      {a.file_limit !== undefined &&
        ((a.lifecycle === 'draft' && manage) ||
          data.files?.some((f) => f.reference)) && (
          <FilePanel
            assignment={a}
            files={(data.files ?? []).filter((f) => f.reference)}
            reference
            onBusyChange={setFileBusy}
            editable={manage && a.lifecycle === 'draft'}
            refresh={result.refresh}
          />
        )}
      {a.lifecycle === 'draft' ? (
        <DraftPreview
          action={action}
          fileBusy={fileBusy}
          waitingForFile={
            !!data.files?.some((f) => f.reference && f.state === 'pending')
          }
          key={'preview-' + a.revision}
          a={a}
          refresh={result.refresh}
        />
      ) : manage ? (
        <Grading
          queue={mode === 'queue'}
          data={data}
          refresh={result.refresh}
        />
      ) : (
        <StudentWork
          latestShown={!!receipt}
          onSubmitted={showReceipt}
          data={data}
          refresh={result.refresh}
        />
      )}
      {manage &&
        (process.env.EXPO_PUBLIC_GRADING_TOOLS_V2 === '1' ||
        a.lifecycle === 'draft' ? (
          <TeachingTools data={data} refresh={result.refresh} />
        ) : (
          <DisclosurePanel title={t('Teaching tools')}>
            <TeachingTools data={data} refresh={result.refresh} />
          </DisclosurePanel>
        ))}
      {a.file_limit !== undefined &&
        a.lifecycle !== 'draft' &&
        !data.status?.detached && <Discussion a={a} />}
      <Messages action={action} />
      <Button
        title={t('Refresh assignment')}
        variant="ghost"
        onPress={result.refresh}
      />
    </>
  );
}
export default function AssignmentRoute() {
  const { t } = useLanguage();
  const { id, mode } = useRouteParams('assignment');
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  return (
    <Screen
      layout={mode === 'manage' || mode === 'queue' ? 'split' : 'detail'}
      scrollRef={scroll}
      size="workspace"
      title={
        mode === 'manage' || mode === 'queue'
          ? t('Assignment workspace')
          : t('Assignment details')
      }
    >
      <Access route="assignment">
        {(identity) =>
          id ? (
            <Workspace
              key={identity.profile.id + id}
              id={id}
              mode={mode}
              showReceipt={() => {
                router.setParams({ mode: 'receipt' });
                scroll.current?.scrollTo({ y: 0, animated: false });
              }}
              requested={mode === 'manage' || mode === 'queue'}
              legacy={identity.role !== 'member'}
            />
          ) : (
            <Notice text={t('Choose an assignment from your list.')} />
          )
        }
      </Access>
      <Button
        title={t('Back to assignments')}
        variant="secondary"
        onPress={() => returnToSource('assignment')}
      />
    </Screen>
  );
}
