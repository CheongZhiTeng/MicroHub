import { useCallback } from 'react';
import { client } from '../../lib/supabase';
import { useFocusedQuery } from '../focused-query';

export type MemberPosition = {
  member_id: string;
  position_id: string;
  title: string;
};

export async function memberPositions(
  ids: string[],
): Promise<MemberPosition[]> {
  if (!ids.length) return [];
  const { data, error } = await client().rpc('club_member_positions', {
    p_members: ids,
  });
  // The current site can keep running while the additive migration is pending.
  if (error?.code === 'PGRST202') return [];
  if (error) throw error;
  return data ?? [];
}

export function useMemberPositions(id?: string) {
  return useFocusedQuery(
    useCallback(() => memberPositions(id ? [id] : []), [id]),
  );
}

export function useRosterPositions(ids: string[]) {
  const key = ids.join(',');
  return useFocusedQuery(
    useCallback(() => memberPositions(key ? key.split(',') : []), [key]),
  );
}
