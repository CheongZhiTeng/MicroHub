import { findFeedItem } from './community-pages';
import { useCallback } from 'react';
import { client } from '../lib/supabase';
import { useFocusedQuery } from './focused-query';
import { Choices } from './homework/controls';
import { useLanguage } from '../locales/provider';
export function ClassScope({
  value,
  change,
  groups = [],
}: {
  value: string;
  change: (s: string) => void;
  groups?: { id: string; name: string }[];
}) {
  const { t } = useLanguage();
  return (
    <Choices
      value={value}
      onChange={change}
      items={[
        ['all', t('All classes')],
        ['big', t('Big class')],
        ['mine', t('My group')],
        ...groups.map((g) => [g.id, g.name] as const),
      ]}
    />
  );
}
export type ClassEvent = {
  id: string;
  group_id: string | null;
  group_name: string | null;
  title: string;
  description: string;
  location: string;
  starts_at: string;
  ends_at: string;
  revision: number;
  cancelled: boolean;
};
export function useEvents(scope: string, day = '', page = 0, preview = false) {
  return useFocusedQuery(
    useCallback(async () => {
      let after: string | null = null,
        before: string | null = null;
      if (day) {
        const time = Date.parse(day + 'T00:00:00+08:00');
        if (
          !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
          !Number.isFinite(time) ||
          new Date(time + 28800000).toISOString().slice(0, 10) !== day
        )
          throw Error('Enter a valid date.');
        after = new Date(time).toISOString();
        before = new Date(time + 86400000).toISOString();
      }
      return eventPage(scope, after, before, page, preview);
    }, [scope, day, page, preview]),
  );
}

async function eventPage(
  scope: string,
  after: string | null,
  before: string | null,
  page: number,
  preview = false,
  signal?: AbortSignal,
) {
  const query = client().rpc('class_events_feed', {
    p_scope: scope,
    p_after: after,
    p_before: before,
    p_page: page,
    p_preview: preview,
  });
  const { data, error } = await (signal ? query.abortSignal(signal) : query);
  if (error?.code === 'PGRST202')
    throw Error('Calendar is awaiting a database update.');
  if (error) throw error;
  return data as ClassEvent[];
}
// The feed returns 20 rows and one lookahead. Fetch the whole interval so the
// calendar includes busy days and events spanning midnight.
export async function eventsInRange(
  scope: string,
  after: string,
  before: string,
  signal?: AbortSignal,
) {
  const byId = new Map<string, ClassEvent>();
  for (let page = 0; ; page++) {
    if (signal?.aborted) throw Error('Calendar request was cancelled.');
    const rows = await eventPage(scope, after, before, page, false, signal);
    if (signal?.aborted) throw Error('Calendar request was cancelled.');
    for (const row of rows.slice(0, 20)) byId.set(row.id, row);
    if (rows.length <= 20) return [...byId.values()];
  }
}

export function useEvent(id: string, scope: string, day?: string) {
  return useFocusedQuery(
    useCallback(
      async (signal: AbortSignal) => {
        const time = day ? Date.parse(day + 'T00:00:00+08:00') : NaN;
        if (Number.isFinite(time)) {
          const after = new Date(time).toISOString();
          const before = new Date(time + 86400000).toISOString();
          const current = await findFeedItem(
            id,
            (page) => eventPage(scope, after, before, page, false, signal),
            signal,
          );
          if (current || signal.aborted) return current;
        }
        // A saved link can still carry the old date after an event is moved.
        return findFeedItem(
          id,
          (page) =>
            eventPage(
              scope,
              new Date(0).toISOString(),
              null,
              page,
              false,
              signal,
            ),
          signal,
        );
      },
      [id, scope, day],
    ),
  );
}
