import { useRef, useState } from 'react';
import { useContentIntent } from '@/pages/settings/locale-policy/useContentIntent';
import { writeOutcomeUnknown } from '@/pages/settings/locale-policy/degradedRules';
import { holdError, sendHold, type HoldAction } from './legalHoldsApi';

/** One send at a time; one intent id for one content while the form lives. */
export function useHoldSubmit(done: (message: string) => void) {
  const intentFor = useContentIntent();
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [unconfirmed, setUnconfirmed] = useState(false);

  async function submit(content: unknown, build: (intent: string) => HoldAction, message: string) {
    if (busy.current) return false;
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      await sendHold(build(intentFor(content)));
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
