/**
 * INV-VERIFY-191 for the dialogs that replace a user's role set: a role change
 * with no answer, a 408 or a 5xx may already have been applied, so it is shown
 * as unconfirmed, never as refused, and the roles are read again.
 */
import { useCallback, useEffect, useState } from 'react';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';

export function useRoleChangeOutcome(subjectId: string | undefined, open: boolean) {
  const queryClient = useQueryClient();
  const [unconfirmedFor, setUnconfirmedFor] = useState<string | null>(null);

  useEffect(() => {
    if (!open) setUnconfirmedFor(null);
  }, [open]);

  const reset = useCallback(() => setUnconfirmedFor(null), []);

  /** True when the failure left the outcome unknown and was handled here. */
  const handleUnknown = useCallback(
    (error: unknown, staleKeys: QueryKey[]): boolean => {
      if (!isSaveOutcomeUnknown(error)) return false;
      setUnconfirmedFor(subjectId ?? null);
      for (const queryKey of staleKeys) void queryClient.invalidateQueries({ queryKey });
      return true;
    },
    [queryClient, subjectId],
  );

  return { unconfirmed: !!subjectId && unconfirmedFor === subjectId, reset, handleUnknown };
}
