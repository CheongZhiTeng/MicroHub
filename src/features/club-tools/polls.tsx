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
  type Poll,
  type PollResults,
} from './api';
import { ActionMessage, Deadline, EmptyTool, ToolRefresh } from './controls';

function PollEditor({
  done,
  cancel,
}: {
  done: () => Promise<void>;
  cancel: () => void;
}) {
  const { t } = useLanguage();
  const [kind, setKind] = useState('poll');
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState('');
  const [deadline, setDeadline] = useState(() =>
    dateInput(new Date(Date.now() + 86400000).toISOString()),
  );
  const action = useHomeworkAction();
  const create = useCreateRequest();
  return (
    <Card>
      <SectionTitle icon="announcement">{t('New poll or survey')}</SectionTitle>
      <Choices
        items={[
          ['poll', t('Single choice')],
          ['survey', t('Written survey')],
        ]}
        value={kind}
        onChange={setKind}
        disabled={action.busy}
      />
      <Field
        label={t('Question')}
        value={question}
        onChangeText={setQuestion}
        maxLength={240}
        editable={!action.busy}
      />
      {kind === 'poll' ? (
        <Field
          label={t('Choices, one per line (2–6)')}
          value={options}
          onChangeText={setOptions}
          multiline
          maxLength={726}
          editable={!action.busy}
        />
      ) : (
        <Body>{t('Ask for feedback without names or personal details.')}</Body>
      )}
      <Deadline value={deadline} change={setDeadline} disabled={action.busy} />
      <ActionMessage action={action} />
      <Button
        title={t('Publish to the club')}
        disabled={!question.trim()}
        busy={action.busy}
        onPress={() =>
          action.run(async () => {
            await create('v2_publish_poll', {
              p_question: question.trim(),
              p_closes: parseDate(deadline),
              p_options:
                kind === 'poll'
                  ? options
                      .split('\n')
                      .map((s) => s.trim())
                      .filter(Boolean)
                  : [],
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

function Results({ id }: { id: string }) {
  const { t } = useLanguage();
  const [page, setPage] = useState(0);
  const load = useCallback(
    () => toolRpc<PollResults>('v2_poll_results', { p_id: id, p_page: page }),
    [id, page],
  );
  const result = useFocusedQuery(load);
  if (!result.data)
    return (
      <FetchState
        error={result.error && t(result.error)}
        retry={result.refresh}
      />
    );
  const { total, counts, answers } = result.data;
  return (
    <>
      <Body>
        {t('Responses')} · {total}
      </Body>
      {counts.map(({ label, count }) => (
        <Body key={label}>
          {label} · {count}
        </Body>
      ))}
      {answers.slice(0, 20).map((answer, index) => (
        <Body key={index}>{answer}</Body>
      ))}
      <Paging page={page} count={answers.length} onChange={setPage} />
      <ToolRefresh refresh={result.refresh} />
    </>
  );
}

function PollCard({
  poll,
  manage,
  refresh,
}: {
  poll: Poll;
  manage: boolean;
  refresh: () => Promise<void>;
}) {
  const { t, dueLabel } = useLanguage();
  const action = useHomeworkAction();
  const [choice, setChoice] = useState('');
  const [answer, setAnswer] = useState('');
  const [showResults, setShowResults] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const written = poll.options.length === 0;
  return (
    <Card>
      <SectionTitle icon="announcement">{poll.question}</SectionTitle>
      <Badge label={t(written ? 'Written survey' : 'Single choice')} />
      <Body>
        {t('Deadline')} · {dueLabel(poll.closes_at)}
      </Body>
      {(poll.closed || poll.responded) && (
        <Badge label={t(poll.responded ? 'Response submitted' : 'Closed')} />
      )}
      {!poll.closed && !poll.responded && (
        <>
          {written ? (
            <Field
              label={t('Your answer')}
              value={answer}
              onChangeText={setAnswer}
              multiline
              maxLength={1000}
              hint={t(
                'Your name is hidden from the results. Leave personal details out of your answer.',
              )}
              editable={!action.busy}
            />
          ) : (
            <Choices
              items={poll.options.map((option, index) => [
                String(index + 1),
                option,
              ])}
              value={choice}
              onChange={setChoice}
              disabled={action.busy}
            />
          )}
          <Button
            title={t('Submit response')}
            busy={action.busy}
            disabled={written ? !answer.trim() : !choice}
            onPress={() =>
              action.run(async () => {
                await toolRpc('v2_respond', {
                  p_id: poll.id,
                  p_choice: written ? null : Number(choice),
                  p_answer: written ? answer.trim() : null,
                });
                await refresh();
                return 'Response submitted';
              })
            }
          />
        </>
      )}
      {manage && (
        <>
          <Button
            title={t(showResults ? 'Hide results' : 'Show results')}
            variant="secondary"
            onPress={() => setShowResults(!showResults)}
          />
          {showResults && <Results id={poll.id} />}
          {poll.can_close && !poll.closed && (
            <Button
              title={t('Close responses')}
              variant="ghost"
              disabled={action.busy}
              onPress={() => setConfirm(true)}
            />
          )}
          <ConfirmDialog
            visible={confirm}
            title={t('Close responses?')}
            message={t('Members will no longer be able to respond.')}
            confirmTitle={t('Close responses')}
            busy={action.busy}
            onCancel={() => setConfirm(false)}
            onConfirm={() =>
              action.run(async () => {
                try {
                  await toolRpc('v2_close_poll', { p_id: poll.id });
                  await refresh();
                } finally {
                  setConfirm(false);
                }
              })
            }
          />
        </>
      )}
      <ActionMessage action={action} />
    </Card>
  );
}

const openPoll = (poll: Poll) => !poll.closed && !poll.responded;
const respondedPoll = (poll: Poll) => poll.responded;
export function PollBoard() {
  const { t } = useLanguage();
  const classic = process.env.EXPO_PUBLIC_COMMUNITY_TOOLS_V2 === '1';
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState(false);
  const board = useToolBoard(
    'polls',
    page,
    classic
      ? undefined
      : filter === 'open'
        ? openPoll
        : filter === 'responded'
          ? respondedPoll
          : undefined,
  );
  const items = board.data?.items ?? [];
  const manage = Boolean(board.data?.manage);
  if (editing && manage)
    return (
      <PollEditor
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
            ['open', t('Open polls')],
            ['responded', t('Participated')],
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
          <Button
            title={t('New poll or survey')}
            onPress={() => setEditing(true)}
          />
        </CreationActions>
      )}
      {!board.data ? (
        <FetchState error={board.error} retry={board.refresh} />
      ) : (
        <>
          {!items.length && (
            <EmptyTool>{t('No polls or surveys on this page.')}</EmptyTool>
          )}
          {items.slice(0, 20).map((poll) => (
            <PollCard
              key={poll.id}
              poll={poll}
              manage={manage}
              refresh={board.refresh}
            />
          ))}
          <Paging page={page} count={items.length} onChange={setPage} />
        </>
      )}
      <ToolRefresh refresh={board.refresh} />
    </>
  );
}
