import { useRef, useState } from 'react';
import { useStepUp } from '@/components/web-session/useStepUp';
import { OPERATOR_STEP_UP, recordEvidence, type RecordEvidenceBody } from './release-evidence-api';
import { CODES, asPostureError } from './security-posture-api';

const REFUSALS: Readonly<Record<string, string>> = {
  [CODES.capabilityDenied]: 'You may not record release evidence.',
  [CODES.stepUpRequired]: 'Confirm your second factor, then send this again.',
  'RELEASE.MANIFEST.NOT_FOUND': 'No published release has this digest.',
  'RELEASE.PROVENANCE.BROKEN': 'The artifact is not the artifact of this release.',
  'RELEASE.STATE.CONFLICT': 'This record has already been replaced or cannot be corrected like this. Reload the records.',
  'SECURITY.RECORD.NOT_FOUND': 'The record to correct does not exist.',
  'IDEMPOTENCY.KEY.REUSED_WITH_DIFFERENT_REQUEST': 'This conflicts with an earlier submission. Check the records.',
};

/**
 * One intent id for one content, through step-up, a lost answer and an undone
 * edit; it is dropped only once the server answers that the record is stored.
 */
export function useRecordEvidence() {
  const { requestStepUp } = useStepUp();
  const intents = useRef(new Map<string, string>());
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function send(content: Omit<RecordEvidenceBody, 'intent_id'>): Promise<boolean> {
    if (!navigator.onLine || sending.current) return false;
    sending.current = true;
    setBusy(true);
    setError('');
    setDone(false);
    const key = JSON.stringify(content);
    const intent_id = intents.current.get(key) ?? crypto.randomUUID();
    intents.current.set(key, intent_id);
    try {
      if (!(await requestStepUp(OPERATOR_STEP_UP))) {
        setError('Confirmation cancelled or unavailable. Nothing was sent.');
        return false;
      }
      await recordEvidence({ ...content, intent_id });
      intents.current.delete(key);
      setDone(true);
      return true;
    } catch (reason) {
      const failure = asPostureError(reason);
      setError(
        failure?.networkLost
          ? 'The answer was lost. Send the same content again; it cannot be recorded twice.'
          : (REFUSALS[failure?.code ?? ''] ?? 'This was not recorded. Try again.'),
      );
      return false;
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  return { send, busy, error, done };
}
