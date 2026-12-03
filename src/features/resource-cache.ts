// Keep only explicitly saved big-class material in the current browser tab.
export type OfflineResource = {
  id: string;
  revision?: number;
  title: string;
  description: string;
  file?: { filename: string; base64: string };
};
let owner: string | undefined;
let generation = 0;
let checking = new WeakSet<OfflineResource>();
const saved = new Map<string, OfflineResource>();

export function resetResourceCache(account: string | undefined) {
  if (account === owner && account) return;
  generation++;
  owner = account;
  saved.clear();
  checking = new WeakSet<OfflineResource>();
}
export function cachedResources(account: string | undefined) {
  return account && account === owner
    ? [...saved.values()].filter((item) => !checking.has(item)).reverse()
    : [];
}
export function deleteCachedResource(account: string, id: string) {
  if (account === owner) saved.delete(id);
}
// A late denial from a previous session must not remove a newly saved copy.
export function evictionForRead(id?: string) {
  const version = generation;
  const item = id ? saved.get(id) : undefined;
  return () => {
    if (id && item && version === generation && saved.get(id) === item)
      saved.delete(id);
  };
}
export async function cacheResource(
  account: string,
  load: () => Promise<OfflineResource>,
) {
  const version = generation;
  const item = await load();
  if (owner !== account || version !== generation) return false;
  saved.delete(item.id);
  saved.set(item.id, item);
  if (saved.size > 3) saved.delete(saved.keys().next().value!);
  return true;
}

export async function revalidateResources(
  account: string,
  allowed: (item: OfflineResource) => Promise<boolean>,
) {
  if (account !== owner) return;
  const version = ++generation;
  const entries = [...saved.values()];
  entries.forEach((item) => checking.add(item));
  await Promise.all(
    entries.map(async (item) => {
      const valid = await allowed(item).catch(() => false);
      if (version !== generation) return;
      checking.delete(item);
      if (!valid && saved.get(item.id) === item) saved.delete(item.id);
    }),
  );
}
