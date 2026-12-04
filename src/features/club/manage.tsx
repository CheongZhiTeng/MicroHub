import { router } from 'expo-router';
import { Card, NavigationRow } from '../../components/ui';
import { useLanguage } from '../../locales/provider';
import { routeHref } from '../../navigation/routes';
import { useUpdateListParams } from '../../navigation/history';
import { Choices } from '../homework/controls';
import { clubSection, clubSections, type ClubSection } from './sections';
import { clubLabel } from './admin/data';
import { Overview } from './admin/overview';
import { MemberList } from './admin/members';
import { Invites } from './admin/invites';
import { Positions } from './admin/positions';
import { Settings } from './admin/settings';
import { History } from './admin/audit';
const legacySections = (process.env.EXPO_PUBLIC_ADMIN_V2_SECTIONS ?? '').split(
  ',',
);

export function ClubAdmin({
  actor,
  section,
  initial,
}: {
  actor: string;
  section: ClubSection;
  initial: string;
}) {
  const { t } = useLanguage();
  if (legacySections.includes(section))
    return <LegacyAdmin actor={actor} section={section} initial={initial} />;
  return section === 'overview' ? (
    <>
      <Overview open={(key) => router.push(overviewTarget(key))} />
      <Card>
        {clubSections
          .filter((key) => key !== 'overview')
          .map((key) => (
            <NavigationRow
              key={key}
              icon="shield"
              title={t(clubLabel(key))}
              href={routeHref('club-admin', { section: key })}
            />
          ))}
        <NavigationRow
          icon="members"
          title={t('Group maintenance')}
          href={routeHref('groups', { view: 'manage' })}
        />
      </Card>
    </>
  ) : (
    <AdminSection actor={actor} section={section} initial={initial} />
  );
}

function overviewTarget(key: string) {
  if (key === 'pending') return routeHref('administration');
  if (key === 'invites')
    return routeHref('club-admin', { section: 'invites', filter: 'available' });
  return routeHref('club-admin', {
    section: 'members',
    filter: key === 'suspended' ? key : 'eligible',
  });
}

function AdminSection({
  actor,
  section,
  initial,
  legacy = false,
}: {
  actor: string;
  section: ClubSection;
  initial: string;
  legacy?: boolean;
}) {
  switch (section) {
    case 'members':
      return <MemberList key={initial} initial={initial} legacy={legacy} />;
    case 'invites':
      return <Invites key={initial} initial={initial} legacy={legacy} />;
    case 'positions':
      return <Positions />;
    case 'club':
      return <Settings actor={actor} />;
    case 'audit':
      return <History />;
    default:
      return null;
  }
}

function LegacyAdmin({
  actor,
  section: tab,
  initial,
}: {
  actor: string;
  section: ClubSection;
  initial: string;
}) {
  const { t } = useLanguage();
  const update = useUpdateListParams('club-admin');
  return (
    <>
      <Choices
        items={clubSections.map((k) => [k, t(clubLabel(k))])}
        value={tab}
        onChange={(v) => {
          update({ section: clubSection(v), filter: undefined });
        }}
      />
      {tab === 'overview' ? (
        <Overview
          open={(v) => {
            if (v === 'pending') {
              router.push('/administration');
              return;
            }
            update(overviewTarget(v).params);
          }}
        />
      ) : (
        <AdminSection actor={actor} section={tab} initial={initial} legacy />
      )}
    </>
  );
}
