import { useCallback, useState } from 'react';
import { Button, Card, Field, Heading } from '../../../components/ui';
import { client } from '../../../lib/supabase';
import { useLanguage } from '../../../locales/provider';
import { useFocusedQuery } from '../../focused-query';
import { useHomeworkAction } from '../../homework/api';
import { FetchState, Messages } from '../../homework/controls';
import { ProfilePhoto } from '../../profile-photo';

import { clubRpc, type Club } from './data';
export function Settings({ actor }: { actor: string }) {
  const { t } = useLanguage();
  const q = useFocusedQuery(
    useCallback(async () => {
      const { data, error } = await client()
        .from('club_settings')
        .select('*')
        .single();
      if (error) throw error;
      return data as Club;
    }, []),
  );
  if (!q.data) return <FetchState error={q.error} retry={q.refresh} />;
  return (
    <Card>
      <Heading>{t('Club settings')}</Heading>
      <ClubForm
        key={q.data.updated_at}
        actor={actor}
        club={q.data}
        refresh={q.refresh}
      />
    </Card>
  );
}
function ClubForm({
  actor,
  club,
  refresh,
}: {
  actor: string;
  club: Club;
  refresh: () => Promise<void>;
}) {
  const { t } = useLanguage(),
    act = useHomeworkAction(),
    [name, setName] = useState(club.name),
    [desc, setText] = useState(club.description);
  return (
    <>
      <ProfilePhoto
        club
        profile={{ id: club.logo_owner ?? actor, avatar_id: club.logo_id }}
        name={club.name}
        refresh={refresh}
      />
      <Field
        label={t('Club name')}
        value={name}
        onChangeText={setName}
        maxLength={100}
      />
      <Field
        label={t('Description')}
        value={desc}
        onChangeText={setText}
        multiline
        maxLength={2000}
      />
      <Button
        title={t('Save')}
        disabled={!name.trim()}
        busy={act.busy}
        onPress={() =>
          void act.run(async () => {
            await clubRpc('update_club', {
              p_name: name.trim(),
              p_description: desc.trim(),
            });
            await refresh();
            return 'Saved';
          })
        }
      />
      <Messages action={act} />
    </>
  );
}
