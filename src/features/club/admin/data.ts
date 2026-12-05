import { useCallback } from 'react';
import { client } from '../../../lib/supabase';
import { useFocusedQuery } from '../../focused-query';
import { checkWritePermission, invalidate } from '../../query/signals';
import type { PositionName } from '../positions';

export const identities = [
  'president',
  'vice_president',
  'teach',
  'admin',
  'member',
];
const labels: Record<string, string> = {
  president: 'President',
  vice_president: 'Vice President',
  teach: 'Teach',
  admin: 'Admin',
  member: 'Member',
  overview: 'Overview',
  members: 'Members',
  invites: 'Invitations',
  positions: 'Committee positions',
  club: 'Club settings',
  audit: 'Action history',
  pending: 'Pending applications',
  suspended: 'Suspended accounts',
  identity: 'Change identity',
  remove: 'Remove membership',
  restore: 'Restore membership',
  suspend: 'Suspend account',
  resume: 'Resume account',
  position: 'Assign positions',
  eligible: 'Active members',
  active: 'Active',
  inactive: 'Inactive',
  available: 'Available',
  expired: 'Expired',
  used: 'Used',
  revoked: 'Revoked',
};
export function clubLabel(key: string) {
  return labels[key] ?? key;
}
export type Person = {
  id: string;
  display_name: string;
  name_en: string | null;
  name_zh: string | null;
  student_id: string | null;
  membership: string;
  account: string;
  identity: string;
  version: string;
  group_name: string | null;
  position_id: string | null;
  position_ids?: string[];
};
export type Position = PositionName & { id: string; active: boolean };
export type Invite = {
  id: string;
  created_at: string;
  expires: string;
  state: string;
};
export type Audit = {
  id: string;
  created_at: string;
  action: string;
  actor: string;
  target_id: string | null;
  details: Record<string, unknown>;
};
export type Club = {
  name: string;
  description: string;
  logo_owner: string | null;
  logo_id: string | null;
  updated_at: string;
};
export async function clubRpc<T>(
  name: string,
  params: Record<string, unknown> = {},
  signal?: AbortSignal,
) {
  const query = client().rpc(name, params);
  const { data, error, status } = await (signal
    ? query.abortSignal(signal)
    : query);
  if (
    error &&
    !['club_admin_panel', 'club_positions'].includes(name) &&
    /change|save|issue|revoke|set_|update/.test(name)
  )
    checkWritePermission(status, error.code);
  if (error?.code === 'PGRST202')
    throw Error('Club administration needs a database update.');
  if (error) throw error;
  if (['club_member_change', 'club_set_member_positions'].includes(name))
    invalidate('authorization');
  return data as T;
}
export function usePanel<T>(
  tab: string,
  search = '',
  filter = '',
  group = '',
  page = 0,
) {
  return useFocusedQuery(
    useCallback(
      (signal: AbortSignal) =>
        clubRpc<T>(
          'club_admin_panel',
          {
            p_tab: tab,
            p_search: search,
            p_filter: filter,
            p_group: group,
            p_page: page,
          },
          signal,
        ),
      [tab, search, filter, group, page],
    ),
  );
}
export function usePositions() {
  return useFocusedQuery(
    useCallback(async (signal: AbortSignal) => {
      const { data, error } = await client()
        .from('committee_positions')
        .select('id,title,title_zh,active')
        .order('title')
        .abortSignal(signal);
      if (!error) return { items: data as Position[], bilingual: true };
      if (error.code !== '42703' && error.code !== 'PGRST204') throw error;

      const legacy = await client()
        .from('committee_positions')
        .select('id,title,active')
        .order('title')
        .abortSignal(signal);
      if (legacy.error) throw legacy.error;
      return { items: legacy.data as Position[], bilingual: false };
    }, []),
  );
}
