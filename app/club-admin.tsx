import { clubSection } from '../src/features/club/sections';
import { router, useLocalSearchParams } from 'expo-router';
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
    <Screen size="data" title={t('Club administration')}>
      <View style={{ alignSelf: 'flex-start' }}>
        <Button
          title={t('Back to home')}
          variant="secondary"
          onPress={() => router.replace('/(tabs)')}
        />
      </View>
      <Access admin signInParams={{ next: 'club-admin', section: selected }}>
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
