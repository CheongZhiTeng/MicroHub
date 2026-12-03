import { useCallback } from 'react';
import {
  router,
  useLocalSearchParams,
  useNavigation,
  type Href,
} from 'expo-router';
import { routes, safeParams, type RouteId } from './routes';

export function useRouteParams(id: RouteId) {
  return safeParams(id, useLocalSearchParams());
}

export function returnToSource(
  id: RouteId,
  fallback = routes[id].fallback as Href,
) {
  if (router.canGoBack?.()) router.back();
  else router.replace(fallback);
}

export function useUpdateListParams(id: RouteId) {
  const navigation = useNavigation<{
    setParams: (params: ReturnType<typeof safeParams>) => void;
  }>();
  return useCallback(
    (params: Record<string, string>) =>
      navigation.setParams(safeParams(id, params)),
    [id, navigation],
  );
}
