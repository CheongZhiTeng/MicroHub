import { MonthCalendar } from '../src/components/month-calendar';
import { Card } from '../src/components/ui';
import { WorkspaceIndex } from '../src/components/workspace-index';
import { ClassScope } from '../src/features/class-scope';
import { useRouteParams, useUpdateListParams } from '../src/navigation/history';

export default function Calendar() {
  const { scope, day, view } = useRouteParams('calendar');
  const update = useUpdateListParams('calendar');
  const standalone = process.env.EXPO_PUBLIC_COMMUNITY_CONTENT_V2 !== '1';
  return (
    <WorkspaceIndex id="calendar">
      {standalone && (
        <Card>
          <ClassScope
            value={scope ?? 'all'}
            change={(scope) => update({ scope })}
          />
        </Card>
      )}
      <MonthCalendar
        key={scope ?? 'all'}
        scope={scope ?? 'all'}
        standalone={standalone}
        activeDay={standalone ? day : undefined}
        activeView={view}
        selectDay={standalone ? (day) => update({ day }) : undefined}
        selectView={(view) => update({ view })}
      />
    </WorkspaceIndex>
  );
}
