import { useRef, useState } from 'react';
import { intentFor, type IntentSlot } from '@/lib/domain-persistence/intent-id';
import { writeRefusal } from './refusal';

/** One write at a time; the same details retried keep the same intent id. */
export function useIntentWrite(onDone: () => void) {
  const slot = useRef<IntentSlot | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const submit = async (digest: string, send: (intentId: string) => Promise<unknown>) => {
    slot.current = intentFor(slot.current, digest);
    setBusy(true);
    setFailure(null);
    try {
      await send(slot.current.intentId);
      slot.current = null;
      onDone();
    } catch (error) {
      setFailure(writeRefusal(error));
    } finally {
      setBusy(false);
    }
  };
  return { busy, failure, submit };
}
