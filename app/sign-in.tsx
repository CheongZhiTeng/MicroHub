import { signinDestination } from '../src/navigation/routes';
import { useLanguage } from '../src/locales/provider';
import { useBusy } from '../src/features/busy';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import type { InputHandle } from '../src/components/ui';
import {
  Button,
  Card,
  Field,
  Notice,
  Screen,
  PasswordField,
} from '../src/components/ui';
import { useSession } from '../src/features/session';
import { client, configured } from '../src/lib/supabase';
import {
  errorMessage,
  isSchoolEmail,
  SCHOOL_EMAIL_HINT,
  normalizeEmail,
} from '../src/lib/validation';
import { en } from '../src/locales/en';
export default function SignIn() {
  const { t } = useLanguage();
  const params = useLocalSearchParams();
  const { session, recovery } = useSession();
  const passwordRef = useRef<InputHandle>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, start, finish } = useBusy();
  const [error, setError] = useState('');
  useEffect(() => {
    if (Platform.OS === 'web') performance.mark('microhub:sign-in-ready');
  }, []);
  if (!configured) return <Redirect href="/" />;
  if (recovery) return <Redirect href="/recover" />;
  if (session) return <Redirect href={signinDestination(params)} />;
  const login = async () => {
    setError('');
    if (!isSchoolEmail(normalizeEmail(email))) {
      setError(SCHOOL_EMAIL_HINT);
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }
    if (!start()) return;
    try {
      const { error } = await client().auth.signInWithPassword({
        email: normalizeEmail(email),
        password,
      });
      if (error) throw error;
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      finish();
    }
  };
  return (
    <Screen auth title={t('Welcome back')} subtitle={t(en.tagline)}>
      <Card>
        <Field
          label={t('School email')}
          value={email}
          onChangeText={setEmail}
          editable={!busy}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          placeholder="name@foonyewsa.edu.my"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
          autoCorrect={false}
        />
        <PasswordField
          inputRef={passwordRef}
          onSubmitEditing={() => void login()}
          label={t('Password')}
          value={password}
          onChangeText={setPassword}
          editable={!busy}
        />
        {Boolean(error) && <Notice error text={error} />}
        <Button
          fullWidth
          title={t('Sign in')}
          busy={busy}
          onPress={() => void login()}
        />
        <Button
          fullWidth
          title={t('Create a school account')}
          variant="ghost"
          busy={busy}
          onPress={() => router.push('/register')}
        />
        <Button
          fullWidth
          title={t('Reset password')}
          variant="ghost"
          busy={busy}
          onPress={() => router.push('/recover')}
        />
      </Card>
    </Screen>
  );
}
