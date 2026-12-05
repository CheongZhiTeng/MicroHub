import { useState } from 'react';
import { Body, Button, Card, Field, Heading } from '../../../components/ui';
import { useLanguage } from '../../../locales/provider';
import { FetchState, Paging } from '../../homework/controls';
import { useSearch } from '../../query/use-search';

import { clubLabel, usePanel, type Audit } from './data';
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
  'position.translation': 'Chinese position name updated',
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
  title_zh: 'Chinese position name',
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
export function History() {
  const { t } = useLanguage(),
    [filter, setFilter] = useState(''),
    [day, setText] = useState(''),
    [page, setPage] = useState(0);
  const operatorSearch = useSearch('', setPage);
  const date = Date.parse(day + 'T00:00:00+08:00');
  const validDay =
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    Number.isFinite(date) &&
    new Date(date + 28800000).toISOString().slice(0, 10) === day;
  const q = usePanel<Audit[]>(
    'audit',
    operatorSearch.search,
    filter,
    validDay ? day : '',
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
      {day && !validDay ? (
        <Body>{t('Enter a valid date.')}</Body>
      ) : !q.data ? (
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
