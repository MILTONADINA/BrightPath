import { useCallback, useEffect, useRef, useState } from 'react';

/** Clears old data while revalidating and ignores responses from replaced owners. */
export function useSignupResource<T>(load: () => Promise<T>, lifetime?: (value: T) => number) {
  const [state, setState] = useState<{ owner: typeof load; value: T | null; error: boolean; busy: boolean }>({
    owner: load, value: null, error: false, busy: true,
  });
  const generation = useRef(0);
  const deadline = useRef<ReturnType<typeof setTimeout>>();
  const refresh = useCallback(async () => {
    const turn = ++generation.current;
    clearTimeout(deadline.current);
    setState({ owner: load, value: null, error: false, busy: true });
    const started = performance.now();
    try {
      const value = await load();
      if (turn !== generation.current) return;
      const remaining = lifetime ? lifetime(value) - (performance.now() - started) : Infinity;
      if (remaining <= 0) throw new Error('Snapshot expired');
      setState({ owner: load, value, error: false, busy: false });
      if (Number.isFinite(remaining)) deadline.current = setTimeout(() => {
        setState({ owner: load, value: null, error: true, busy: false });
      }, Math.min(remaining, 2_147_483_647));
    } catch {
      if (turn === generation.current) setState({ owner: load, value: null, error: true, busy: false });
    }
  }, [load, lifetime]);
  const invalidate = useCallback(() => {
    generation.current++;
    clearTimeout(deadline.current);
  }, []);
  useEffect(() => {
    void refresh();
    const revalidate = () => { void refresh(); };
    window.addEventListener('focus', revalidate);
    window.addEventListener('online', revalidate);
    window.addEventListener('pageshow', revalidate);
    return () => {
      invalidate();
      window.removeEventListener('focus', revalidate);
      window.removeEventListener('online', revalidate);
      window.removeEventListener('pageshow', revalidate);
    };
  }, [refresh, invalidate]);
  return { ...(state.owner === load ? state : { value: null, busy: true, error: false }), refresh };
}
