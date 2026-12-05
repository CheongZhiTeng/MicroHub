import { useLanguage } from '../src/locales/provider';
import { useBusy } from '../src/features/busy';
import { Redirect, router } from 'expo-router';
import { useRef, useState } from 'react';
import type { InputHandle } from '../src/components/ui';
import {
  Button,
  Card,
  Field,
  Notice,
  Screen,
  PasswordField,
  AuthSteps,
  Body,
} from '../src/components/ui';
import { client } from '../src/lib/supabase';
import { accountV2 } from '../src/features/account/layout';
import { useSession } from '../src/features/session';
import {
  errorMessage,
  isSchoolEmail,
  SCHOOL_EMAIL_HINT,
  validPassword,
  PASSWORD_RULE,
  normalizeEmail,
  validOtp,
} from '../src/lib/validation';
export default function Register() {
  const { t } = useLanguage();
  const { recovery } = useSession();
  const passwordRef = useRef<InputHandle>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState('');
  const [sent, setSent] = useState(false);
  const { busy, start, finish } = useBusy();
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  if (recovery) return <Redirect href="/recover" />;
  const submit = async () => {
    setMessage('');
    setFailed(false);
    if (!start()) return;
    try {
      if (!isSchoolEmail(normalizeEmail(email)))
        throw new Error(SCHOOL_EMAIL_HINT);
      if (sent) {
        if (!validOtp(token))
          throw new Error('Enter the six-digit verification code.');
        const { error } = await client().auth.verifyOtp({
          email: normalizeEmail(email),
          token,
          type: 'signup',
        });
        if (error?.code === 'otp_expired') {
          throw new Error(
            'This code is invalid or expired. Try again or request a new one.',
          );
        }
        if (error) throw error;
        router.replace('/');
      } else {
        if (!validPassword(password)) throw new Error(PASSWORD_RULE);
        const { error } = await client().auth.signUp({
          email: normalizeEmail(email),
          password,
        });
        if (error) throw error;
        setEmail(normalizeEmail(email));
        setSent(true);
        setPassword('');
      }
    } catch (error) {
      setFailed(true);
      setMessage(errorMessage(error));
    } finally {
      finish();
    }
  };
  const resend = async () => {
    if (!start()) return;
    setMessage('');
    setFailed(false);
    try {
      const { error } = await client().auth.resend({
        type: 'signup',
        email: normalizeEmail(email),
      });
      if (error) throw error;
      setToken('');
      setMessage('A new code has been requested. Check your inbox.');
    } catch (error) {
      setFailed(true);
      setMessage(errorMessage(error));
    } finally {
      finish();
    }
  };
  return (
    <Screen
      auth
      title={sent ? t('Verify your email') : t('Join your club')}
      subtitle={t(
        sent && !accountV2('register')
          ? 'Check your school email to finish creating your account.'
          : 'Your school email establishes your identity. Membership is approved separately.',
      )}
    >
      <Card>
        <AuthSteps step={sent ? 2 : 1} />
        <Field
          label={t('School email')}
          value={email}
          onChangeText={setEmail}
          editable={!sent && !busy}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          placeholder="name@foonyewsa.edu.my"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
          autoCorrect={false}
        />
        {sent ? (
          <>
            <Notice
              text={t(
                'Check your school inbox for a six-digit code. Codes expire after 10 minutes.',
              )}
            />
            <Field
              label={t('Verification code')}
              editable={!busy}
              value={token}
              onChangeText={(value) =>
                setToken(value.replace(/\D/g, '').slice(0, 6))
              }
              returnKeyType="done"
              onSubmitEditing={() => {
                if (!busy) void submit();
              }}
              keyboardType="number-pad"
              autoComplete="one-time-code"
            />
          </>
        ) : (
          <PasswordField
            inputRef={passwordRef}
            onSubmitEditing={() => void submit()}
            label={t('Password (8–128 characters)')}
            value={password}
            onChangeText={setPassword}
            editable={!busy}
            creating
          />
        )}
        {Boolean(message) && <Notice error={failed} text={message} />}
        {failed &&
          message.toLowerCase().includes('sending confirmation email') && (
            <Body>
              {t(
                'We couldn’t deliver your code. Contact your club administrator for help with verification emails.            ',
              )}
            </Body>
          )}
        <Button
          fullWidth
          title={sent ? t('Verify email') : t('Create account')}
          busy={busy}
          onPress={() => void submit()}
        />
        {sent && (
          <Button
            fullWidth
            title={t('Resend code')}
            variant="ghost"
            busy={busy}
            onPress={() => void resend()}
          />
        )}
        <Button
          fullWidth
          title={
            sent
              ? t('Use a different email')
              : t('I already have a verification code')
          }
          variant="ghost"
          busy={busy}
          onPress={() => {
            setMessage('');
            setFailed(false);
            setToken('');
            if (sent) {
              setSent(false);
              return;
            }
            if (!isSchoolEmail(normalizeEmail(email))) {
              setFailed(true);
              setMessage('Enter your school email first.');
              return;
            }
            setEmail(normalizeEmail(email));
            setPassword('');
            setSent(true);
          }}
        />
        <Button
          fullWidth
          title={t('Back to sign in')}
          variant="ghost"
          busy={busy}
          onPress={() => router.replace('/sign-in')}
        />
      </Card>
    </Screen>
  );
}
