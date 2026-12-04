import { useContentWidth } from '../src/components/layouts/layout-context';
import { returnToSource } from '../src/navigation/history';
import { PositionLabels } from '../src/components/position-labels';
import { memberPositions } from '../src/features/club/positions';
import { officeLabel } from '../src/features/identity';
import {
  hasBilingualNames,
  profileName,
  type ProfileNames,
} from '../src/lib/profile-name';
import { useLanguage } from '../src/locales/provider';
import { View } from 'react-native';
import { memberSearchFilter } from '../src/lib/member-search';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Body,
  Button,
  Card,
  Field,
  Heading,
  Loading,
  Notice,
  Screen,
  Avatar,
  Badge,
  SectionTitle,
  RowList,
  ListItem,
} from '../src/components/ui';
import { Access } from '../src/features/access';
import { client } from '../src/lib/supabase';
import { errorMessage } from '../src/lib/validation';
type Member = ProfileNames & {
  id: string;
  student_id: string | null;
  class_name: string;
  avatar_id?: string | null;
  positionTitles?: string[];
  platform_roles: { role: string; office?: string } | null;
};
function PlainRows({ children }: React.PropsWithChildren) {
  return children;
}
const classic = process.env.EXPO_PUBLIC_COMMUNITY_CONTENT_V2 === '1';
const Rows = classic ? PlainRows : RowList;
const Item = classic ? Card : ListItem;
function Directory({
  bilingual,
  photos,
}: {
  bilingual: boolean;
  photos: boolean;
}) {
  const { t, language } = useLanguage();
  const width = useContentWidth();
  const generation = useRef(0);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [members, setMembers] = useState<Member[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    const requestId = ++generation.current;
    setBusy(true);
    setError('');
    try {
      let request = client()
        .from('profiles')
        .select(
          'id,display_name,student_id,class_name,platform_roles(*),memberships!inner(status)' +
            (bilingual ? ',name_zh,name_en' : '') +
            (photos ? ',avatar_id' : ''),
        )
        .eq('memberships.status', 'active')
        .eq('status', 'active')
        .order('student_id')
        .order('id')
        .range(page * 30, page * 30 + 29);
      const filter = memberSearchFilter(search, bilingual);
      if (filter) request = request.or(filter);
      const { data, error } = await request.returns<Member[]>();
      if (error) throw error;
      const rows = data ?? [];
      const positions = await memberPositions(rows.map((member) => member.id));
      if (requestId === generation.current)
        setMembers(
          rows.map((member) => ({
            ...member,
            positionTitles: positions
              .filter((pos) => pos.member_id === member.id)
              .map((pos) => pos.title),
          })),
        );
    } catch (error) {
      if (requestId !== generation.current) return;
      setError(errorMessage(error));
      setMembers([]);
    } finally {
      if (requestId === generation.current) setBusy(false);
    }
  }, [search, page, bilingual, photos]);
  // Remote query loading state is synchronized with its network request.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const counter = generation;
    return () => {
      counter.current++;
    };
  }, [load]);
  return (
    <>
      <Card>
        <SectionTitle icon="search">{t('Find your people')}</SectionTitle>
        <Field
          label={t('Search name or student ID')}
          value={query}
          onChangeText={setQuery}
          maxLength={100}
        />
        <Button
          title={t('Search members')}
          busy={busy}
          onPress={() => {
            if (page === 0 && search === query) void load();
            else {
              setPage(0);
              setSearch(query);
            }
          }}
        />
      </Card>
      {busy ? (
        <Loading />
      ) : error ? (
        <>
          <Notice error text={error} />
          <Button title={t('Retry')} onPress={() => void load()} />
        </>
      ) : (
        <>
          {members.length === 0 && <Notice text={t('No matching members.')} />}
          {members.length > 0 && (
            <Rows>
              {members.map((member) => (
                <Item key={member.id}>
                  <View
                    style={
                      width >= 840
                        ? {
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            paddingTop: 8,
                            gap: 8,
                          }
                        : { paddingTop: 8, gap: 8 }
                    }
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                        flex: width >= 840 ? 1 : undefined,
                        minWidth: 0,
                      }}
                    >
                      <Avatar
                        owner={member.id}
                        version={member.avatar_id}
                        name={profileName(member, language)}
                      />
                      <View style={{ flex: 1 }}>
                        <Heading>
                          {profileName(member, language) || member.student_id}
                        </Heading>
                        <PositionLabels titles={member.positionTitles ?? []} />
                      </View>
                    </View>
                    <Body>
                      {[member.student_id, member.class_name]
                        .filter(Boolean)
                        .join(' · ')}
                    </Body>
                    <Badge
                      label={t(
                        member.platform_roles?.role === 'super_admin'
                          ? officeLabel(member.platform_roles.office)
                          : member.platform_roles?.role === 'admin'
                            ? 'Admin'
                            : 'Member',
                      )}
                    />
                  </View>
                </Item>
              ))}
            </Rows>
          )}
          {page > 0 && (
            <Button
              title={t('Previous page')}
              variant="secondary"
              onPress={() => setPage(page - 1)}
            />
          )}
          {members.length === 30 && (
            <Button
              title={t('Next page')}
              variant="secondary"
              onPress={() => setPage(page + 1)}
            />
          )}
        </>
      )}
    </>
  );
}
export default function Members() {
  const { t } = useLanguage();
  return (
    <Screen
      layout="list"
      size="data"
      title={t('Member directory')}
      subtitle={t('Your club community')}
    >
      <Access route="members">
        {(identity) => (
          <Directory
            photos={identity.profile.avatar_id !== undefined}
            bilingual={hasBilingualNames(identity.profile)}
          />
        )}
      </Access>
      <Button
        title={t('Back')}
        variant="secondary"
        onPress={() => returnToSource('members')}
      />
    </Screen>
  );
}
