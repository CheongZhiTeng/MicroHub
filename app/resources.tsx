import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  Badge,
  Body,
  Button,
  Card,
  CreationActions,
  Field,
  NavigationRow,
  Notice,
  Screen,
  SectionTitle,
} from '../src/components/ui';
import { ConfirmDialog } from '../src/components/confirm-dialog';
import { Access } from '../src/features/access';
import { useBusy } from '../src/features/busy';
import { FetchState, Paging } from '../src/features/homework/controls';
import {
  openResource,
  resourceId,
  safeResourceUrl,
  useResources,
  withdrawResource,
  type Resource,
} from '../src/features/resources';
import { errorMessage } from '../src/lib/validation';
import { useLanguage } from '../src/locales/provider';

function ResourceList() {
  const { t } = useLanguage();
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const library = useResources(search, page);
  function submit(value: string) {
    setSearch(value.trim());
    setPage(0);
  }
  return (
    <>
      <Card>
        {library.data &&
          (library.data.can_publish_club || !!library.data.groups.length) && (
            <CreationActions>
              <Button
                title={t('New resource')}
                icon="book"
                onPress={() => router.push('/resource-editor')}
              />
            </CreationActions>
          )}
        <Field
          label={t('Search learning resources')}
          value={input}
          maxLength={120}
          onChangeText={setInput}
          onSubmitEditing={() => submit(input)}
          returnKeyType="search"
        />
        <Button
          title={t('Search')}
          variant="secondary"
          onPress={() => submit(input)}
        />
        {!!(input || search) && (
          <Button
            title={t('Clear search')}
            variant="ghost"
            onPress={() => {
              setInput('');
              submit('');
            }}
          />
        )}
      </Card>
      {!library.data ? (
        <FetchState
          error={library.error && t(library.error)}
          retry={library.refresh}
        />
      ) : (
        <>
          {!library.data.items.length && (
            <Card>
              <Body>{t('No resources on this page.')}</Body>
            </Card>
          )}
          {library.data.items.slice(0, 20).map((item) => (
            <Card key={item.id}>
              <Badge label={item.group_name ?? t('Big class')} />
              <NavigationRow
                title={item.title}
                icon="book"
                onPress={() =>
                  router.push({
                    pathname: '/resources',
                    params: { id: item.id },
                  })
                }
              />
              {!!item.description && <Body>{item.description}</Body>}
            </Card>
          ))}
          <Paging
            page={page}
            count={library.data.items.length}
            onChange={setPage}
          />
          <Button
            title={t('Refresh')}
            variant="ghost"
            onPress={library.refresh}
          />
        </>
      )}
    </>
  );
}

function ResourceDetail({ item }: { item: Resource }) {
  const { t, dueLabel } = useLanguage();
  const { busy, start, finish } = useBusy();
  const [confirm, setConfirm] = useState(false);
  const url = item.url && safeResourceUrl(item.url);
  const [error, setError] = useState('');
  async function run(action: () => Promise<void>) {
    if (!start()) return;
    setError('');
    try {
      await action();
    } catch (failure) {
      setConfirm(false);
      setError(errorMessage(failure));
    } finally {
      finish();
    }
  }
  return (
    <Card>
      <SectionTitle icon="book">{item.title}</SectionTitle>
      <Badge label={item.group_name ?? t('Big class')} />
      <Body>
        {t('Updated')} · {dueLabel(item.updated_at)}
      </Body>
      {!!item.description && <Body>{item.description}</Body>}
      {item.filename && <Body>{item.filename}</Body>}
      {url && <Body>{new URL(url).host}</Body>}
      <Button
        title={t(item.filename ? 'Download file' : 'Open link')}
        busy={busy}
        onPress={() => void run(() => openResource(item))}
      />
      {!!error && <Notice error text={t(error)} />}
      {item.can_manage && (
        <>
          <Button
            title={t('Edit resource')}
            variant="secondary"
            disabled={busy}
            onPress={() =>
              router.push({
                pathname: '/resource-editor',
                params: { id: item.id },
              })
            }
          />
          <Button
            title={t('Withdraw resource')}
            variant="ghost"
            disabled={busy}
            onPress={() => setConfirm(true)}
          />
          <ConfirmDialog
            visible={confirm}
            title={t('Withdraw this resource?')}
            message={t('Members will lose access to this resource.')}
            confirmTitle={t('Withdraw resource')}
            busy={busy}
            onCancel={() => setConfirm(false)}
            onConfirm={() =>
              void run(async () => {
                await withdrawResource(item);
                router.dismissTo('/resources');
              })
            }
          />
        </>
      )}
    </Card>
  );
}

function Detail({ id }: { id: string }) {
  const { t } = useLanguage();
  const library = useResources('', 0, id);
  if (!library.data)
    return (
      <FetchState
        error={library.error && t(library.error)}
        retry={library.refresh}
      />
    );
  const item = library.data.items[0];
  return (
    <>
      {item ? (
        <ResourceDetail key={item.revision} item={item} />
      ) : (
        <Notice error text={t('Resource unavailable.')} />
      )}
      <Button
        title={t('Back to resources')}
        variant="secondary"
        onPress={() => router.dismissTo('/resources')}
      />
    </>
  );
}

export default function Resources() {
  const { t } = useLanguage();
  const { id } = useLocalSearchParams();
  const validId = resourceId(id);
  return (
    <Screen title={t('Learning resources')}>
      <Access member signInParams={{ next: 'resources', id: validId }}>
        {({ profile }) =>
          validId ? (
            <Detail key={profile.id + validId} id={validId} />
          ) : id === undefined ? (
            <ResourceList key={profile.id} />
          ) : (
            <Notice error text={t('Resource unavailable.')} />
          )
        }
      </Access>
    </Screen>
  );
}
