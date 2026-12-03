import { useCallback, useEffect, useRef, useState } from 'react';

export function useSearch(initial: string, resetPage: (page: number) => void) {
  const [input, setInput] = useState(initial);
  const [search, setSearch] = useState(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const submit = useCallback(
    (value: string) => {
      clearTimeout(timer.current);
      setSearch(value.trim());
      resetPage(0);
    },
    [resetPage],
  );
  return {
    input,
    search,
    change(value: string) {
      setInput(value);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => submit(value), 300);
    },
    submit: () => submit(input),
  };
}
