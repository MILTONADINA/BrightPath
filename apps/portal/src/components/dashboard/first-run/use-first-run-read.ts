import { useEffect, useState } from 'react';
import { isFirstRunDenial, isFirstRunRefusal, type FirstRunScope } from './first-run-port';

export type FirstRunRead<T> =
  | { status: 'loading' | 'error' | 'refused' | 'denied' }
  | { status: 'ready'; data: T };
export const FIRST_RUN_READ_TIMEOUT_MS = 15_000;

/** No durable cache; hide prior-scope data synchronously, ignore late replies. */
export function useFirstRunRead<T>(
  scope: FirstRunScope,
  read: (scope: FirstRunScope, signal: AbortSignal) => Promise<T>,
) {
  const identity = JSON.stringify([scope.tenantId, scope.schoolId, scope.personId]);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    identity: string; attempt: number; read: typeof read; state: FirstRunRead<T>;
  }>();
  const { tenantId, schoolId, personId } = scope;
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const finish = (state: FirstRunRead<T>) => {
      if (active) setResult({ identity, attempt, read, state });
    };
    const deadline = setTimeout(() => {
      finish({ status: 'error' });
      active = false;
      controller.abort();
    }, FIRST_RUN_READ_TIMEOUT_MS);
    void Promise.resolve().then(() => read({ tenantId, schoolId, personId }, controller.signal)).then(
      (data) => { clearTimeout(deadline); finish({ status: 'ready', data }); },
      (error: unknown) => {
        clearTimeout(deadline);
        finish({ status: isFirstRunDenial(error) ? 'denied' : isFirstRunRefusal(error) ? 'refused' : 'error' });
      },
    );
    return () => { active = false; clearTimeout(deadline); controller.abort(); };
  }, [identity, tenantId, schoolId, personId, attempt, read]);
  const state: FirstRunRead<T> = result?.identity === identity && result.attempt === attempt && result.read === read
    ? result.state : { status: 'loading' };
  return { state, retry: () => setAttempt((value) => value + 1) };
}
