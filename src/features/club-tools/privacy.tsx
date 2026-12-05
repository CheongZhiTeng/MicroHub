import { useState } from 'react';
import {
  Badge,
  Body,
  Button,
  Card,
  CreationActions,
  Field,
  Notice,
  SectionTitle,
} from '../../components/ui';
import { ConfirmDialog } from '../../components/confirm-dialog';
import { useLanguage } from '../../locales/provider';
import { useHomeworkAction } from '../homework/api';
import { Choices, FetchState, Paging } from '../homework/controls';
import {
  toolRpc,
  useCreateRequest,
  useToolBoard,
  type PrivacyRequest,
} from './api';
import { ActionMessage, EmptyTool, ToolRefresh } from './controls';
import { accountV2 } from '../account/layout';

const legacy = accountV2('privacy');
const ownRequest = (request: PrivacyRequest) => request.mine;
const schoolRequest = (request: PrivacyRequest) => !request.mine;

const kinds: Record<string, string> = {
  access: 'Access my data',
  correction: 'Correct my data',
  deletion: legacy ? 'Delete my account' : 'Request account deletion',
};
const statuses: Record<string, string> = {
  submitted: 'Submitted',
  reviewing: 'Under review',
  completed: 'Completed',
  declined: 'Declined',
  withdrawn: 'Withdrawn',
};

function RequestEditor({
  done,
  cancel,
}: {
  done: () => Promise<void>;
  cancel: () => void;
}) {
  const { t } = useLanguage();
  const [kind, setKind] = useState('');
  const [description, setDescription] = useState('');
  const [confirm, setConfirm] = useState(false);
  const create = useCreateRequest();
  const action = useHomeworkAction();
  return (
    <Card>
      <SectionTitle icon="shield">{t('New privacy request')}</SectionTitle>
      <Body>
        {t(
          'An authorized school administrator will review your request. Your account stays active while it is reviewed.',
        )}
      </Body>
      <Choices
        items={Object.entries(kinds).map(([id, label]) => [id, t(label)])}
        value={kind}
        onChange={setKind}
        disabled={action.busy}
      />
      <Field
        label={t('Details (optional)')}
        value={description}
        onChangeText={setDescription}
        multiline
        maxLength={1500}
        hint={t('Leave out passwords and other people’s private details.')}
        editable={!action.busy}
      />
      <ActionMessage action={action} />
      <Button
        title={t('Submit request')}
        disabled={!kind || action.busy}
        onPress={() => setConfirm(true)}
      />
      <Button
        title={t('Cancel')}
        variant="ghost"
        disabled={action.busy}
        onPress={cancel}
      />
      <ConfirmDialog
        visible={confirm}
        title={t('Send this privacy request?')}
        confirmTitle={t('Submit request')}
        danger={false}
        busy={action.busy}
        onCancel={() => setConfirm(false)}
        onConfirm={() =>
          action.run(async () => {
            try {
              await create('v2_submit_request', {
                p_kind: kind,
                p_description: description.trim(),
              });
              await done();
            } finally {
              setConfirm(false);
            }
          })
        }
      />
    </Card>
  );
}

function RequestCard({
  item,
  manage,
  refresh,
}: {
  item: PrivacyRequest;
  manage: boolean;
  refresh: () => Promise<void>;
}) {
  const { t, dueLabel } = useLanguage();
  const action = useHomeworkAction();
  const [reply, setReply] = useState(item.reply);
  const [decision, setDecision] = useState('');
  const active = item.status === 'submitted' || item.status === 'reviewing';
  const reviewing = manage && !item.mine && active;
  async function change(status: string) {
    await action.run(async () => {
      await toolRpc('v2_request_change', {
        p_id: item.id,
        p_status: status,
        p_reply: reply.trim(),
      });
      setDecision('');
      await refresh();
    });
  }
  return (
    <Card>
      <SectionTitle icon="shield">
        {t(kinds[item.kind] ?? item.kind)}
      </SectionTitle>
      <Badge
        label={t(
          !legacy && item.kind === 'deletion' && item.status === 'completed'
            ? 'Request completed'
            : (statuses[item.status] ?? item.status),
        )}
      />
      <Body>{dueLabel(item.updated_at)}</Body>
      {item.requester && (
        <Body>
          {item.requester} · {item.requester_student_id}
        </Body>
      )}
      {!!item.description && <Body>{item.description}</Body>}
      {!!item.reply && (
        <Body>
          {t('School response')} · {item.reply}
        </Body>
      )}
      {item.mine && item.status === 'submitted' && (
        <Button
          title={t('Withdraw request')}
          variant="secondary"
          busy={action.busy}
          onPress={() => void change('withdrawn')}
        />
      )}
      {reviewing && (
        <>
          <Field
            label={t('Reply to requester')}
            value={reply}
            onChangeText={setReply}
            maxLength={1500}
            multiline
            editable={!action.busy}
          />
          <Choices
            items={[
              ['reviewing', t('Under review')],
              ['completed', t('Completed')],
              ['declined', t('Declined')],
            ]}
            value={decision}
            onChange={setDecision}
            disabled={action.busy}
          />
          {decision === 'completed' && (
            <Body>
              {t(
                'Mark completed only after the school has handled the request.',
              )}
            </Body>
          )}
          <Button
            title={t('Update request')}
            busy={action.busy}
            disabled={!decision || (decision !== 'reviewing' && !reply.trim())}
            onPress={() => void change(decision)}
          />
        </>
      )}
      <ActionMessage action={action} />
    </Card>
  );
}

export function PrivacyBoard() {
  const { t } = useLanguage();
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [view, setView] = useState('all');
  const board = useToolBoard(
    'privacy',
    page,
    view === 'mine'
      ? ownRequest
      : view === 'school'
        ? schoolRequest
        : undefined,
  );
  if (!board.data)
    return (
      <FetchState error={board.error && t(board.error)} retry={board.refresh} />
    );
  const { items, manage } = board.data;
  if (editing)
    return (
      <RequestEditor
        cancel={() => setEditing(false)}
        done={async () => {
          setEditing(false);
          if (!legacy) {
            setSubmitted(true);
            setView('mine');
          }
          setPage(0);
          await board.refresh();
        }}
      />
    );
  return (
    <>
      {submitted && (
        <Notice
          tone="success"
          text={t('Request submitted for school review.')}
        />
      )}
      {!legacy && manage && (
        <Card>
          <Choices
            items={[
              ['all', t('All requests')],
              ['mine', t('My requests')],
              ['school', t('School review queue')],
            ]}
            value={view}
            onChange={(value) => {
              setView(value);
              setPage(0);
              setSubmitted(false);
            }}
          />
        </Card>
      )}
      <CreationActions>
        <Button
          title={t('New privacy request')}
          onPress={() => {
            setEditing(true);
            setSubmitted(false);
          }}
        />
      </CreationActions>
      {!items.length && (
        <EmptyTool>{t('No privacy requests on this page.')}</EmptyTool>
      )}
      {items.slice(0, 20).map((item) => (
        <RequestCard
          key={item.id}
          item={item}
          manage={manage}
          refresh={board.refresh}
        />
      ))}
      <Paging page={page} count={items.length} onChange={setPage} />
      <ToolRefresh refresh={board.refresh} />
    </>
  );
}
