type Domain = 'authorization' | 'resources' | 'assignments';
const versions = { authorization: 0, resources: 0, assignments: 0 };
export function domainVersion(domain: Domain) {
  return versions[domain];
}
const listeners = new Set<(domain: Domain) => void>();
export function invalidate(domain: Domain) {
  versions[domain]++;
  for (const listener of listeners) listener(domain);
}
export function onInvalidate(listener: (domain: Domain) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function checkWritePermission(status: number, code?: string) {
  if (status === 401 || status === 403 || code === '42501')
    invalidate('authorization');
}
