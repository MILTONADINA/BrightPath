import { useCallback, useMemo, useState } from 'react';
import { classifyAftercareError } from './aftercare-errors';

/**
 * A stable intent id for one logical submission. It survives retries of the
 * same inputs and is renewed when the inputs change or after a success.
 */
export function useStableIntent(inputsKey: string): { intentId: string; renew: () => void } {
  const [generation, setGeneration] = useState(0);
  const intentId = useMemo(
    () => crypto.randomUUID(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [inputsKey, generation],
  );
  const renew = useCallback(() => setGeneration((g) => g + 1), []);
  return { intentId, renew };
}

/** Whether a query/mutation error is a denial that replaces the panel. */
export function isDenial(error: unknown): boolean {
  if (!error) return false;
  const kind = classifyAftercareError(error).kind;
  return kind === 'DISABLED' || kind === 'DENIED';
}
