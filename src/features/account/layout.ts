const legacyRoutes = (process.env.EXPO_PUBLIC_ACCOUNT_V2_ROUTES ?? '')
  .split(',')
  .map((route) => route.trim());

export const accountV2 = (route: string) => legacyRoutes.includes(route);
