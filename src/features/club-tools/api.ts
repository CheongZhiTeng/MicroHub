import { useCallback, useRef } from 'react';
import { uuid } from 'expo';
import { client } from '../../lib/supabase';
import { useFocusedQuery } from '../focused-query';

export type ToolSection = 'polls' | 'tasks' | 'rewards' | 'privacy';
export type Poll = {
  id: string;
  question: string;
  options: string[];
  closes_at: string;
  responded: boolean;
  closed: boolean;
  can_close: boolean;
};
export type Task = {
  id: string;
  title: string;
  description: string;
  assignee: string;
  due_at: string;
  overdue: boolean;
  completed_at: string | null;
  cancelled: boolean;
  mine: boolean;
  can_manage: boolean;
};
export type PrivacyRequest = {
  id: string;
  kind: string;
  description: string;
  status: string;
  reply: string;
  requester: string | null;
  requester_student_id: string | null;
  mine: boolean;
  updated_at: string;
};
export type PollResults = {
  total: number;
  counts: { label: string; count: number }[];
  answers: string[];
};
export type Assignee = {
  id: string;
  display_name: string;
  student_id: string | null;
};
type BoardItems = {
  polls: Poll;
  tasks: Task;
  privacy: PrivacyRequest;
  rewards: never;
};
type Board<T> = {
  items: T[];
  manage: boolean;
  attendance: number;
  points: number;
};

export async function toolRpc<T = void>(
  name: string,
  parameters: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await client().rpc(name, parameters);
  if (error?.code === 'PGRST202' || error?.code === '42883')
    throw Error('Club tools are awaiting a database update.');
  if (error) throw error;
  return data as T;
}
export function useToolBoard<S extends ToolSection>(section: S, page = 0) {
  const load = useCallback(
    () =>
      toolRpc<Board<BoardItems[S]>>('v2_board', {
        p_section: section,
        p_page: page,
      }),
    [section, page],
  );
  return useFocusedQuery(load);
}
export function useCreateRequest() {
  const last = useRef<{ key: string; id: string } | null>(null);
  return async function create(name: string, fields: Record<string, unknown>) {
    const key = JSON.stringify(fields);
    if (last.current?.key !== key) last.current = { key, id: uuid.v4() };
    await toolRpc(name, { p_id: last.current.id, ...fields });
    last.current = null;
  };
}
