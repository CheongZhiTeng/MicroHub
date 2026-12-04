import { routeHref } from '../../navigation/routes';
import type { Item } from '../homework/api';
import type { Task } from '../club-tools/api';
import type { IconName } from '../../components/icon';

export type HomeAction = {
  key: string;
  title: string;
  label: string;
  icon: IconName;
  at: string;
  group?: string | null;
  href: ReturnType<typeof routeHref>;
};

export function homeworkAction(
  row: Item,
  kind: 'todo' | 'returned' | 'staff',
): HomeAction {
  const mode =
    kind === 'staff'
      ? row.pending
        ? 'queue'
        : 'manage'
      : kind === 'returned'
        ? 'receipt'
        : 'mine';
  const label =
    kind === 'staff'
      ? row.pending
        ? 'Start grading'
        : row.lifecycle === 'draft'
          ? 'Review draft'
          : 'Review assignment'
      : kind === 'returned'
        ? 'View returned feedback'
        : row.blocked
          ? 'View details'
          : row.modification === 'Revision requested'
            ? 'Revise submission'
            : row.draft_revision
              ? 'Continue draft'
              : 'Submit homework';
  return {
    key: kind + row.id,
    title: row.title,
    label,
    at: row.due_at,
    icon: 'homework',
    group: row.group_name,
    href: routeHref('assignment', { id: row.id, mode }),
  };
}

export function taskAction(task: Task): HomeAction {
  return {
    key: 'task' + task.id,
    title: task.title,
    label: 'Open committee task',
    at: task.due_at,
    icon: 'book',
    href: routeHref('club-tools', { section: 'tasks', id: task.id }),
  };
}

export function orderActions(rows: HomeAction[]) {
  return [...rows].sort(
    (a, b) => Date.parse(a.at) - Date.parse(b.at) || a.key.localeCompare(b.key),
  );
}
