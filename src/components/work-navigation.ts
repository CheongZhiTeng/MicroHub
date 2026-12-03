import { routes, type RouteId } from '../navigation/routes';

// The current tab names remain active until the responsive shell is migrated.
export const workNavigation = (
  [
    'home',
    'homework',
    'attendance',
    'groups',
    'more',
  ] as const satisfies RouteId[]
).map((id) => ({
  name: id === 'home' ? 'index' : id,
  href: routes[id].pathname,
  title: routes[id].title,
  icon: routes[id].icon,
}));
