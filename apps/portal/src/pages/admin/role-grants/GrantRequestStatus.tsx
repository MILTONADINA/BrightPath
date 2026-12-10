import { forwardRef } from 'react';
import { Alert, Box, Button, Stack, Typography } from '@mui/material';

interface Props {
  notice: string;
  error: string | null;
  busy: boolean;
  pending: boolean;
  online: boolean;
  canCorrect: boolean;
  onRetry: () => void;
  onCorrect: () => void;
}
export const GrantRequestStatus = forwardRef<HTMLDivElement, Props>(function GrantRequestStatus(
  { notice, error, busy, pending, online, canCorrect, onRetry, onCorrect },
  ref
) {
  return (
    <>
      <Box ref={ref} tabIndex={-1} aria-live="polite">
        {notice && <Alert severity="success">{notice}</Alert>}
        {error && <Alert severity="error">{error}</Alert>}
        {busy && <Typography role="status">Verifying and sending access change…</Typography>}
      </Box>
      {pending && !busy && (
        <Stack spacing={1}>
          <Typography>
            Retry keeps the exact details and request reference. Do not start another request until
            the outcome is resolved.
          </Typography>
          <Button disabled={!online} onClick={onRetry}>
            Retry same request
          </Button>
          {canCorrect && <Button onClick={onCorrect}>Start a corrected request</Button>}
        </Stack>
      )}
    </>
  );
});
