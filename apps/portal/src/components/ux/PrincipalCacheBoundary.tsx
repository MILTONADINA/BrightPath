/**
 * Feature 40 FR-015 (Edge Cases: cached view from a previous principal on a
 * shared device): on a principal, tenant or school change the caches
 * partitioned by `cachePartition` are cleared BEFORE the first paint of the
 * next context.
 *
 * How: the render that sees a new partition renders the neutral busy
 * placeholder instead of the children (so no commit can show the old
 * principal's cache under the new context); a layout effect, which runs
 * before the browser paints, clears the caches and then admits the children
 * keyed by the new partition, so component state from the previous context
 * is discarded too. An async clear keeps the placeholder until it settles.
 * Presentation only: authorization stays with NestJS.
 */
import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';
import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cachePartition, mustClearBeforePaint, type UxViewContext } from '@/lib/ux/ux-contracts';
import { UX_COPY } from '@/lib/ux/ux-copy';

export interface PrincipalCacheBoundaryProps {
  /** null when no principal is signed in. */
  context: UxViewContext | null;
  /**
   * Clear every cache partitioned by principal/tenant/school (for example
   * `queryClient.clear()` plus partitioned in-memory stores).
   */
  clearCaches: (previousPartition: string | null, nextPartition: string | null) => void | Promise<void>;
  children: ReactNode;
  /** Rendered while clearing and while signed out. */
  fallback?: ReactNode;
}

function DefaultFallback() {
  return (
    <Box role="status" aria-busy="true" aria-live="polite" data-ux-cache-boundary="clearing" sx={{ p: 2 }}>
      <Box component="span" sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
        {UX_COPY.cache.switching}
      </Box>
      <Skeleton variant="rectangular" height={48} />
    </Box>
  );
}

/** No clear is running and none failed for the current target. */
const IDLE = Symbol('idle');

export function PrincipalCacheBoundary({ context, clearCaches, children, fallback }: PrincipalCacheBoundaryProps) {
  const next = context ? cachePartition(context) : null;
  // The context whose caches were last cleared successfully and admitted.
  const [admitted, setAdmitted] = useState<UxViewContext | null>(null);
  const admittedRef = useRef<UxViewContext | null>(null);
  // The partition a clear is running for (or failed for); re-renders neither
  // restart nor bypass it. Reset only when a clear for that target succeeds.
  const inFlight = useRef<string | null | typeof IDLE>(IDLE);
  const clearRun = useRef(0);

  // Decided during render, so the very commit that carries the new context
  // never contains the previous partition's children.
  const needsClear = context === null || mustClearBeforePaint(admitted, context);

  useLayoutEffect(() => {
    if (!needsClear) return;
    if (inFlight.current === next) return; // pending or failed for this target: stay closed
    inFlight.current = next;
    const run = ++clearRun.current;
    const prev = admittedRef.current;
    const finish = () => {
      if (run !== clearRun.current) return; // superseded by a newer context
      admittedRef.current = context;
      // Keep the signed-out target marked so it is not cleared again on every render.
      if (next !== null) inFlight.current = IDLE;
      setAdmitted(context);
    };
    let result: void | Promise<void>;
    try {
      result = clearCaches(prev ? cachePartition(prev) : null, next);
    } catch {
      return; // fail closed: keep the placeholder rather than show stale content
    }
    if (result && typeof (result as Promise<void>).then === 'function') {
      (result as Promise<void>).then(finish, () => undefined);
    } else {
      finish();
    }
  }, [clearCaches, context, needsClear, next]);

  if (needsClear || next === null) return <>{fallback ?? <DefaultFallback />}</>;
  return <Fragment key={next}>{children}</Fragment>;
}

export default PrincipalCacheBoundary;
