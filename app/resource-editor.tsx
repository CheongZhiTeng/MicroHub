import { EditorActions } from '../src/components/layouts/editor-actions';
import { returnToSource, useRouteParams } from '../src/navigation/history';
import { router, useLocalSearchParams } from 'expo-router';
import { uuid } from 'expo';
import { useRef, useState } from 'react';
import {
  Body,
  Button,
  Card,
  Field,
  Notice,
  Screen,
} from '../src/components/ui';
import { Access } from '../src/features/access';
import { useBusy } from '../src/features/busy';
import { useFormExit } from '../src/features/form-exit';
import { Choices, FetchState } from '../src/features/homework/controls';
import {
  pickResourceFile,
  resourceId,
  safeResourceUrl,
  saveResource,
  useResources,
  type Resource,
  type ResourceFile,
} from '../src/features/resources';
import { errorMessage } from '../src/lib/validation';
import { useLanguage } from '../src/locales/provider';

function Compose({
  audiences,
  item,
  scope,
}: {
  audiences: [string, string][];
  item?: Resource;
  scope?: string;
}) {
  const { t } = useLanguage();
  const [initialAudience] = useState(() =>
    item
      ? (item.group_id ?? 'big')
      : process.env.EXPO_PUBLIC_RESOURCE_SCOPE_V2 !== '1' &&
          audiences.some(([id]) => id === scope)
        ? scope!
        : '',
  );
  const [audience, setAudience] = useState(initialAudience);
  const [kind, setKind] = useState(item?.filename ? 'file' : 'link');
  const [title, setTitle] = useState(item?.title ?? '');
  const [description, setDescription] = useState(item?.description ?? '');
  const [link, setLink] = useState(item?.url ?? '');
  const [file, setFile] = useState<ResourceFile>();
  const [error, setError] = useState('');
  const { busy, start, finish } = useBusy();
  const request = useRef<{
    values: string;
    file?: ResourceFile;
    id: string;
  } | null>(null);
  const exit = useFormExit(
    title !== (item?.title ?? '') ||
      description !== (item?.description ?? '') ||
      link !== (item?.url ?? '') ||
      audience !== initialAudience ||
      kind !== (item?.filename ? 'file' : 'link') ||
      !!file,
  );
  const hasAudience = audiences.some(([id]) => id === audience);
  const url = kind === 'link' ? safeResourceUrl(link.trim()) : null;
  const attached = kind === 'file' ? file : undefined;
  const canSave =
    hasAudience &&
    !!title.trim() &&
    (kind === 'link' ? !!url : !!(file || item?.filename));
  async function pick() {
    if (!start()) return;
    setError('');
    try {
      const picked = await pickResourceFile();
      if (picked) setFile(picked);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      finish();
    }
  }

  async function save() {
    if (!canSave || !start()) return;
    setError('');
    const values = JSON.stringify([
      audience,
      title.trim(),
      description.trim(),
      url,
    ]);
    if (request.current?.values !== values || request.current.file !== attached)
      request.current = { values, file: attached, id: item?.id ?? uuid.v4() };
    const { id } = request.current;
    try {
      await saveResource(
        id,
        item?.revision ?? 0,
        audience,
        title.trim(),
        description.trim(),
        url,
        attached,
      );
      exit.finish();
      router.dismissTo({ pathname: '/resources', params: { id } });
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      finish();
    }
  }
  return (
    <Card>
      {exit.dialog}
      <Body>{t('Recipients')}</Body>
      <Choices
        items={audiences}
        value={audience}
        onChange={setAudience}
        disabled={busy}
      />
      <Field
        label={t('Title')}
        value={title}
        onChangeText={setTitle}
        maxLength={160}
        editable={!busy}
      />
      <Field
        label={t('Description')}
        value={description}
        onChangeText={setDescription}
        maxLength={2000}
        multiline
        editable={!busy}
      />
      <Body>{t('Resource type')}</Body>
      <Choices
        items={[
          ['link', t('Link')],
          ['file', t('File')],
        ]}
        value={kind}
        onChange={setKind}
        disabled={busy}
      />
      {kind === 'link' ? (
        <Field
          label={t('HTTPS link')}
          value={link}
          onChangeText={setLink}
          maxLength={2048}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          editable={!busy}
          error={
            link.trim() && !url ? t('Enter a valid HTTPS link.') : undefined
          }
        />
      ) : (
        <>
          <Body>{t('PDF, PNG, JPEG or text · Up to 5 MB')}</Body>
          {(file || item?.filename) && (
            <Body>{file?.name ?? item?.filename}</Body>
          )}
          <Button
            title={t(file || item?.filename ? 'Replace file' : 'Choose file')}
            variant="secondary"
            disabled={busy}
            onPress={() => void pick()}
          />
        </>
      )}
      {!!error && <Notice error text={t(error)} />}
      <EditorActions>
        <Button
          title={t(item ? 'Save changes' : 'Publish resource')}
          disabled={!canSave}
          busy={busy}
          onPress={() => void save()}
        />
        <Button
          title={t('Cancel')}
          variant="ghost"
          disabled={busy}
          onPress={() => returnToSource('resource-editor')}
        />
      </EditorActions>
    </Card>
  );
}

function Editor({ id, scope }: { id?: string; scope?: string }) {
  const { t } = useLanguage();
  const library = useResources('', 0, id);
  if (!library.data)
    return (
      <FetchState
        error={library.error && t(library.error)}
        retry={library.refresh}
      />
    );
  const audiences: [string, string][] = library.data.groups.map(
    ({ id, name }) => [id, name],
  );
  if (library.data.can_publish_club) audiences.unshift(['big', t('Big class')]);
  const item = id ? library.data.items[0] : undefined;
  if ((id && !item?.can_manage) || !audiences.length)
    return (
      <Card>
        <Notice error text={t('Resource unavailable.')} />
        <Button
          title={t('Back to resources')}
          variant="secondary"
          onPress={() => returnToSource('resource-editor')}
        />
      </Card>
    );
  return <Compose audiences={audiences} item={item} scope={scope} />;
}

export default function ResourceEditor() {
  const { t } = useLanguage();
  const { id } = useLocalSearchParams();
  const validId = resourceId(id);
  const { scope } = useRouteParams('resource-editor');
  return (
    <Screen
      layout="editor"
      title={t(id === undefined ? 'New resource' : 'Edit resource')}
    >
      <Access route="resource-editor">
        {({ profile }) =>
          id !== undefined && !validId ? (
            <Notice error text={t('Resource unavailable.')} />
          ) : (
            <Editor
              key={profile.id + (validId ?? '') + (scope ?? '')}
              id={validId}
              scope={scope}
            />
          )
        }
      </Access>
    </Screen>
  );
}
