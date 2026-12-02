// Keep only explicitly saved big-class material in the current browser tab.
export type OfflineResource = {
  id: string;
  title: string;
  description: string;
  file?: { filename: string; base64: string };
};
let owner: string | undefined;
let generation = 0;
const saved = new Map<string, OfflineResource>();

export function resetResourceCache(account: string | undefined) {
  if (account === owner && account) return;
  generation++;
  owner = account;
  saved.clear();
}
export function cachedResources(account: string | undefined) {
  return account && account === owner ? [...saved.values()].reverse() : [];
}
export function deleteCachedResource(account: string, id: string) {
  if (account === owner) saved.delete(id);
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
