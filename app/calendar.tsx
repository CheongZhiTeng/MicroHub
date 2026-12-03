import { MonthCalendar } from '../src/components/month-calendar';
import { WorkspaceIndex } from '../src/components/workspace-index';
import { useRouteParams } from '../src/navigation/history';

export default function Calendar() {
  const { scope } = useRouteParams('calendar');
  return (
    <WorkspaceIndex id="calendar">
      <MonthCalendar key={scope ?? 'all'} scope={scope ?? 'all'} />
    </WorkspaceIndex>
  );
}
