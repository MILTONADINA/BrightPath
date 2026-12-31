/**
 * Runs one effectful collection action online-only under a stable intent.
 * - Offline: refuses before sending; nothing is queued for later (FR-013).
 * - Lost response / 5xx: `indeterminate`; the intent is kept so a retry is
 *   the same request, never a second effect.
 * - Conclusive outcome (success or a 4xx refusal): the intent is finished,
 *   so changed input starts a new intent with a new semantic digest.
 */
import { useCallback, useRef, useState } from 'react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { classifyCollectionError, type CollectionFailure } from './collection-errors';
import { useCollectionIntent } from './use-collection-intent';

export type ActionPhase = 'idle' | 'running' | 'succeeded' | 'failed';

export function useCollectionAction<T>(run: (intentId: string) => Promise<T>, content?: readonly unknown[]) {
  const online = useOnlineStatus();
  const { intentFor, finish } = useCollectionIntent(content);
  const keyed = content !== undefined;
  const sending = useRef(false);
  const [phase, setPhase] = useState<ActionPhase>('idle');
  const [failure, setFailure] = useState<CollectionFailure | null>(null);
  const [result, setResult] = useState<T | null>(null);

  const execute = useCallback(async (): Promise<T | null> => {
    if (sending.current) return null;
    if (!online) {
      setPhase('failed');
      setFailure(classifyCollectionError(undefined, { mutation: false, online: false }));
      return null;
    }
    sending.current = true;
    setPhase('running');
    setFailure(null);
    try {
      const value = await run(intentFor());
      finish();
      setResult(value);
      setPhase('succeeded');
      return value;
    } catch (error) {
      const classified = classifyCollectionError(error, { mutation: true, online });
      if (!keyed && classified.kind !== 'indeterminate') finish();
      setFailure(classified);
      setPhase('failed');
      return null;
    } finally {
      sending.current = false;
    }
  }, [online, run, intentFor, finish, keyed]);

  const reset = useCallback(() => {
    setPhase('idle');
    setFailure(null);
    setResult(null);
  }, []);

  /** Discards a kept intent, e.g. when the user abandons the action. */
  const abandon = useCallback(() => {
    finish();
    reset();
  }, [finish, reset]);

  return { execute, reset, abandon, phase, failure, result, online };
}
