import {
  returnToSource,
  useRouteParams,
  useUpdateListParams,
} from '../src/navigation/history';
import { router } from 'expo-router';

import {
  Badge,
  Body,
  Button,
  Card,
  CreationActions,
  SectionTitle,
  Screen,
} from '../src/components/ui';
import { ClassScope } from '../src/features/class-scope';
import { Access } from '../src/features/access';
import {
  announcementsPageSize,
  useAnnouncements,
} from '../src/features/announcements';

import { FetchState, Paging } from '../src/features/homework/controls';

import { useLanguage } from '../src/locales/provider';

function Feed() {
  const params = useRouteParams('announcements');
  const scope = params.scope ?? 'all';
  const { t, dueLabel } = useLanguage();
  const update = useUpdateListParams('announcements');
  const page = Number(params.page ?? 0);
  const setPage = (value: number) => update({ page: String(value) });
  const feed = useAnnouncements(page, false, scope);
  if (!feed.data)
    return (
      <>
        <ClassScope
          value={scope}
          change={(scope) => update({ scope, page: '0' })}
        />
        <FetchState error={feed.error} retry={feed.refresh} />
      </>
    );
  const { items, groups, can_publish_club } = feed.data;
  return (
    <>
      <Card>
        {(can_publish_club || groups.length > 0) && (
          <CreationActions>
            <Button
              title={t('New announcement')}
              icon="announcement"
              onPress={() =>
                router.push({
                  pathname: '/announcement-editor',
                  params: { scope },
                })
              }
            />
          </CreationActions>
        )}
        <ClassScope
          value={scope}
          change={(scope) => update({ scope, page: '0' })}
          groups={groups}
        />
      </Card>

      {!items.length && (
        <Card>
          <Body>{t('No announcements on this page.')}</Body>
        </Card>
      )}
      {items.slice(0, announcementsPageSize).map((item) => (
        <Card key={item.id}>
          <SectionTitle icon="announcement">{item.title}</SectionTitle>
          <Badge label={item.group_name ?? t('Big class')} />
          <Body>
            {t('Published')} · {dueLabel(item.published_at)}
          </Body>
          <Body>{item.body}</Body>
        </Card>
      ))}
      <Paging
        page={page}
        count={items.length}
        onChange={(next) => {
          setPage(next);
        }}
      />
      <Button
        title={t('Refresh announcements')}
        variant="ghost"
        onPress={() => void feed.refresh()}
      />
    </>
  );
}
export default function Announcements() {
  const { t } = useLanguage();
  return (
    <Screen layout="list" title={t('Announcements')}>
      <Access route="announcements">
        {({ profile }) => <Feed key={profile.id} />}
      </Access>
      <Button
        title={t('Back')}
        variant="secondary"
        onPress={() => returnToSource('announcements')}
      />
    </Screen>
  );
}
