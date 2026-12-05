import {
  returnToSource,
  useRouteParams,
  useUpdateListParams,
} from '../src/navigation/history';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform } from 'react-native';
import { useSession } from '../src/features/session';
import { cacheResource } from '../src/features/resource-cache';
import {
  OfflineReading,
  useResourcesOffline,
} from '../src/features/resources-offline';
import {
  Badge,
  Body,
  Button,
  Card,
  CreationActions,
  Toolbar,
  RowList,
  ListItem,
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
  readResourceFile,
  loadResourceLibrary,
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
  const { page: pageParam } = useRouteParams('resources');
  const update = useUpdateListParams('resources');
  const page = Number(pageParam ?? 0);
  const setPage = (value: number) => update({ page: String(value) });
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

              {process.env.EXPO_PUBLIC_RESOURCE_SCOPE_V2 !== '1' &&
                library.data.groups.map((group) => (
                  <NavigationRow
                    key={group.id}
                    title={t('New resource for {group}').replace(
                      '{group}',
                      group.name,
                    )}
                    icon="book"
                    href={{
                      pathname: '/resource-editor',
                      params: { scope: group.id },
                    }}
                  />
                ))}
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
        <Toolbar label={t('Search learning resources')}>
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
        </Toolbar>
      </Card>
      {!library.data ? (
        <FetchState
          error={library.error && t(library.error)}
          retry={library.refresh}
        />
      ) : (
        <>
          {library.error && (
            <FetchState error={library.error} retry={library.refresh} />
          )}
          {library.updating && <Body>{t('Updating…')}</Body>}
          {!library.data.items.length && (
            <Card>
              <Body>{t('No resources on this page.')}</Body>
            </Card>
          )}
          {library.data.items.length > 0 && (
            <RowList>
              {library.data.items.slice(0, 20).map((item) => (
                <ListItem key={item.id}>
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
                </ListItem>
              ))}
            </RowList>
          )}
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

function ResourceDetail({
  item,
  account,
}: {
  item: Resource;
  account: string;
}) {
  const { t, dueLabel } = useLanguage();
  const { busy, start, finish } = useBusy();
  const [confirm, setConfirm] = useState(false);
  const url = item.url && safeResourceUrl(item.url);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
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
    <Card immediate>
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
      {Platform.OS === 'web' && item.group_id === null && (
        <Button
          title={t(saved ? 'Saved in this tab' : 'Save for offline reading')}
          variant="secondary"
          disabled={busy || saved}
          onPress={() =>
            void run(async () => {
              const ok = await cacheResource(account, async () => {
                const latest = (await loadResourceLibrary('', 0, item.id))
                  .items[0];
                if (!latest || latest.group_id !== null)
                  throw Error('Resource unavailable.');
                return {
                  id: latest.id,
                  revision: latest.revision,
                  title: latest.title,
                  description: latest.description,
                  ...(latest.filename
                    ? { file: await readResourceFile(latest) }
                    : {}),
                };
              });
              setSaved(ok);
            })
          }
        />
      )}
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

function Detail({ id, account }: { id: string; account: string }) {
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
      {library.error && (
        <FetchState error={library.error} retry={library.refresh} />
      )}
      {item ? (
        <ResourceDetail key={item.revision} item={item} account={account} />
      ) : (
        <Notice error text={t('Resource unavailable.')} />
      )}
    </>
  );
}

export default function Resources() {
  const { t } = useLanguage();
  const { id } = useLocalSearchParams();
  const validId = resourceId(id);
  const offline = useResourcesOffline();
  const { session, recovery } = useSession();
  if (offline && session && !recovery)
    return (
      <Screen title={t('Learning resources')}>
        <OfflineReading account={session.user.id} />
      </Screen>
    );
  return (
    <Screen
      layout={validId ? 'detail' : 'list'}
      immediate
      title={t('Learning resources')}
    >
      <Access route="resources">
        {({ profile }) =>
          validId ? (
            <Detail
              key={profile.id + validId}
              id={validId}
              account={profile.id}
            />
          ) : id === undefined ? (
            <ResourceList key={profile.id} />
          ) : (
            <Notice error text={t('Resource unavailable.')} />
          )
        }
      </Access>
      {id !== undefined && (
        <Button
          title={t('Back to resources')}
          variant="secondary"
          onPress={() => returnToSource('resources', '/resources')}
        />
      )}
    </Screen>
  );
}
