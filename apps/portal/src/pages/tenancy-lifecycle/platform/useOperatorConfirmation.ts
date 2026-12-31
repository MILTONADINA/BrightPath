import { useEffect, useRef } from 'react';
import { useStepUp } from '@/components/web-session/useStepUp';
import { OFFLINE_COPY, isOnline } from '../lifecycle-screen-shared';
import { LocalPreconditionError } from './platform-lifecycle-shared';

/** The lifecycle purpose is checked by the server on each write. Never send a probe mutation. */
export function useOperatorConfirmation() {
  const { requestStepUp } = useStepUp();
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return async () => {
    if (!isOnline()) throw new LocalPreconditionError(OFFLINE_COPY);
    if (!(await requestStepUp('PLATFORM_TENANT_LIFECYCLE')) || !mounted.current) {
      throw new LocalPreconditionError('Identity not confirmed. Nothing was submitted.');
    }
    if (!isOnline()) throw new LocalPreconditionError(OFFLINE_COPY);
  };
}
