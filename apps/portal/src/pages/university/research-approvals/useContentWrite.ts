/**
 * One intent id per content and school (feature 77 FR-038). It is kept through
 * a step-up, a lost answer and an undone edit, so the same content never makes
 * a second record, and is dropped only once the server confirms it.
 */
import { useRef, useState } from 'react';
import { newResearchIntentId } from '@/lib/api/university/research-supervision';
import {
  parseResearchError,
  type ResearchApiError,
} from '../research-supervision/research-error.helper';

export function useContentWrite(onDone: () => void) {
  const intents = useRef(new Map<string, string>());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ResearchApiError | null>(null);
  const [saved, setSaved] = useState(false);

  async function run(content: unknown[], act: (intentId: string) => Promise<void>) {
    const key = JSON.stringify(content);
    const intentId = intents.current.get(key) ?? newResearchIntentId();
    intents.current.set(key, intentId);
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await act(intentId);
      intents.current.delete(key);
      setSaved(true);
      onDone();
    } catch (failure) {
      setError(parseResearchError(failure));
    } finally {
      setBusy(false);
    }
  }

  return { run, busy, error, saved };
}
