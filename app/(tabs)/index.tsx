import { Today } from '../../src/features/home/today';
import { PositionLabels } from '../../src/components/position-labels';
import { useMemberPositions } from '../../src/features/club/positions';
import { profileName } from '../../src/lib/profile-name';
import { useLanguage } from '../../src/locales/provider';
import {
  ClubHeader,
  ClubOverview,
  IdentityStats,
} from '../../src/components/dashboard';
import { Redirect, router } from 'expo-router';
import {
  Button,
  Card,
  Heading,
  NavigationRow,
  Loading,
  Notice,
  Screen,
} from '../../src/components/ui';
import { useIdentity } from '../../src/features/identity';
import { Membership } from '../../src/features/account/membership';
import { SignOut } from '../../src/features/account/sign-out';
import { accountV2 } from '../../src/features/account/layout';
import { useSession } from '../../src/features/session';
export default function Home() {
  const { t, language } = useLanguage();
  const { identity, loading, error, reload } = useIdentity();
  const { session, recovery, loading: sessionLoading } = useSession();
  const positions = useMemberPositions(
    identity?.member && identity.profile.status === 'active'
      ? identity.profile.id
      : undefined,
  );
  const legacyHome = process.env.EXPO_PUBLIC_HOME_V2 === '1';
  const name = identity ? profileName(identity.profile, language) : '';
  if (sessionLoading)
    return (
      <Screen title={t('Welcome to your club')}>
        <Loading />
      </Screen>
    );
  if (recovery) return <Redirect href="/recover" />;
  if (!session) return <Redirect href="/sign-in" />;
  if (!accountV2('membership') && identity?.profile.status === 'suspended')
    return (
      <Screen auth title={t('Account suspended')}>
        <Notice
          error
          text={t(
            'Your account is suspended. Contact your school club administrator.',
          )}
        />
        <SignOut />
      </Screen>
    );
  if (
    !accountV2('membership') &&
    identity &&
    !identity.member &&
    identity.profile.status === 'active'
  )
    return (
      <Screen layout="settings" title={t('Club membership')}>
        <Membership
          key={identity.profile.id}
          identity={identity}
          reload={reload}
        />
        <SignOut />
      </Screen>
    );
  return (
    <Screen
      layout="dashboard"
      dashboard
      size="workspace"
      header={<ClubHeader identity={identity} />}
      title={
        name
          ? t('Welcome back, {name}!').replace('{name}', name)
          : t('Welcome to your club')
      }
    >
      <PositionLabels
        titles={(positions.data ?? []).map((position) => position.title)}
      />
      {loading ? (
        <Loading />
      ) : error ? (
        <>
          <Notice error text={error} />
          <Button title={t('Retry')} onPress={() => void reload()} />
        </>
      ) : (
        identity && (
          <>
            {identity.profile.status === 'suspended' ? (
              <Card>
                <Notice
                  error
                  text={t(
                    'Your account is suspended. Contact your school club administrator.',
                  )}
                />
              </Card>
            ) : !identity.member ? (
              <Membership
                key={identity.profile.id}
                identity={identity}
                reload={reload}
              />
            ) : (
              <>
                {legacyHome ? (
                  <ClubOverview teach={identity.role === 'super_admin'} />
                ) : (
                  <Today
                    key={JSON.stringify([
                      identity.profile.id,
                      identity.role,
                      identity.office,
                    ])}
                    identity={identity}
                  />
                )}

                <IdentityStats identity={identity} />
                <Card>
                  <Heading>{t('Your community')}</Heading>
                  <NavigationRow
                    icon="members"
                    title={t('Meet the members')}
                    onPress={() => router.push('/members')}
                  />
                  {legacyHome && identity.role !== 'member' && (
                    <NavigationRow
                      icon="shield"
                      title={t('Review membership applications')}
                      onPress={() => router.push('/administration')}
                    />
                  )}
                </Card>
              </>
            )}
          </>
        )
      )}
    </Screen>
  );
}
