import { returnToSource, useRouteParams } from '../src/navigation/history';
import { clubSection } from '../src/features/club/sections';
import { View } from 'react-native';
import { Access } from '../src/features/access';
import { ClubAdmin } from '../src/features/club/manage';
import { clubLabel } from '../src/features/club/admin/data';
import { Button, Notice, Screen } from '../src/components/ui';
import { useLanguage } from '../src/locales/provider';
export default function AdminPage() {
  const { section, filter } = useRouteParams('club-admin');
  const selected = clubSection(section);
  const { t } = useLanguage();
  return (
    <Screen
      layout="administration"
      size="data"
      title={t('Club administration')}
      subtitle={selected === 'overview' ? undefined : t(clubLabel(selected))}
    >
      <View style={{ alignSelf: 'flex-start' }}>
        <Button
          title={t('Back')}
          variant="secondary"
          onPress={() =>
            returnToSource(
              'club-admin',
              selected === 'overview' ? '/management' : '/club-admin',
            )
          }
        />
      </View>
      <Access route="club-admin">
        {(u) =>
          u.role === 'super_admin' ? (
            <ClubAdmin
              section={selected}
              key={u.profile.id}
              actor={u.profile.id}
              initial={
                selected === 'invites'
                  ? filter === 'available'
                    ? filter
                    : ''
                  : filter === 'available'
                    ? ''
                    : (filter ?? '')
              }
            />
          ) : (
            <Notice error text={t('Full administrator required.')} />
          )
        }
      </Access>
    </Screen>
  );
}
