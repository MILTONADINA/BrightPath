/**
 * Small shared pieces for the alumni newsletter and community screens:
 * a status notice (text plus icon, never colour alone), the 48 px target
 * style and an intent hook that keeps one idempotency intent per request.
 */

import Alert from '@mui/material/Alert';
import type { CodedMessage } from './community-copy';

/** WCAG 2.2 AA target size used on every control here. */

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
