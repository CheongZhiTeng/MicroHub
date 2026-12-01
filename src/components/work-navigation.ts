// Route names are also the Expo Router tab names.
export const workNavigation = [
  { name: 'index', href: '/', title: 'Home', icon: 'home' },
  { name: 'homework', href: '/homework', title: 'Homework', icon: 'homework' },
  {
    name: 'attendance',
    href: '/attendance',
    title: 'Attendance',
    icon: 'attendance',
  },
  { name: 'groups', href: '/groups', title: 'My group', icon: 'members' },
  { name: 'more', href: '/more', title: 'All Tools', icon: 'more' },
] as const;
