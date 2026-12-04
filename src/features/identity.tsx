import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type PropsWithChildren,
} from 'react';
import { QueryCoordinator } from './query/coordinator';
import { onInvalidate, domainVersion } from './query/signals';
import { resetResourceCache, revalidateResources } from './resource-cache';
import { usePathname } from 'expo-router';
import { AppState, Platform } from 'react-native';
import { client } from '../lib/supabase';
import { errorMessage } from '../lib/validation';
import { useSession } from './session';
export type Profile = {
  id: string;
  student_id: string | null;
  avatar_id?: string | null;
  display_name: string;
  name_zh?: string | null;
  name_en?: string | null;
  class_name: string;
  status: 'active' | 'suspended';
};
export type Identity = {
  profile: Profile;
  role: 'member' | 'admin' | 'super_admin';
  member: boolean;
  office?: string | null;
  clubLogo?: string | null;
  logoOwner?: string | null;
  clubName: string;
  application: 'pending' | 'approved' | 'rejected' | null;
};
async function readIdentity(
  userId: string,
  signal: AbortSignal,
): Promise<Identity> {
  const db = client();
  // Older deployments lack optional name, office and branding columns.
  async function selectCompatible(
    table: string,
    columns: string,
    match?: [string, string],
  ) {
    const select = (fields: string) => {
      let query = db.from(table).select(fields);
      if (match) query = query.eq(...match);
      return match
        ? query.abortSignal(signal).single()
        : query.abortSignal(signal).maybeSingle();
    };
    const result = await select(columns);
    if (result.error?.code === '42703' || result.error?.code === 'PGRST204')
      return select('*');
    return result;
  }
  const results = await Promise.all([
    selectCompatible(
      'profiles',
      'id,student_id,avatar_id,display_name,name_en,name_zh,class_name,status',
      ['id', userId],
    ),
    selectCompatible('platform_roles', 'role,office', ['user_id', userId]),
    db
      .from('memberships')
      .select('status')
      .eq('user_id', userId)
      .abortSignal(signal)
      .maybeSingle(),
    selectCompatible('club_settings', 'name,logo_id,logo_owner'),
    db
      .from('membership_applications')
      .select('status')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .abortSignal(signal)
      .maybeSingle(),
  ]);
  for (const result of results) if (result.error) throw result.error;
  const [profile, role, membership, club, application] = results;
  const person = profile.data as unknown as Profile | null;
  const platform = role.data as unknown as Pick<
    Identity,
    'role' | 'office'
  > | null;
  const branding = club.data as {
    logo_id?: string;
    logo_owner?: string;
    name?: string;
  } | null;
  if (
    !person ||
    person.id !== userId ||
    !platform ||
    !['member', 'admin', 'super_admin'].includes(platform.role)
  )
    throw Error(
      'Your account is unavailable. Contact your school administrator.',
    );
  return {
    profile: person,
    role: platform.role,
    office: platform.office,
    clubLogo: branding?.logo_id,
    logoOwner: branding?.logo_owner,
    member: membership!.data?.status === 'active',
    clubName: branding?.name ?? 'MicroHub',
    application: application!.data?.status ?? null,
  };
}
type State = {
  identity: Identity | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
};
const Context = createContext<State | null>(null);
export const QueryContext = createContext<QueryCoordinator | null>(null);
export function IdentityProvider({ children }: PropsWithChildren) {
  const { session, recovery, generation } = useSession();
  const owner = recovery ? undefined : session?.user.id;
  const pathname = usePathname();
  const [record, setRecord] = useState<{
    owner: string;
    identity: Identity | null;
    error: string | null;
    generation: number;
  }>();
  const pending = useRef<{
    controller: AbortController;
    promise: Promise<void>;
  } | null>(null);
  const identity =
    record?.owner === owner && record?.generation === generation
      ? (record?.identity ?? null)
      : null;
  const error =
    record?.owner === owner && record?.generation === generation
      ? (record?.error ?? null)
      : null;
  const capabilityGeneration = useSyncExternalStore(
    onInvalidate,
    () => domainVersion('authorization'),
    () => 0,
  );
  const authority = JSON.stringify([
    capabilityGeneration,
    owner,
    generation,
    identity?.member,
    identity?.profile.status,
    identity?.office,
    identity?.role,
  ]);
  const pool = useMemo(() => new QueryCoordinator(authority), [authority]);
  const reload = useCallback((): Promise<void> => {
    if (!owner) return Promise.resolve();
    if (pending.current) return pending.current.promise;
    const controller = new AbortController();
    const promise = readIdentity(owner, controller.signal)
      .then((next) => {
        if (controller.signal.aborted) return;
        if (!next.member || next.profile.status !== 'active') {
          resetResourceCache(undefined);
          resetResourceCache(owner);
        }
        setRecord({ owner, generation, identity: next, error: null });
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted)
          setRecord({
            owner,
            generation,
            identity: null,
            error: errorMessage(failure),
          });
      })
      .finally(() => {
        if (pending.current?.controller === controller) pending.current = null;
      });
    pending.current = { controller, promise };
    return promise;
  }, [owner, generation]);
  useLayoutEffect(
    () => () => {
      pending.current?.controller.abort();
      pending.current = null;
    },
    [reload],
  );
  useLayoutEffect(() => () => pool.clear(), [pool]);
  useEffect(() => {
    void reload();
  }, [pathname, reload]);
  useEffect(() => {
    const block = () => {
      pending.current?.controller.abort();
      pending.current = null;
      pool.clear();
      setRecord(undefined);
    };
    const off = onInvalidate((domain) => {
      if (domain === 'authorization') {
        block();
        void reload();
      } else pool.clear(domain + ':');
    });
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void reload();
      else block();
    });
    const timer = owner
      ? setInterval(() => {
          if (AppState.currentState === 'active') void reload();
        }, 30_000)
      : undefined;
    const online = () => {
      if (owner)
        void revalidateResources(owner, async (item) => {
          const { data, error } = await client().rpc('resource_library', {
            p_search: '',
            p_page: 0,
            p_id: item.id,
          });
          const latest = data?.items?.[0];
          return (
            !error &&
            latest?.id === item.id &&
            latest.group_id === null &&
            latest.revision === item.revision
          );
        });
      block();
      void reload();
    };
    if (Platform.OS === 'web' && typeof window !== 'undefined')
      window.addEventListener('online', online);
    return () => {
      clearInterval(timer);
      off();
      sub.remove();
      if (Platform.OS === 'web' && typeof window !== 'undefined')
        window.removeEventListener('online', online);
    };
  }, [pool, reload, owner]);
  return (
    <Context.Provider
      value={{
        identity,
        loading: Boolean(owner && !identity && !error),
        error,
        reload,
      }}
    >
      <QueryContext.Provider value={pool}>{children}</QueryContext.Provider>
    </Context.Provider>
  );
}
export function useIdentity() {
  const state = useContext(Context);
  if (!state) throw Error('IdentityProvider required');
  return state;
}

export function officeLabel(office?: string | null) {
  return office === 'president'
    ? 'President'
    : office === 'vice_president'
      ? 'Vice President'
      : 'Teach';
}
