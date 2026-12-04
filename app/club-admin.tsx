import { returnToSource } from '../src/navigation/history';
import { clubSection } from '../src/features/club/sections';
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Access } from '../src/features/access';
import { ClubAdmin } from '../src/features/club/manage';
import { Button, Notice, Screen } from '../src/components/ui';
import { useLanguage } from '../src/locales/provider';
export default function AdminPage() {
  const { section } = useLocalSearchParams();
  const selected = clubSection(section);
  const { t } = useLanguage();
  return (
    <Screen
      layout="administration"
      size="data"
      title={t('Club administration')}
    >
      <View style={{ alignSelf: 'flex-start' }}>
        <Button
          title={t('Back')}
          variant="secondary"
          onPress={() => returnToSource('club-admin')}
        />
      </View>
      <Access route="club-admin">
        {(u) =>
          u.role === 'super_admin' ? (
            <ClubAdmin
              section={selected}
              key={u.profile.id}
              actor={u.profile.id}
            />
          ) : (
            <Notice error text={t('Full administrator required.')} />
          )
        }
      </Access>
    </Screen>
  );
}
