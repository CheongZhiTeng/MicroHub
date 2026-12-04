import { returnToSource, useRouteParams } from '../src/navigation/history';
import {
  Badge,
  Body,
  Button,
  Card,
  Screen,
  SectionTitle,
} from '../src/components/ui';
import { Access } from '../src/features/access';
import { useToolBoard, type ToolSection } from '../src/features/club-tools/api';
import { PollBoard } from '../src/features/club-tools/polls';
import { TaskBoard } from '../src/features/club-tools/tasks';
import { PrivacyBoard } from '../src/features/club-tools/privacy';
import { ToolRefresh } from '../src/features/club-tools/controls';
import { FetchState } from '../src/features/homework/controls';
import { useLanguage } from '../src/locales/provider';

const titles: Record<ToolSection, string> = {
  polls: 'Polls & surveys',
  tasks: 'Committee tasks',
  rewards: 'Points & badges',
  privacy: 'Privacy requests',
};
const badges = [
  { count: 1, name: 'First check-in' },
  { count: 5, name: 'Five sessions' },
  { count: 10, name: 'Ten sessions' },
];
function Rewards() {
  const { t } = useLanguage();
  const rewards = useToolBoard('rewards');
  if (!rewards.data)
    return (
      <FetchState
        error={rewards.error && t(rewards.error)}
        retry={rewards.refresh}
      />
    );
  const { attendance, points } = rewards.data;
  return (
    <Card>
      <SectionTitle icon="attendance">
        {points} {t('points')}
      </SectionTitle>
      <Body>
        {t('Verified attendance')} · {attendance}
      </Body>
      <Body>
        {t(
          'You earn 10 points for each completed session where you were present or late.',
        )}
      </Body>
      {badges.map(
        ({ count, name }) =>
          attendance >= count && <Badge key={name} label={t(name)} />,
      )}
      {attendance === 0 && (
        <Body>{t('Your first badge unlocks after one verified session.')}</Body>
      )}
      <ToolRefresh refresh={rewards.refresh} />
    </Card>
  );
}
const panels = {
  polls: PollBoard,
  tasks: TaskBoard,
  rewards: Rewards,
  privacy: PrivacyBoard,
};
export default function ClubTools() {
  const { t } = useLanguage();
  const route = useRouteParams('club-tools');
  const section: ToolSection =
    route.section === 'tasks' ||
    route.section === 'rewards' ||
    route.section === 'privacy'
      ? route.section
      : 'polls';
  const Panel = panels[section];
  return (
    <Screen
      layout={
        section === 'privacy' || section === 'rewards' ? 'settings' : 'list'
      }
      title={t(titles[section])}
    >
      <Access member={section !== 'privacy'} route="club-tools">
        {({ profile }) =>
          section === 'tasks' ? (
            <TaskBoard key={profile.id + (route.id ?? '')} target={route.id} />
          ) : (
            <Panel key={profile.id + section} />
          )
        }
      </Access>
      <Button
        title={t('Back')}
        variant="secondary"
        onPress={() =>
          returnToSource(
            'club-tools',
            section === 'privacy' || section === 'rewards'
              ? '/settings'
              : '/community',
          )
        }
      />
    </Screen>
  );
}
