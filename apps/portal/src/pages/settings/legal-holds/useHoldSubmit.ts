import { useRef, useState } from 'react';
import { writeOutcomeUnknown } from '@/pages/settings/locale-policy/degradedRules';
import { holdError, useSendHold, type HoldAction } from './legalHoldsApi';

/** One send at a time; the sender keeps one intent id for one content. */
export function useHoldSubmit(done: (message: string) => void) {
  const sendHold = useSendHold();
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [unconfirmed, setUnconfirmed] = useState(false);

  async function submit(action: HoldAction, message: string) {
    if (busy.current) return false;
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      await sendHold(action);
      setUnconfirmed(false);
      done(message);
      return true;
    } catch (cause) {
      const unknown = writeOutcomeUnknown(cause);
      setUnconfirmed(unknown);
      setError(unknown
        ? 'We could not confirm the result. Send the same details again to check whether they were saved.'
        : holdError(cause, 'The request was refused. Check the details and the lists.'));
      return false;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  return { submit, saving, error, setError, unconfirmed };
}
