import { useCallback, useState } from 'react';
import {
  newTertiaryExamIntentId,
  type TertiaryExamApiError,
} from '@/lib/api/tertiary-exams-results';

/**
 * Stable intent per user action: the same intent id is reused on retry and a
 * new one is minted only after the backend confirms success.
 */
export function useExamIntent() {
  const [intentId, setIntentId] = useState(() => newTertiaryExamIntentId());
  const renew = useCallback(() => setIntentId(newTertiaryExamIntentId()), []);
  return { intentId, renew };
}

export function asExamError(error: unknown): TertiaryExamApiError {
  if (error && typeof error === 'object' && 'kind' in error && 'message' in error) {
    return error as TertiaryExamApiError;
  }
  return {
    kind: 'server',
    code: null,
    message: 'Something went wrong. Nothing was changed by this screen.',
    correlationId: null,
    status: null,
  };
}
