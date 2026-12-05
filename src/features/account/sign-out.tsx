import { router } from 'expo-router';
import { useState } from 'react';
import { Button, Card, Notice } from '../../components/ui';
import { useLanguage } from '../../locales/provider';
import { client } from '../../lib/supabase';
import { errorMessage } from '../../lib/validation';
import { useBusy } from '../busy';
import { useSession } from '../session';

export function SignOut() {
  const { t } = useLanguage();
  const { session, recovery } = useSession();
  const { busy, start, finish } = useBusy();
  const [error, setError] = useState('');
  if (!session || recovery) return null;
  async function signOut() {
    if (!start()) return;
    setError('');
    try {
      const { error } = await client().auth.signOut({ scope: 'local' });
      if (error) throw error;
      router.replace('/sign-in');
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      finish();
    }
  }
  return (
    <Card>
      <Button
        icon="logout"
        title={t('Sign out of this device')}
        variant="secondary"
        busy={busy}
        onPress={() => void signOut()}
      />
      {!!error && <Notice error text={error} />}
    </Card>
  );
}
