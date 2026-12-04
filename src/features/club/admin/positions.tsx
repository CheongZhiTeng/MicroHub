import { uuid } from 'expo';
import { useState } from 'react';
import { ConfirmDialog } from '../../../components/confirm-dialog';
import { Body, Button, Card, Field, Heading } from '../../../components/ui';
import { useLanguage } from '../../../locales/provider';
import { useHomeworkAction } from '../../homework/api';
import { Choices, FetchState, Messages } from '../../homework/controls';

import { clubRpc, usePositions, type Position } from './data';
export function Positions() {
  const { t } = useLanguage(),
    q = usePositions(),
    act = useHomeworkAction();
  const [edit, setEdit] = useState<Position | null>(null),
    [name, setName] = useState(''),
    [active, setActive] = useState(true);
  return (
    <>
      <Button
        title={t('New position')}
        onPress={() => {
          setEdit({ id: uuid.v4(), title: '', active: true });
          setName('');
          setActive(true);
        }}
      />
      {!q.data ? (
        <FetchState error={q.error} retry={q.refresh} />
      ) : (
        q.data.map((x) => (
          <Card key={x.id}>
            <Heading>{x.title}</Heading>
            {x.active ? (
              <Button
                title={t('Edit position')}
                onPress={() => {
                  setEdit(x);
                  setName(x.title);
                  setActive(true);
                }}
              />
            ) : (
              <Body>{t('Inactive')}</Body>
            )}
          </Card>
        ))
      )}
      <ConfirmDialog
        visible={!!edit}
        danger={!active}
        title={t(edit?.title ? 'Edit position' : 'New position')}
        busy={act.busy}
        onCancel={() => setEdit(null)}
        disabled={!name.trim()}
        confirmTitle={t('Save')}
        onConfirm={() =>
          void act.run(async () => {
            await clubRpc('club_position_save', {
              p_id: edit!.id,
              p_title: name,
              p_previous: edit!.title || null,
              p_active: active,
            });
            setEdit(null);
            await q.refresh();
          })
        }
      >
        <Field
          label={t('Position name')}
          value={name}
          onChangeText={setName}
          maxLength={80}
        />
        {!!edit?.title && (
          <Choices
            items={[
              ['active', t('Active')],
              ['inactive', t('Inactive')],
            ]}
            value={active ? 'active' : 'inactive'}
            onChange={(v) => setActive(v === 'active')}
          />
        )}
        <Messages action={act} />
      </ConfirmDialog>
    </>
  );
}
