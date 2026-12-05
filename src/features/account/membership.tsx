import { router } from 'expo-router';
import { useState } from 'react';
import {
  Body,
  Button,
  Card,
  Field,
  Heading,
  Notice,
} from '../../components/ui';
import { client } from '../../lib/supabase';
import { hasBilingualNames } from '../../lib/profile-name';
import { errorMessage } from '../../lib/validation';
import { useLanguage } from '../../locales/provider';
import { useBusy } from '../busy';
import type { Identity } from '../identity';
import { accountV2 } from './layout';

export function Membership({
  identity,
  reload,
}: {
  identity: Identity;
  reload: () => Promise<void>;
}) {
  const { t } = useLanguage();
  const classic = accountV2('membership');
  const { busy, start, finish } = useBusy();
  const [message, setMessage] = useState('');
  const [invite, setInvite] = useState('');
  const apply = async (redeem = false) => {
    if (!start()) return;
    setMessage('');
    try {
      const { error } = redeem
        ? await client().rpc('club_invite_redeem', { p_code: invite.trim() })
        : await client().rpc('apply_for_membership');
      if (error) throw error;
      setInvite('');
      await reload();
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      finish();
    }
  };
  return (
    <Card>
      <Heading>
        {t(
          classic
            ? 'Become a member'
            : identity.application === 'pending'
              ? 'Membership under review'
              : identity.application === 'rejected'
                ? 'Membership application declined'
                : 'Become a member',
        )}
      </Heading>
      {(classic || identity.application !== 'pending') && (
        <>
          <Body>
            {t(
              hasBilingualNames(identity.profile)
                ? 'Complete your profile, then request approval from a club administrator.'
                : 'Enter your name and class before applying for membership.',
            )}
          </Body>
          <Button
            title={t('Edit profile')}
            variant="secondary"
            onPress={() => router.push('/profile')}
          />
        </>
      )}
      {identity.office !== undefined && (
        <>
          <Field
            editable={!busy}
            autoCapitalize="none"
            autoCorrect={false}
            label={t('Invitation code')}
            value={invite}
            onChangeText={setInvite}
            maxLength={64}
          />
          <Button
            title={t('Join with invitation')}
            disabled={!invite.trim()}
            busy={busy}
            onPress={() => void apply(true)}
          />
        </>
      )}
      {identity.application === 'pending' ? (
        <>
          <Notice text={t('Your application is waiting for review.')} />
          <Button
            title={t('Check application status')}
            variant="secondary"
            onPress={() => void reload()}
          />
        </>
      ) : (
        <>
          {identity.application === 'rejected' && (
            <Notice
              text={t(
                'Your previous application was declined. Contact your administrator or apply again after 24 hours.',
              )}
            />
          )}
          <Button
            title={t('Apply for membership')}
            busy={busy}
            onPress={() => void apply()}
          />
        </>
      )}
      {message && <Notice error text={t(message)} />}
    </Card>
  );
}
