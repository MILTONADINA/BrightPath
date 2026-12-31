import { useRef, useState } from 'react';
import { useStepUp } from '@/components/web-session/useStepUp';
import { backendApi } from '@/lib/api/backend-api-client';
import { evidenceFailure } from './operator-evidence-form';

/** A confirmed write; the same content is retried under the same intent id. */
export function useSteppedUpPost() {
  const { requestStepUp } = useStepUp();
  const intents = useRef(new Map<string, string>());
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function send(path: string, body: Record<string, unknown>): Promise<boolean> {
    if (!navigator.onLine || sending.current) return false;
    sending.current = true;
    setBusy(true);
    setError('');
    setDone(false);
    const key = `${path}:${JSON.stringify(body)}`;
    const intent_id = intents.current.get(key) ?? crypto.randomUUID();
    intents.current.set(key, intent_id);
    try {
      if (!await requestStepUp('PLATFORM_TENANT_LIFECYCLE')) {
        setError('Confirmation cancelled or unavailable. Nothing was sent.');
        return false;
      }
      await backendApi.post(path, { ...body, intent_id });
      intents.current.delete(key);
      setDone(true);
      return true;
    } catch (reason) {
      setError(evidenceFailure(reason));
      return false;
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  return { send, busy, error, done };
}
