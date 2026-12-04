import { returnToSource } from '../src/navigation/history';
import { useLanguage } from '../src/locales/provider';
import { ThemePicker } from '../src/components/theme-picker';
import { router } from 'expo-router';
import { Access } from '../src/features/access';
import { Body, Button, Card, Screen, SectionTitle } from '../src/components/ui';
export default function Settings() {
  const { t } = useLanguage();
  return (
    <Screen
      layout="settings"
      title={t('Settings')}
      subtitle={t('Your MicroHub experience.')}
    >
      <Access route="settings">
        {() => (
          <>
            <Card>
              <SectionTitle icon="settings">
                {t('Appearance & language')}
              </SectionTitle>
              <Body>{t('Choose your look. System follows your device.')}</Body>
              <ThemePicker />
            </Card>
            <Card>
              <SectionTitle icon="shield">
                {t('Account & privacy')}
              </SectionTitle>
              <Body>
                {t(
                  'Your school email verifies your identity. Club access is managed separately by your administrators.              ',
                )}
              </Body>
              <Button
                title={t('Edit profile')}
                variant="secondary"
                onPress={() => router.push('/profile')}
              />
              <Button
                title={t('Privacy requests')}
                variant="secondary"
                onPress={() =>
                  router.push({
                    pathname: '/club-tools',
                    params: { section: 'privacy' },
                  })
                }
              />
            </Card>
          </>
        )}
      </Access>
      <Button
        title={t('Back to All Tools')}
        variant="secondary"
        onPress={() => returnToSource('settings')}
      />
    </Screen>
  );
}
