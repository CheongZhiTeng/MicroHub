import { useCallback } from 'react';
import { client } from '../../lib/supabase';
import { useFocusedQuery } from '../focused-query';

export type PositionName = { title: string; title_zh?: string | null };

export type MemberPosition = PositionName & {
  member_id: string;
  position_id: string;
};

export function positionTitle(position: PositionName, language: 'en' | 'zh') {
  return language === 'zh'
    ? position.title_zh || position.title
    : position.title;
}

export async function memberPositions(
  ids: string[],
): Promise<MemberPosition[]> {
  if (!ids.length) return [];
  const args = { p_members: ids };
  const { data, error } = await client().rpc(
    'club_member_positions_bilingual',
    args,
  );
  if (!error) return data ?? [];
  if (error.code !== 'PGRST202' && error.code !== '42883') throw error;

  // Keep existing assignments visible while the additive migration is pending.
  const legacy = await client().rpc('club_member_positions', args);
  if (legacy.error?.code === 'PGRST202') return [];
  if (legacy.error) throw legacy.error;
  return legacy.data ?? [];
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
