/**
 * Small shared pieces for the alumni newsletter and community screens:
 * a status notice (text plus icon, never colour alone), the 48 px target
 * style and an intent hook that keeps one idempotency intent per request.
 */

import * as React from 'react';
import Alert from '@mui/material/Alert';
import { newIntentId } from '@/lib/api/alumni-community';
import type { CodedMessage } from './community-copy';

/** WCAG 2.2 AA target size used on every control here. */
export const TARGET_SX = { minHeight: 48, minWidth: 48 } as const;

export function StatusNotice({
  message,
  testId,
}: {
  message: CodedMessage | null;
  testId?: string;
}) {
  if (!message) return null;
  return (
    <Alert
      severity={message.tone}
      role={message.tone === 'error' ? 'alert' : 'status'}
      data-testid={testId}
      sx={{ alignItems: 'center' }}
    >
      {message.text}
    </Alert>
  );
}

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
