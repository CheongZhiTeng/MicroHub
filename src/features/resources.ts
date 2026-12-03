import { evictionForRead } from './resource-cache';
import { useCallback } from 'react';
import { Linking, Platform } from 'react-native';
import * as Picker from 'expo-document-picker';
import { Directory, EncodingType, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { uuid } from 'expo';
import { client } from '../lib/supabase';
import { useResourceQuery } from './query/pilot';
import { invalidate, checkWritePermission } from './query/signals';

export type Resource = {
  id: string;
  group_id: string | null;
  group_name: string | null;
  title: string;
  description: string;
  url: string | null;
  filename: string | null;
  revision: number;
  updated_at: string;
  can_manage: boolean;
};

type Library = {
  items: Resource[];
  groups: { id: string; name: string }[];
  can_publish_club: boolean;
};

export async function loadResourceLibrary(
  search: string,
  page: number,
  id?: string,
  signal?: AbortSignal,
) {
  const evict = evictionForRead(id);
  const query = client().rpc('resource_library', {
    p_search: search,
    p_page: page,
    p_id: id ?? null,
  });
  const { data, error, status } = await (signal
    ? query.abortSignal(signal)
    : query);
  if (error?.code === 'PGRST202' || error?.code === '42883')
    throw Error('Learning resources are awaiting a database update.');
  if (status === 401 || status === 403 || error?.code === '42501') evict();
  if (error) throw Object.assign(error, { status });
  const library = data as Library;
  if (id && (!library.items[0] || library.items[0].group_id !== null)) evict();
  return library;
}

export function useResources(search = '', page = 0, id?: string) {
  const load = useCallback(
    (signal: AbortSignal) => loadResourceLibrary(search, page, id, signal),
    [search, page, id],
  );
  return useResourceQuery(
    'resources',
    id ?? 'list',
    JSON.stringify([search, page]),
    load,
    !id,
  );
}

export function safeResourceUrl(value: string) {
  try {
    const url = new URL(value);
    if (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      value.trim().toLowerCase().startsWith('https://')
    )
      return url.href;
  } catch {
    // An incomplete or malformed address cannot be published.
  }
  return null;
}

export function resourceId(value: unknown) {
  return typeof value === 'string' &&
    /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)
    ? value
    : undefined;
}

export async function pickResourceFile() {
  const picked = await Picker.getDocumentAsync({
    copyToCacheDirectory: true,
    type: ['application/pdf', 'image/png', 'image/jpeg', 'text/plain'],
  });
  if (picked.canceled) return;
  const file = picked.assets[0]!;
  const filename = file.name.trim();
  try {
    if (filename.length > 180 || !/\.(pdf|png|jpe?g|txt)$/i.test(filename))
      throw Error('Choose a PDF, PNG, JPEG or text file.');
    if (file.size !== undefined && (file.size < 1 || file.size > 5242880))
      throw Error('Choose a nonempty file up to 5 MB.');
    return { name: filename, base64: await encodeFile(file) };
  } finally {
    if (Platform.OS !== 'web') {
      const local = new File(file.uri);
      if (local.exists) local.delete();
    }
  }
}
export type ResourceFile = NonNullable<
  Awaited<ReturnType<typeof pickResourceFile>>
>;

async function encodeFile(file: Picker.DocumentPickerAsset) {
  if (Platform.OS !== 'web') {
    const local = new File(file.uri);
    if (!local.size || local.size > 5242880)
      throw Error('Choose a nonempty file up to 5 MB.');
    return local.base64();
  }
  if (!file.file || !file.file.size || file.file.size > 5242880)
    throw Error('Choose a nonempty file up to 5 MB.');
  const browserFile = file.file;
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(Error('File unavailable'));
    reader.onload = () => resolve(String(reader.result).split(',')[1]!);
    reader.readAsDataURL(browserFile);
  });
}

export async function saveResource(
  id: string,
  revision: number,
  group: string,
  title: string,
  description: string,
  url: string | null,
  file?: ResourceFile,
) {
  const { error, status } = await client().rpc('resource_save', {
    p_id: id,
    p_revision: revision,
    p_group: group === 'big' ? null : group,
    p_title: title,
    p_description: description,
    p_url: url,
    p_filename: file?.name ?? null,
    p_file: file?.base64 ?? null,
  });
  if (error) {
    checkWritePermission(status, error.code);
    throw error;
  }
  invalidate('resources');
}

export async function withdrawResource(item: Resource) {
  const { error, status } = await client().rpc('resource_withdraw', {
    p_id: item.id,
    p_revision: item.revision,
  });
  if (error) {
    checkWritePermission(status, error.code);
    throw error;
  }
  invalidate('resources');
}

export async function openResource(item: Resource) {
  if (item.url) {
    const url = safeResourceUrl(item.url);
    if (!url) throw Error('Resource unavailable.');
    if (Platform.OS === 'web')
      window.open(url, '_blank', 'noopener,noreferrer');
    else await Linking.openURL(url);
    return;
  }
  const data = await readResourceFile(item);
  if (Platform.OS === 'web') {
    downloadResourceInBrowser(data);
  } else {
    const folder = new Directory(Paths.cache, uuid.v4());
    folder.create();
    try {
      const file = new File(folder, data.filename);
      file.create();
      await file.write(data.base64, { encoding: EncodingType.Base64 });
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/octet-stream',
      });
    } finally {
      folder.delete();
    }
  }
}

export async function readResourceFile(item: Resource) {
  const evict = evictionForRead(item.id);
  const { data, error, status } = await client().rpc('resource_download', {
    p_id: item.id,
    p_revision: item.revision,
  });
  if (
    status === 401 ||
    status === 403 ||
    error?.code === '42501' ||
    (!error && !data)
  )
    evict();
  if (error) throw error;
  if (typeof data?.base64 !== 'string' || typeof data?.filename !== 'string')
    throw Error('Resource unavailable.');
  return {
    filename: data.filename as string,
    base64: (data.base64 as string).replace(/\s/g, ''),
  };
}

export function downloadResourceInBrowser(file: {
  base64: string;
  filename: string;
}) {
  const bytes = Uint8Array.from(atob(file.base64), (char) =>
    char.charCodeAt(0),
  );
  const url = URL.createObjectURL(
    new Blob([bytes], { type: 'application/octet-stream' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = file.filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
