import * as React from 'react';
import { newIntentId } from '@/lib/api/alumni-community';

export const TARGET_SX = { minHeight: 48, minWidth: 48 } as const;

/**
 * One intent per user request. Reuse it on a retry of identical content (the
 * backend replays); call `renew()` after success or whenever content changes,
 * because the backend refuses a reused intent carrying a different request.
 */
export function useIntent(): { intentId: string; renew: () => void } {
  const [intentId, setIntentId] = React.useState(() => newIntentId());
  const renew = React.useCallback(() => setIntentId(newIntentId()), []);
  return { intentId, renew };
}
