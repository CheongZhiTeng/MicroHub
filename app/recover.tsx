import { useLanguage } from '../src/locales/provider';
import { useBusy } from '../src/features/busy';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import {
  Button,
  Card,
  Field,
  Heading,
  Notice,
  Screen,
  PasswordField,
} from '../src/components/ui';
import { useSession } from '../src/features/session';
import { client, passwordRecoveryClient } from '../src/lib/supabase';
import { readRecoveryLink } from '../src/lib/recovery-link';
import {
  errorMessage,
  isSchoolEmail,
  SCHOOL_EMAIL_HINT,
  validPassword,
  PASSWORD_RULE,
  normalizeEmail,
  validOtp,
} from '../src/lib/validation';

import { accountV2 } from '../src/features/account/layout';

const classic = accountV2('recover');
const expiredLink =
  'This recovery link is invalid or expired. Request a new code.';
const expiredCode =
  'This code is invalid or expired. Try again or request a new one.';

function invalidOtp(error: unknown) {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'otp_expired'
  );
}

export default function Recover() {
  const { t } = useLanguage();
  const { recovery, setRecovery, session } = useSession();
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [sent, setSent] = useState(false);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const { busy, start, finish } = useBusy();
  const [link] = useState(() =>
    Platform.OS !== 'web' || typeof window === 'undefined'
      ? null
      : readRecoveryLink(window.location.href),
  );
  const linkToken = useRef(link?.token);
  const [openingLink, setOpeningLink] = useState(Boolean(link?.token));
  const [message, setMessage] = useState(
    link && !link.token ? expiredLink : '',
  );
  const [failed, setFailed] = useState(false);
  const globallySignedOut = useRef(false);
  useEffect(() => {
    if (link)
      window.history.replaceState(window.history.state, '', link.location);
  }, [link]);
  const submit = async () => {
    if (!start()) return;
    setMessage('');
    setFailed(false);
    try {
      if (recovery) {
        if (!passwordSaved) {
          if (!validPassword(password)) throw new Error(PASSWORD_RULE);
          const { error } = await passwordRecoveryClient().auth.updateUser({
            password,
          });
          if (error) throw error;
          setPasswordSaved(true);
          setPassword('');
        }
        if (!globallySignedOut.current) {
          const { error } = await passwordRecoveryClient().auth.signOut({
            scope: 'global',
          });
          if (error) throw error;
          globallySignedOut.current = true;
        }
        if (session) {
          const { error } = await client().auth.signOut({ scope: 'local' });
          if (error) throw error;
        }
        setRecovery(false);
        router.replace('/sign-in');
      } else if (openingLink && linkToken.current) {
        const { error } = await passwordRecoveryClient().auth.verifyOtp({
          token_hash: linkToken.current,
          type: 'recovery',
        });
        if (error) {
          if (!invalidOtp(error)) throw error;
          linkToken.current = null;
          setOpeningLink(false);
          throw new Error(expiredLink);
        }
        linkToken.current = null;
        setOpeningLink(false);
        setRecovery(true);
      } else if (sent) {
        if (!validOtp(token))
          throw new Error('Enter the six-digit recovery code.');
        const { error } = await passwordRecoveryClient().auth.verifyOtp({
          email: normalizeEmail(email),
          token,
          type: 'recovery',
        });
        if (error) throw invalidOtp(error) ? new Error(expiredCode) : error;
        setToken('');
        setRecovery(true);
      } else {
        if (!isSchoolEmail(normalizeEmail(email)))
          throw new Error(SCHOOL_EMAIL_HINT);
        const { error } = await client().auth.resetPasswordForEmail(
          normalizeEmail(email),
        );
        if (error) throw error;
        setSent(true);
      }
    } catch (error) {
      setFailed(true);
      setMessage(errorMessage(error));
    } finally {
      finish();
    }
  };
  const cancel = async () => {
    if (!start()) return;
    try {
      if (recovery) {
        const { error } = await passwordRecoveryClient().auth.signOut({
          scope: 'local',
        });
        if (error) throw error;
      }
      setRecovery(false);
      router.replace('/sign-in');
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
      title={t('Reset your password')}
      subtitle={t('Use the code in your school email on this device.')}
    >
      <Card>
        {!classic && (
          <Heading>
            {t(
              recovery
                ? 'Choose a new password'
                : openingLink
                  ? 'Confirm your recovery link'
                  : sent
                    ? 'Enter your recovery code'
                    : 'Request a recovery code',
            )}
          </Heading>
        )}
        {recovery ? (
          passwordSaved ? (
            <Notice
              text={t(
                'Password saved. Finish signing out before signing in again.',
              )}
            />
          ) : (
            <PasswordField
              onSubmitEditing={() => void submit()}
              label={t('New password')}
              value={password}
              onChangeText={setPassword}
              editable={!busy}
              creating
            />
          )
        ) : openingLink ? (
          <Notice
            text={t('Continue to verify this link and choose a new password.')}
          />
        ) : (
          <>
            <Field
              label={t('School email')}
              value={email}
              onChangeText={setEmail}
              editable={!sent && !busy}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              autoCorrect={false}
              placeholder="name@foonyewsa.edu.my"
              returnKeyType="go"
              onSubmitEditing={() => {
                if (!busy && !sent) void submit();
              }}
            />
            {sent && (
              <>
                <Notice
                  text={t(
                    'If this account exists, a recovery code has been sent. It expires in 10 minutes.',
                  )}
                />
                <Field
                  label={t('Recovery code')}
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
            )}
          </>
        )}
        {Boolean(message) && (
          <Notice error={failed || message === expiredLink} text={t(message)} />
        )}
        <Button
          fullWidth
          title={
            recovery
              ? passwordSaved
                ? t('Retry sign out')
                : t('Save password and sign out')
              : openingLink
                ? t('Verify recovery link')
                : sent
                  ? t('Verify recovery code')
                  : t('Send recovery code')
          }
          busy={busy}
          onPress={() => void submit()}
        />
        {(sent || openingLink) && !recovery && (
          <Button
            fullWidth
            title={t('Request a new recovery code')}
            variant="ghost"
            busy={busy}
            onPress={() => {
              setSent(false);
              setOpeningLink(false);
              linkToken.current = null;
              setToken('');
              setMessage('');
              setFailed(false);
            }}
          />
        )}
        <Button
          fullWidth
          title={t('Back to sign in')}
          variant="ghost"
          busy={busy}
          onPress={() => void cancel()}
        />
      </Card>
    </Screen>
  );
}
