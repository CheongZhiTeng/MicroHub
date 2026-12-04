import { useCallback, useState } from 'react';
import {
  Badge,
  Body,
  Button,
  Card,
  CreationActions,
  Field,
  SectionTitle,
} from '../../components/ui';
import { ConfirmDialog } from '../../components/confirm-dialog';
import { useLanguage } from '../../locales/provider';
import { useFocusedQuery } from '../focused-query';
import { dateInput, parseDate, useHomeworkAction } from '../homework/api';
import { Choices, FetchState, Paging } from '../homework/controls';
import {
  toolRpc,
  useCreateRequest,
  useToolBoard,
  type Assignee,
  type Task,
} from './api';
import { ActionMessage, Deadline, EmptyTool, ToolRefresh } from './controls';

function TaskEditor({
  done,
  cancel,
}: {
  done: () => Promise<void>;
  cancel: () => void;
}) {
  const { t } = useLanguage();
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [person, setPerson] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [deadline, setDeadline] = useState(() =>
    dateInput(new Date(Date.now() + 86400000).toISOString()),
  );
  const action = useHomeworkAction();
  const create = useCreateRequest();
  const lookup = useCallback(
    () => toolRpc<Assignee[]>('v2_assignees', { p_search: search }),
    [search],
  );
  const candidates = useFocusedQuery(lookup);
  function find() {
    setPerson('');
    setSearch(input.trim());
  }
  return (
    <Card>
      <SectionTitle icon="book">{t('Assign a task')}</SectionTitle>
      <Field
        label={t('Find a member')}
        value={input}
        maxLength={120}
        onChangeText={setInput}
        onSubmitEditing={find}
        editable={!action.busy}
      />
      <Button
        title={t('Search')}
        variant="secondary"
        disabled={action.busy}
        onPress={find}
      />
      {candidates.data ? (
        candidates.data.length ? (
          <Choices
            items={candidates.data.map((member) => [
              member.id,
              [member.display_name || t('Member'), member.student_id]
                .filter(Boolean)
                .join(' · '),
            ])}
            value={person}
            onChange={setPerson}
            disabled={action.busy}
          />
        ) : (
          <Body>{t('No matching members.')}</Body>
        )
      ) : (
        <FetchState
          error={candidates.error && t(candidates.error)}
          retry={candidates.refresh}
        />
      )}
      <Field
        label={t('Title')}
        value={title}
        onChangeText={setTitle}
        maxLength={160}
        editable={!action.busy}
      />
      <Field
        label={t('Description')}
        value={description}
        onChangeText={setDescription}
        maxLength={2000}
        multiline
        editable={!action.busy}
      />
      <Deadline value={deadline} change={setDeadline} disabled={action.busy} />
      <ActionMessage action={action} />
      <Button
        title={t('Assign task')}
        disabled={!person || !title.trim()}
        busy={action.busy}
        onPress={() =>
          action.run(async () => {
            await create('v2_assign', {
              p_assignee: person,
              p_title: title.trim(),
              p_description: description.trim(),
              p_due: parseDate(deadline),
            });
            await done();
          })
        }
      />
      <Button
        title={t('Cancel')}
        variant="ghost"
        disabled={action.busy}
        onPress={cancel}
      />
    </Card>
  );
}

function TaskCard({
  task,
  refresh,
}: {
  task: Task;
  refresh: () => Promise<void>;
}) {
  const { t, dueLabel } = useLanguage();
  const action = useHomeworkAction();
  const [confirm, setConfirm] = useState(false);
  const due = Date.parse(task.due_at);
  const status = task.cancelled
    ? 'Cancelled'
    : task.completed_at
      ? Date.parse(task.completed_at) > due
        ? 'Completed late'
        : 'Completed'
      : task.overdue
        ? 'Overdue'
        : 'Open';
  async function change(next: 'complete' | 'reopen' | 'cancel') {
    await action.run(async () => {
      try {
        await toolRpc('v2_task_change', { p_id: task.id, p_action: next });
        await refresh();
      } finally {
        setConfirm(false);
      }
    });
  }
  return (
    <Card>
      <SectionTitle icon="book">{task.title}</SectionTitle>
      <Badge label={t(status)} />
      <Body>
        {t('Assigned to')} · {task.assignee}
      </Body>
      <Body>
        {t('Deadline')} · {dueLabel(task.due_at)}
      </Body>
      {!!task.description && <Body>{task.description}</Body>}
      {task.completed_at && (
        <Body>
          {t('Completed')} · {dueLabel(task.completed_at)}
        </Body>
      )}
      {task.mine && !task.completed_at && !task.cancelled && (
        <Button
          title={t('Mark complete')}
          busy={action.busy}
          onPress={() => void change('complete')}
        />
      )}
      {task.can_manage && (
        <>
          {(task.cancelled || !!task.completed_at) && (
            <Button
              title={t('Reopen task')}
              variant="secondary"
              disabled={action.busy}
              onPress={() => void change('reopen')}
            />
          )}
          {!task.cancelled && !task.completed_at && (
            <Button
              title={t('Cancel task')}
              variant="ghost"
              disabled={action.busy}
              onPress={() => setConfirm(true)}
            />
          )}
          <ConfirmDialog
            visible={confirm}
            title={t('Cancel this task?')}
            confirmTitle={t('Cancel task')}
            busy={action.busy}
            onCancel={() => setConfirm(false)}
            onConfirm={() => void change('cancel')}
          />
        </>
      )}
      <ActionMessage action={action} />
    </Card>
  );
}

const assignedToMe = (task: Task) => task.mine;
const managedTask = (task: Task) => task.can_manage;
export function TaskBoard({ target }: { target?: string } = {}) {
  const { t } = useLanguage();
  const classic = process.env.EXPO_PUBLIC_COMMUNITY_TOOLS_V2 === '1';
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState(false);
  const board = useToolBoard(
    'tasks',
    page,
    classic
      ? undefined
      : filter === 'mine'
        ? assignedToMe
        : filter === 'assigned'
          ? managedTask
          : undefined,
    target,
  );
  const items = board.data?.items ?? [];
  const manage = Boolean(board.data?.manage);
  if (target) {
    if (!board.data)
      return <FetchState error={board.error} retry={board.refresh} />;
    const task = items.slice(0, 20).find((item) => item.id === target);
    return task ? (
      <TaskCard task={task} refresh={board.refresh} />
    ) : (
      <EmptyTool>
        {t('This task is unavailable. Open the task board for current tasks.')}
      </EmptyTool>
    );
  }
  if (editing && manage)
    return (
      <TaskEditor
        cancel={() => setEditing(false)}
        done={async () => {
          setEditing(false);
          setPage(0);
          await board.refresh();
        }}
      />
    );
  return (
    <>
      {!classic && (
        <Choices
          items={[
            ['all', t('All')],
            ['mine', t('Assigned to me')],
            ...(manage ? [['assigned', t('Tasks I manage')] as const] : []),
          ]}
          value={filter}
          onChange={(value) => {
            setFilter(value);
            setPage(0);
          }}
        />
      )}
      {manage && (
        <CreationActions>
          <Button title={t('Assign a task')} onPress={() => setEditing(true)} />
        </CreationActions>
      )}
      {!board.data ? (
        <FetchState error={board.error} retry={board.refresh} />
      ) : (
        <>
          {!items.length && (
            <EmptyTool>{t('No tasks on this page.')}</EmptyTool>
          )}
          {items.slice(0, 20).map((task) => (
            <TaskCard key={task.id} task={task} refresh={board.refresh} />
          ))}
          <Paging page={page} count={items.length} onChange={setPage} />
        </>
      )}
      <ToolRefresh refresh={board.refresh} />
    </>
  );
}
