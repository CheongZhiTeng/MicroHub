import { useCallback, useRef, useState, useSyncExternalStore } from 'react';
import { useFocusEffect } from 'expo-router';
import { AppState } from 'react-native';
import { domainVersion, onInvalidate } from './query/signals';
import { errorMessage } from '../lib/validation';

export function useFocusedQuery<T>(load: (signal: AbortSignal) => Promise<T>) {
  const authority = useSyncExternalStore(
    onInvalidate,
    () => domainVersion('authorization'),
    () => 0,
  );
  const transport = useRef<AbortController | null>(null);
  const newest = useRef(0);
  const [result, setResult] = useState<{
    load: typeof load;
    authority: number;
    data?: T;
    error?: string;
  }>();
  const refresh = useCallback(async () => {
    const request = ++newest.current;
    transport.current?.abort();
    const controller = new AbortController();
    transport.current = controller;
    try {
      const data = await load(controller.signal);
      if (request === newest.current) setResult({ load, data, authority });
    } catch (error) {
      if (request === newest.current)
        setResult({ load, authority, error: errorMessage(error) });
    }
  }, [load, authority]);
  useFocusEffect(
    useCallback(() => {
      void refresh();
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') void refresh();
      });
      return () => {
        newest.current++;
        transport.current?.abort();
        setResult(undefined);
        sub.remove();
      };
    }, [refresh]),
  );
  return {
    data:
      result?.load === load && result.authority === authority
        ? result.data
        : undefined,
    error:
      result?.load === load && result.authority === authority
        ? result.error
        : undefined,
    refresh,
  };
}
