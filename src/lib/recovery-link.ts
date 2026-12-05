const credentialKeys = [
  'token_hash',
  'type',
  'code',
  'access_token',
  'refresh_token',
  'error',
  'error_code',
  'error_description',
] as const;

export function readRecoveryLink(href: string) {
  const url = new URL(href);
  const hash = new URLSearchParams(url.hash.slice(1));
  const usesCredentials = credentialKeys.some(
    (key) => url.searchParams.has(key) || hash.has(key),
  );
  if (!usesCredentials) return null;
  const fragment = hash.has('token_hash');
  const credentials = fragment ? hash : url.searchParams;
  const other = fragment ? url.searchParams : hash;
  const token = credentials.get('token_hash');
  const valid =
    credentials.getAll('token_hash').length === 1 &&
    credentials.getAll('type').length === 1 &&
    credentials.get('type') === 'recovery' &&
    token !== null &&
    /^[A-Za-z0-9_-]{16,512}$/.test(token) &&
    credentialKeys.slice(2).every((key) => !credentials.has(key)) &&
    credentialKeys.every((key) => !other.has(key));
  for (const key of credentialKeys) {
    url.searchParams.delete(key);
    hash.delete(key);
  }
  url.hash = hash.toString();
  return {
    token: valid ? token : null,
    location: url.pathname + url.search + url.hash,
  };
}
