import { useCallback, useState } from 'react';
import { useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';

/**
 * Adapts a form's initial/saved snapshot to the one shared navigation guard.
 * Call markSaved with the snapshot actually acknowledged by the server, never
 * the current draft after an await. Refused/unknown saves do not move the baseline.
 * No input is stored outside component memory.
 */
export function useUnsavedDraft<T>(values: T, unresolved = false) {
  const snapshot = JSON.stringify(values);
  const [baseline, setBaseline] = useState(snapshot);
  useUnsavedInputGuard(unresolved || snapshot !== baseline, snapshot);
  return useCallback((saved: T) => setBaseline(JSON.stringify(saved)), []);
}
