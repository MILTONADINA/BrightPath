import { useCallback, useEffect, useRef } from 'react';

/**
 * Every send of one school's workspace. When the person moves to another school
 * the workspace goes away: what is still being sent, also a send that waits for
 * the second factor, is stopped here and never repeated in the other school.
 */
export function useSchoolSends(onDropped: () => void) {
  const controller = useRef(new AbortController());
  const waiting = useRef(0);
  const dropped = useRef(onDropped);
  dropped.current = onDropped;
  useEffect(() => {
    const own = new AbortController();
    controller.current = own;
    return () => {
      own.abort();
      if (waiting.current > 0) dropped.current();
    };
  }, []);
  return useCallback(async <T,>(send: (signal: AbortSignal) => Promise<T>): Promise<T> => {
    waiting.current += 1;
    try {
      return await send(controller.current.signal);
    } finally {
      waiting.current -= 1;
    }
  }, []);
}
