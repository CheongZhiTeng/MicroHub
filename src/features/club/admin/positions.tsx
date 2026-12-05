import { uuid } from 'expo';
import { useState } from 'react';
import { ConfirmDialog } from '../../../components/confirm-dialog';
import {
  Body,
  Button,
  Card,
  Field,
  Heading,
  Notice,
} from '../../../components/ui';
import { useLanguage } from '../../../locales/provider';
import { useHomeworkAction } from '../../homework/api';
import { Choices, FetchState, Messages } from '../../homework/controls';

import { positionTitle } from '../positions';
import { clubRpc, usePositions, type Position } from './data';
export function Positions() {
  const { t, language } = useLanguage(),
    q = usePositions(),
    act = useHomeworkAction();
  const [edit, setEdit] = useState<Position | null>(null),
    [name, setName] = useState(''),
    [nameZh, setNameZh] = useState(''),
    [active, setActive] = useState(true);
  const bilingual = q.data?.bilingual ?? false;
  return (
    <>
      <Button
        title={t('New position')}
        disabled={!q.data}
        onPress={() => {
          setEdit({ id: uuid.v4(), title: '', active: true });
          setName('');
          setNameZh('');
          setActive(true);
        }}
      />
      {q.data && !bilingual && (
        <Notice text={t('Chinese position names require a database update.')} />
      )}
      {!q.data ? (
        <FetchState error={q.error} retry={q.refresh} />
      ) : !q.data.items.length ? (
        <Body>{t('No committee positions yet.')}</Body>
      ) : (
        q.data.items.map((x) => (
          <Card key={x.id}>
            <Heading>{positionTitle(x, language)}</Heading>
            {!!x.title_zh && x.title_zh !== x.title && (
              <Body>{language === 'zh' ? x.title : x.title_zh}</Body>
            )}
            {x.active ? (
              <Button
                title={t('Edit position')}
                onPress={() => {
                  setEdit(x);
                  setName(x.title);
                  setNameZh(x.title_zh ?? '');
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
        disabled={
          !name.trim() ||
          (bilingual && (active || !!edit?.title_zh) && !nameZh.trim())
        }
        confirmTitle={t('Save')}
        onConfirm={() =>
          void act.run(async () => {
            if (!edit) return;
            const record = {
              p_id: edit.id,
              p_previous: edit.title || null,
              p_active: active,
            };
            if (bilingual) {
              await clubRpc('club_position_save_bilingual', {
                ...record,
                p_title_en: name.trim(),
                p_title_zh: nameZh.trim() || null,
                p_previous_zh: edit.title_zh ?? null,
              });
            } else {
              await clubRpc('club_position_save', {
                ...record,
                p_title: name.trim(),
              });
            }
            setEdit(null);
            await q.refresh();
          })
        }
      >
        <Field
          label={t(bilingual ? 'English position name' : 'Position name')}
          value={name}
          onChangeText={setName}
          maxLength={80}
        />
        {bilingual && (
          <Field
            label={t('Chinese position name')}
            value={nameZh}
            onChangeText={setNameZh}
            maxLength={80}
          />
        )}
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
