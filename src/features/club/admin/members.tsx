import { useState } from 'react';
import { Platform, Text, type PressableProps } from 'react-native';
import { ConfirmDialog } from '../../../components/confirm-dialog';
import { Icon } from '../../../components/icon';
import { MotionPressable } from '../../../components/motion';
import { PositionLabels } from '../../../components/position-labels';
import { positionTitle } from '../positions';
import {
  Body,
  Button,
  Card,
  Field,
  Heading,
  Notice,
} from '../../../components/ui';
import { useLanguage } from '../../../locales/provider';
import { useTheme } from '../../../theme/provider';
import { useHomeworkAction } from '../../homework/api';
import { Choices, FetchState, Messages, Paging } from '../../homework/controls';
import { useSearch } from '../../query/use-search';

import {
  clubLabel,
  clubRpc,
  identities,
  usePanel,
  usePositions,
  type Person,
} from './data';
export function MemberList({
  initial,
  legacy,
}: {
  initial: string;
  legacy: boolean;
}) {
  const { t, language } = useLanguage();
  const [filter, setFilter] = useState(initial),
    [group, setGroup] = useState(''),
    [page, setPage] = useState(0);
  const [person, setPerson] = useState<Person | null>(null),
    [action, setAction] = useState('identity'),
    [value, setValue] = useState(''),
    [reason, setReason] = useState('');
  const [selectedPositions, setSelectedPositions] = useState<string[]>([]);
  const memberSearch = useSearch('', setPage);
  const q = usePanel<Person[]>(
      'members',
      memberSearch.search,
      filter,
      group,
      page,
    ),
    positions = usePositions(),
    act = useHomeworkAction();
  const groups = usePanel<{ id: string; name: string }[]>('groups');
  const options =
    person?.membership === 'inactive'
      ? ['restore']
      : [
          'identity',
          'position',
          person?.account === 'suspended' ? 'resume' : 'suspend',
          'remove',
        ];
  const name = (p: Person) =>
    (language === 'zh' ? p.name_zh : p.name_en) ||
    p.display_name ||
    p.student_id ||
    t('Member');
  return (
    <>
      <Field
        label={t('Search members')}
        value={memberSearch.input}
        onSubmitEditing={memberSearch.submit}
        onChangeText={memberSearch.change}
      />
      <Choices
        items={['', 'eligible', ...identities, 'suspended', 'inactive'].map(
          (k) => [k, k ? t(clubLabel(k)) : t('All members')],
        )}
        value={filter}
        onChange={(k) => {
          setFilter(k);
          setPage(0);
        }}
      />
      {groups.error && (
        <FetchState error={groups.error} retry={groups.refresh} />
      )}
      <Choices
        items={[
          ['', t('All groups')],
          ...(groups.data ?? []).map((g) => [g.id, g.name] as const),
        ]}
        value={group}
        onChange={(k) => {
          setGroup(k);
          setPage(0);
        }}
      />
      {!q.data ? (
        <FetchState error={q.error} retry={q.refresh} />
      ) : (
        <>
          {q.data.length === 0 && <Body>{t('No matching members.')}</Body>}
          {q.data.slice(0, 20).map((p) => (
            <Card key={p.id}>
              <Heading>{name(p)}</Heading>
              <PositionLabels
                positions={(positions.data?.items ?? []).filter(
                  (position) =>
                    position.active &&
                    (p.position_ids
                      ? p.position_ids.includes(position.id)
                      : p.position_id === position.id),
                )}
              />
              {legacy ? (
                <Body>
                  {[
                    p.student_id,
                    t(clubLabel(p.identity)),
                    p.group_name,
                    p.membership === 'inactive'
                      ? t('Inactive')
                      : p.account === 'suspended'
                        ? t('Suspended accounts')
                        : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Body>
              ) : (
                <>
                  {!!p.student_id && <Body>{p.student_id}</Body>}
                  <Body>
                    {t('Identity')} · {t(clubLabel(p.identity))}
                  </Body>
                  <Body>
                    {t('Membership')} · {t(clubLabel(p.membership))}
                  </Body>
                  <Body>
                    {t('Account status')} · {t(clubLabel(p.account))}
                  </Body>
                  {!!p.group_name && (
                    <Body>
                      {t('Group')} · {p.group_name}
                    </Body>
                  )}
                </>
              )}
              <Button
                title={t('Manage member')}
                onPress={() => {
                  setPerson(p);
                  setAction(
                    p.membership === 'inactive' ? 'restore' : 'identity',
                  );
                  setValue(p.identity);
                  setReason('');
                  setSelectedPositions(p.position_ids ?? []);
                }}
              />
            </Card>
          ))}
          <Paging page={page} count={q.data.length} onChange={setPage} />
        </>
      )}
      <Messages action={act} />
      <ConfirmDialog
        visible={!!person}
        title={person ? name(person) : ''}
        onCancel={() => setPerson(null)}
        confirmTitle={t('Confirm change')}
        busy={act.busy}
        disabled={
          !reason.trim() ||
          (action === 'position' && !positions.data) ||
          (action === 'identity' && value === person?.identity)
        }
        onConfirm={() =>
          void act.run(async () => {
            try {
              if (action === 'position' && person!.position_ids) {
                await clubRpc('club_set_member_positions', {
                  p_id: person!.id,
                  p_version: person!.version,
                  p_positions: selectedPositions,
                  p_reason: reason.trim(),
                });
              } else
                await clubRpc('club_member_change', {
                  p_id: person!.id,
                  p_version: person!.version,
                  p_action: action,
                  p_value: value || null,
                  p_reason: reason.trim(),
                });
              setPerson(null);
              return 'Saved';
            } catch (error) {
              if (
                typeof error === 'object' &&
                error &&
                'message' in error &&
                error.message === 'Record changed. Refresh and try again.'
              )
                setPerson(null);
              throw error;
            } finally {
              await q.refresh();
            }
          })
        }
      >
        {!legacy && person && (
          <Body>
            {t('Current identity')} · {t(clubLabel(person.identity))}
          </Body>
        )}
        <Choices
          items={options.map((k) => [k, t(clubLabel(k))])}
          value={action}
          onChange={(k) => {
            setAction(k);
            setValue(
              k === 'identity'
                ? person!.identity
                : k === 'position'
                  ? (person!.position_id ?? '')
                  : '',
            );
          }}
        />
        {action === 'identity' && (
          <>
            {!legacy && <Body>{t('New identity')}</Body>}
            <Choices
              items={identities.map((k) => [k, t(clubLabel(k))])}
              value={value}
              onChange={setValue}
            />
          </>
        )}
        {action === 'position' &&
          (!positions.data ? (
            <FetchState retry={positions.refresh} error={positions.error} />
          ) : person?.position_ids ? (
            <>
              <Body>
                {t(
                  'Select all positions that apply. Clear all selections to remove them.',
                )}
              </Body>
              {positions.data.items
                .filter((position) => position.active)
                .map((position) => (
                  <PositionOption
                    key={position.id}
                    title={positionTitle(position, language)}
                    checked={selectedPositions.includes(position.id)}
                    disabled={act.busy}
                    toggle={() =>
                      setSelectedPositions((ids) =>
                        ids.includes(position.id)
                          ? ids.filter((id) => id !== position.id)
                          : [...ids, position.id],
                      )
                    }
                  />
                ))}
            </>
          ) : (
            <Choices
              items={[
                ['', t('No position')],
                ...positions.data.items
                  .filter((x) => x.active)
                  .map((x) => [x.id, positionTitle(x, language)] as const),
              ]}
              value={value}
              onChange={setValue}
            />
          ))}
        <Body>
          {t(
            action === 'remove'
              ? 'Group placement and duties will end. Member history is retained.'
              : action === 'suspend'
                ? 'Account access will be suspended immediately.'
                : action === 'identity' &&
                    ['president', 'vice_president', 'teach'].includes(value)
                  ? 'Full administrators manage members and do not receive student assignments.'
                  : clubLabel(action),
          )}
        </Body>
        <Field
          label={t('Reason for change')}
          value={reason}
          maxLength={500}
          onChangeText={setReason}
        />
        {!!act.error && <Notice error text={t(act.error)} />}
      </ConfirmDialog>
    </>
  );
}
function PositionOption({
  title,
  checked,
  disabled,
  toggle,
}: {
  title: string;
  checked: boolean;
  disabled: boolean;
  toggle: () => void;
}) {
  const { theme } = useTheme();
  return (
    <MotionPressable
      accessibilityRole="checkbox"
      accessibilityLabel={title}
      accessibilityState={{ checked, disabled }}
      aria-checked={checked}
      disabled={disabled}
      onPress={toggle}
      {...(Platform.OS === 'web'
        ? {
            onKeyDown(
              event:
                | Parameters<NonNullable<PressableProps['onKeyDown']>>[0]
                | React.KeyboardEvent,
            ) {
              if (!('key' in event) || event.key !== ' ' || disabled) return;
              event.preventDefault();
              if (!('repeat' in event && event.repeat)) toggle();
            },
          }
        : {})}
      style={{
        minHeight: theme.target.minimum,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: checked ? theme.color.primary : theme.color.border,
        borderRadius: theme.radii.sm,
        backgroundColor: checked ? theme.color.selected : theme.color.surface,
        padding: 10,
        gap: 8,
      }}
    >
      <Text style={{ color: theme.color.text, flex: 1 }}>{title}</Text>
      {checked && <Icon name="check" size={18} />}
    </MotionPressable>
  );
}
