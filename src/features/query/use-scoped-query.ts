import {
  useCallback,
  useContext,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useFocusEffect } from 'expo-router';
import { QueryContext, useIdentity } from '../identity';
import { errorMessage } from '../../lib/validation';
import { domainVersion, onInvalidate } from './signals';
import type { QueryCoordinator } from './coordinator';

// Scope includes the audience and view mode. Search and page can share visible
// rows only while this screen stays focused in that same authorization scope.
export function useScopedQuery<T>(
  domain: 'resources' | 'assignments',
  audience: string,
  params: string,
  load: (signal: AbortSignal) => Promise<T>,
  cacheable: boolean,
) {
  const pool = useContext(QueryContext);
  const { reload } = useIdentity();
  const revision = useSyncExternalStore(
    onInvalidate,
    () => domainVersion(domain),
    () => 0,
  );
  const scope = JSON.stringify([audience, revision]);
  const prefix = domain + ':' + JSON.stringify(scope) + ':';
  const key = prefix + params;
  const [result, setResult] = useState<{
    pool: QueryCoordinator;
    scope: string;
    key: string;
    data?: T;
    error?: string;
    updating?: boolean;
  }>();
  const current = useRef<(() => void) | null>(null);
  const read = useCallback(
    async (force: boolean, verifying = false) => {
      if (!pool) return;
      current.current?.();
      let active = true;
      if (force) pool.forget(domain + ':');
      const lease = pool.acquire(key, load, cacheable, force);
      const cancel = () => {
        active = false;
        lease.release();
      };
      current.current = cancel;
      const previous = (old: typeof result) =>
        old?.pool === pool &&
        old.scope === scope &&
        (cacheable || old.key === key)
          ? old.data
          : undefined;
      setResult((old) => ({
        pool,
        scope,
        key,
        data: previous(old),
        updating: true,
      }));
      try {
        const data = await lease.promise;
        if (active) setResult({ pool, scope, key, data });
      } catch (error) {
        if (!active) return;
        const status = Number((error as { status?: number })?.status);
        const transient = status >= 500 || status === 0;
        if (!transient) pool.clear(prefix);
        setResult((old) => ({
          pool,
          scope,
          key,
          data: transient && !verifying ? previous(old) : undefined,
          error: errorMessage(error),
        }));
        if (status === 401 || status === 403) void reload();
      } finally {
        cancel();
        if (current.current === cancel) current.current = null;
      }
    },
    [pool, scope, key, prefix, load, cacheable, reload, domain],
  );
  useFocusEffect(
    useCallback(
      () => () => {
        current.current?.();
        pool?.forget(prefix);
        setResult(undefined);
      },
      [pool, prefix],
    ),
  );
  useFocusEffect(
    useCallback(() => {
      void read(false);
      // Group placement can change remotely without a platform-role change.
      // Expire the authorized view and consult its RPC while it remains open.
      const timer = setInterval(() => {
        pool?.forget(prefix);
        void read(true, true);
      }, 30_000);
      return () => {
        clearInterval(timer);
        current.current?.();
      };
    }, [read, pool, prefix]),
  );
  const visible =
    result?.pool === pool && result?.scope === scope ? result : undefined;
  return {
    data: visible?.data,
    error: visible?.key === key ? visible.error : undefined,
    updating: Boolean(visible?.updating || visible?.key !== key),
    refresh: useCallback(() => read(true), [read]),
  };
}
