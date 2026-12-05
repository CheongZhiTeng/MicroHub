import { Fragment } from 'react';
import { useLanguage } from '../locales/provider';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { Button, Loading, Notice } from '../components/ui';
import { useIdentity, type Identity } from './identity';
import { useSession } from './session';
import { routes, signInHref, type RouteId } from '../navigation/routes';
import { SignOut } from './account/sign-out';

function SignInRedirect({ route }: { route?: RouteId }) {
  const params = useLocalSearchParams();
  return <Redirect href={signInHref(route, params)} />;
}
export function Access({
  children,
  route,
  admin = false,
  member = false,
}: {
  children: (
    identity: Identity,
    refresh: () => Promise<void>,
  ) => React.ReactNode;
  route?: RouteId;
  admin?: boolean;
  member?: boolean;
}) {
  const { t } = useLanguage();
  const { session, loading: sessionLoading, recovery } = useSession();
  const { identity, loading, error, reload } = useIdentity();
  if (sessionLoading) return <Loading />;
  if (recovery) return <Redirect href="/recover" />;
  if (!session) return <SignInRedirect route={route} />;
  const level = route && routes[route].access;
  const requiresAdmin = admin || level === 'admin' || level === 'clubAdmin';
  const requiresMember = member || level === 'member' || requiresAdmin;
  if (loading && !identity) return <Loading />;
  if (error)
    return (
      <>
        <Notice error text={error} />
        <Button title={t('Retry')} onPress={() => void reload()} />
      </>
    );
  if (!identity || identity.profile.status !== 'active')
    return (
      <>
        <Notice
          error
          text={t(
            'Your account is unavailable. Contact your school administrator.',
          )}
        />
        <SignOut />
      </>
    );
  if (requiresMember && !identity.member)
    return <Notice text={t('An approved club membership is required.')} />;
  if (requiresAdmin && identity.role === 'member')
    return <Notice error text={t('Administrator access is required.')} />;
  return (
    <Fragment
      key={JSON.stringify([
        identity.profile.id,
        identity.role,
        identity.office,
        identity.member,
      ])}
    >
      {children(identity, reload)}
    </Fragment>
  );
}
