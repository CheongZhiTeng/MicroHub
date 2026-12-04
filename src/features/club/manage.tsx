import { useSearch } from '../query/use-search';
import { invalidate, checkWritePermission } from '../query/signals';
import { clubSection, clubSections, type ClubSection } from './sections';
import { PositionLabels } from '../../components/position-labels';
import { MotionPressable } from '../../components/motion';
import { Icon } from '../../components/icon';
import { useTheme } from '../../theme/provider';
import { useCallback, useState } from 'react';
import { Clipboard, Platform, Text, type PressableProps } from 'react-native';
import { uuid } from 'expo';
import { router } from 'expo-router';
import {
  Body,
  Button,
  Card,
  Field,
  Heading,
  Notice,
} from '../../components/ui';
import { ConfirmDialog } from '../../components/confirm-dialog';
import { useLanguage } from '../../locales/provider';
import { client } from '../../lib/supabase';
import { useFocusedQuery } from '../focused-query';
import { useHomeworkAction } from '../homework/api';
import { Choices, FetchState, Messages, Paging } from '../homework/controls';
import { ProfilePhoto } from '../profile-photo';

const identities = ['president', 'vice_president', 'teach', 'admin', 'member'];
const labels: Record<string, string> = {
  president: 'President',
  vice_president: 'Vice President',
  teach: 'Teach',
  admin: 'Admin',
  member: 'Member',
  overview: 'Overview',
  members: 'Members',
  invites: 'Invitations',
  positions: 'Committee positions',
  club: 'Club settings',
  audit: 'Action history',
  pending: 'Pending applications',
  suspended: 'Suspended accounts',
  identity: 'Change identity',
  remove: 'Remove membership',
  restore: 'Restore membership',
  suspend: 'Suspend account',
  resume: 'Resume account',
  position: 'Assign positions',
  eligible: 'Active members',
  active: 'Active',
  inactive: 'Inactive',
  available: 'Available',
  expired: 'Expired',
  used: 'Used',
  revoked: 'Revoked',
};
export function clubLabel(key: string) {
  return labels[key] ?? key;
}
type Person = {
  id: string;
  display_name: string;
  name_en: string | null;
  name_zh: string | null;
  student_id: string | null;
  membership: string;
  account: string;
  identity: string;
  version: string;
  group_name: string | null;
  position_id: string | null;
  position_ids?: string[];
};
type Position = { id: string; title: string; active: boolean };
type Invite = {
  id: string;
  created_at: string;
  expires: string;
  state: string;
};
type Audit = {
  id: string;
  created_at: string;
  action: string;
  actor: string;
  target_id: string | null;
  details: Record<string, unknown>;
};
type Club = {
  name: string;
  description: string;
  logo_owner: string | null;
  logo_id: string | null;
  updated_at: string;
};
export async function clubRpc<T>(
  name: string,
  params: Record<string, unknown> = {},
) {
  const { data, error, status } = await client().rpc(name, params);
  if (
    error &&
    !['club_admin_panel', 'club_positions'].includes(name) &&
    /change|save|issue|revoke|set_|update/.test(name)
  )
    checkWritePermission(status, error.code);
  if (error?.code === 'PGRST202')
    throw Error('Club administration needs a database update.');
  if (error) throw error;
  if (['club_member_change', 'club_set_member_positions'].includes(name))
    invalidate('authorization');
  return data as T;
}
function usePanel<T>(
  tab: string,
  search = '',
  filter = '',
  group = '',
  page = 0,
) {
  return useFocusedQuery(
    useCallback(
      () =>
        clubRpc<T>('club_admin_panel', {
          p_tab: tab,
          p_search: search,
          p_filter: filter,
          p_group: group,
          p_page: page,
        }),
      [tab, search, filter, group, page],
    ),
  );
}
function usePositions() {
  return useFocusedQuery(
    useCallback(async () => {
      const { data, error } = await client()
        .from('committee_positions')
        .select('id,title,active')
        .order('title');
      if (error) throw error;
      return data as Position[];
    }, []),
  );
}
export function ClubAdmin({
  actor,
  section: tab,
}: {
  actor: string;
  section: ClubSection;
}) {
  const { t } = useLanguage();
  const [filter, setFilter] = useState('');
  const setTab = (value: string) =>
    router.setParams({ section: clubSection(value) });
  return (
    <>
      <Choices
        items={clubSections.map((k) => [k, t(clubLabel(k))])}
        value={tab}
        onChange={(v) => {
          setFilter('');
          setTab(v);
        }}
      />
      {tab === 'overview' ? (
        <Overview
          open={(v) => {
            if (v === 'pending') {
              router.push('/administration');
              return;
            }
            setFilter(
              v === 'suspended'
                ? v
                : v === 'members'
                  ? 'eligible'
                  : v === 'invites'
                    ? 'available'
                    : '',
            );
            setTab(v === 'invites' ? v : 'members');
          }}
        />
      ) : tab === 'members' ? (
        <MemberList initial={filter} />
      ) : tab === 'invites' ? (
        <Invites initial={filter} />
      ) : tab === 'positions' ? (
        <Positions />
      ) : tab === 'club' ? (
        <Settings actor={actor} />
      ) : (
        <History />
      )}
    </>
  );
}
function Overview({ open }: { open: (key: string) => void }) {
  const { t } = useLanguage(),
    q = usePanel<Record<string, number>>('overview');
  if (!q.data) return <FetchState error={q.error} retry={q.refresh} />;
  return (
    <Card>
      {Object.entries(q.data).map(([k, n]) => (
        <Button
          key={k}
          title={t(clubLabel(k)) + ' · ' + n}
          variant="secondary"
          onPress={() => open(k)}
        />
      ))}
    </Card>
  );
}
function MemberList({ initial }: { initial: string }) {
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
                titles={(positions.data ?? [])
                  .filter(
                    (position) =>
                      position.active &&
                      (p.position_ids
                        ? p.position_ids.includes(position.id)
                        : p.position_id === position.id),
                  )
                  .map((position) => position.title)}
              />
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
          <Choices
            items={identities.map((k) => [k, t(clubLabel(k))])}
            value={value}
            onChange={setValue}
          />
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
              {positions.data
                .filter((position) => position.active)
                .map((position) => (
                  <PositionOption
                    key={position.id}
                    title={position.title}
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
                ...positions.data
                  .filter((x) => x.active)
                  .map((x) => [x.id, x.title] as const),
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
function Invites({ initial }: { initial: string }) {
  const { theme } = useTheme();
  const [revoking, setRevoking] = useState<Invite | null>(null);
  const { t, dueLabel } = useLanguage(),
    [page, setPage] = useState(0),
    [code, setCode] = useState(''),
    [issue, setIssue] = useState(false);
  const q = usePanel<Invite[]>('invites', '', initial, '', page),
    act = useHomeworkAction();
  return (
    <>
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
            await q.refresh();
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
function Positions() {
  const { t } = useLanguage(),
    q = usePositions(),
    act = useHomeworkAction();
  const [edit, setEdit] = useState<Position | null>(null),
    [name, setName] = useState(''),
    [active, setActive] = useState(true);
  return (
    <>
      <Button
        title={t('New position')}
        onPress={() => {
          setEdit({ id: uuid.v4(), title: '', active: true });
          setName('');
          setActive(true);
        }}
      />
      {!q.data ? (
        <FetchState error={q.error} retry={q.refresh} />
      ) : (
        q.data.map((x) => (
          <Card key={x.id}>
            <Heading>{x.title}</Heading>
            {x.active ? (
              <Button
                title={t('Edit position')}
                onPress={() => {
                  setEdit(x);
                  setName(x.title);
                  setActive(true);
                }}
              />
            ) : (
              <Body>{t('Inactive')}</Body>
            )}
          </Card>
        ))
      )}
      <ConfirmDialog
        visible={!!edit}
        danger={!active}
        title={t(edit?.title ? 'Edit position' : 'New position')}
        busy={act.busy}
        onCancel={() => setEdit(null)}
        disabled={!name.trim()}
        confirmTitle={t('Save')}
        onConfirm={() =>
          void act.run(async () => {
            await clubRpc('club_position_save', {
              p_id: edit!.id,
              p_title: name,
              p_previous: edit!.title || null,
              p_active: active,
            });
            setEdit(null);
            await q.refresh();
          })
        }
      >
        <Field
          label={t('Position name')}
          value={name}
          onChangeText={setName}
          maxLength={80}
        />
        {!!edit?.title && (
          <Choices
            items={[
              ['active', t('Active')],
              ['inactive', t('Inactive')],
            ]}
            value={active ? 'active' : 'inactive'}
            onChange={(v) => setActive(v === 'active')}
          />
        )}
        <Messages action={act} />
      </ConfirmDialog>
    </>
  );
}
function Settings({ actor }: { actor: string }) {
  const { t } = useLanguage();
  const q = useFocusedQuery(
    useCallback(async () => {
      const { data, error } = await client()
        .from('club_settings')
        .select('*')
        .single();
      if (error) throw error;
      return data as Club;
    }, []),
  );
  if (!q.data) return <FetchState error={q.error} retry={q.refresh} />;
  return (
    <Card>
      <Heading>{t('Club settings')}</Heading>
      <ClubForm
        key={q.data.updated_at}
        actor={actor}
        club={q.data}
        refresh={q.refresh}
      />
    </Card>
  );
}
function ClubForm({
  actor,
  club,
  refresh,
}: {
  actor: string;
  club: Club;
  refresh: () => Promise<void>;
}) {
  const { t } = useLanguage(),
    act = useHomeworkAction(),
    [name, setName] = useState(club.name),
    [desc, setText] = useState(club.description);
  return (
    <>
      <ProfilePhoto
        club
        profile={{ id: club.logo_owner ?? actor, avatar_id: club.logo_id }}
        name={club.name}
        refresh={refresh}
      />
      <Field
        label={t('Club name')}
        value={name}
        onChangeText={setName}
        maxLength={100}
      />
      <Field
        label={t('Description')}
        value={desc}
        onChangeText={setText}
        multiline
        maxLength={2000}
      />
      <Button
        title={t('Save')}
        disabled={!name.trim()}
        busy={act.busy}
        onPress={() =>
          void act.run(async () => {
            await clubRpc('update_club', {
              p_name: name.trim(),
              p_description: desc.trim(),
            });
            await refresh();
            return 'Saved';
          })
        }
      />
      <Messages action={act} />
    </>
  );
}
const auditActions: Record<string, string> = {
  'member.identity': 'Member identity changed',
  'member.suspend': 'Account suspended',
  'member.resume': 'Account reactivated',
  'member.remove': 'Membership removed',
  'member.restore': 'Membership restored',
  'member.position': 'Committee position assigned',
  'invite.create': 'Invitation created',
  'invite.redeem': 'Invitation redeemed',
  'invite.revoke': 'Invitation revoked',
  'club.logo': 'Club logo changed',
  'club.update': 'Club settings changed',
  'position.save': 'Committee position updated',
  'membership.review': 'Application reviewed',
  'account.update': 'Account updated',
};
function AuditItem({ event }: { event: Audit }) {
  const { t, dueLabel } = useLanguage();
  const [open, setOpen] = useState(false);
  const title = t(auditActions[event.action] ?? event.action);
  return (
    <Card>
      <Heading>{title}</Heading>
      <Body>
        {[event.actor, dueLabel(event.created_at)].filter(Boolean).join(' · ')}
      </Body>
      {typeof event.details.reason === 'string' && !!event.details.reason && (
        <Body>
          {t('Reason for change')} · {event.details.reason}
        </Body>
      )}
      <Button
        variant="ghost"
        title={t(open ? 'Hide change details' : 'View change details')}
        onPress={() => setOpen(!open)}
      />
      {open && (
        <>
          <Body>
            {t('Action type')} · {event.action}
          </Body>
          {event.target_id && (
            <Body>
              {t('Target ID')} · {event.target_id}
            </Body>
          )}
          {Object.entries(event.details)
            .filter(([key]) => key !== 'reason')
            .map(([key, value]) => (
              <AuditValue key={key} label={key} value={value} />
            ))}
        </>
      )}
    </Card>
  );
}
const auditFields: Record<string, string> = {
  identity: 'Identity',
  account: 'Account status',
  membership: 'Membership',
  position: 'Committee position',
  name: 'Club name',
  description: 'Description',
  role: 'Role',
  status: 'Status',
  group: 'Group',
  approved: 'Approved',
  application_id: 'Application ID',
};
function AuditValue({ label, value }: { label: string; value: unknown }) {
  const { t } = useLanguage();
  const name = t(auditFields[label] ?? label);
  if (value !== null && typeof value === 'object')
    return (
      <>
        <Heading>{name}</Heading>
        {Object.entries(value).map(([key, item]) => (
          <AuditValue key={key} label={key} value={item} />
        ))}
      </>
    );
  const text =
    value == null
      ? '—'
      : typeof value === 'boolean'
        ? t(value ? 'Yes' : 'No')
        : ['identity', 'account', 'membership', 'role', 'status'].includes(
              label,
            )
          ? t(clubLabel(String(value)))
          : String(value);
  return (
    <Body>
      {name} · {text}
    </Body>
  );
}
function History() {
  const { t } = useLanguage(),
    [filter, setFilter] = useState(''),
    [day, setText] = useState(''),
    [page, setPage] = useState(0);
  const operatorSearch = useSearch('', setPage);
  const q = usePanel<Audit[]>(
    'audit',
    operatorSearch.search,
    filter,
    day,
    page,
  );
  return (
    <>
      <Field
        label={t('Operator name or student ID')}
        value={operatorSearch.input}
        onSubmitEditing={operatorSearch.submit}
        onChangeText={operatorSearch.change}
      />
      <Field
        label={t('Action type')}
        value={filter}
        onChangeText={(v) => {
          setFilter(v);
          setPage(0);
        }}
      />
      <Field
        label={t('Event date (MYT)')}
        placeholder="YYYY-MM-DD"
        value={day}
        onChangeText={(v) => {
          setText(v);
          setPage(0);
        }}
      />
      {!q.data ? (
        <FetchState error={q.error} retry={q.refresh} />
      ) : (
        <>
          {q.data.length === 0 && <Body>{t('No matching actions.')}</Body>}
          {q.data.slice(0, 20).map((event) => (
            <AuditItem key={event.id} event={event} />
          ))}
          <Paging page={page} count={q.data.length} onChange={setPage} />
        </>
      )}
    </>
  );
}
