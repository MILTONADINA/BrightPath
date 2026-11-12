/**
 * Shared loading, neutral, error and denial states for feature 69 screens
 * (Screen Requirements: "skeletons, neutral empty text, typed error alerts,
 * denial without existence leaks"). Error text never echoes server messages
 * or content and never confirms that a hidden object exists.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import type { SxProps, Theme } from '@mui/material/styles';
import { LMS_OFFLINE_COPY } from './lms-offline-copy';
import type { LmsOfflineError } from './lms-offline-errors';

/**
 * Touch/switch target: at least 48 x 48 CSS px (UX_SPEC section 7, above the
 * WCAG 2.2 24 px floor), with a visible focus ring and text that may wrap at
 * 200 percent text size instead of clipping.
 */
export const lmsTouchTarget = {
  minHeight: 48,
  minWidth: 48,
  px: 2,
  whiteSpace: 'normal',
  textAlign: 'start',
  lineHeight: 1.4,
  '&:focus-visible': { outline: '3px solid', outlineOffset: 2 },
} satisfies SxProps<Theme>;

export function LmsOfflineSkeleton({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <Box role="status" aria-busy="true" aria-label={label} data-testid="lms-offline-skeleton">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} variant="rounded" height={48} sx={{ mb: 1 }} />
      ))}
    </Box>
  );
}

/** Neutral text used for empty results and for every not-available denial. */
export function LmsOfflineNeutral({ text, testId }: { text: string; testId?: string }) {
  return (
    <Typography
      variant="body1"
      color="text.secondary"
      data-testid={testId ?? 'lms-offline-neutral'}
      sx={{ overflowWrap: 'anywhere' }}
    >
      {text}
    </Typography>
  );
}

function messageFor(error: LmsOfflineError): string {
  if (error.kind === 'rate_limited') return LMS_OFFLINE_COPY.rateLimited;
  return LMS_OFFLINE_COPY.loadFailed;
}

/**
 * Typed error alert. `not_available` renders the neutral state instead, so a
 * disabled operation and an out-of-scope object look identical.
 */
export function LmsOfflineErrorState({
  error,
  onRetry,
  neutralText = LMS_OFFLINE_COPY.notAvailable,
}: {
  error: LmsOfflineError;
  onRetry?: () => void;
  neutralText?: string;
}) {
  if (error.kind === 'not_available') {
    return <LmsOfflineNeutral text={neutralText} testId="lms-offline-not-available" />;
  }
  return (
    <Alert
      severity="error"
      data-testid="lms-offline-error"
      data-error-kind={error.kind}
      sx={{ alignItems: 'flex-start', '& .MuiAlert-message': { minWidth: 0 } }}
      action={
        onRetry ? (
          <Button color="inherit" onClick={onRetry} sx={lmsTouchTarget}>
            {LMS_OFFLINE_COPY.tryAgain}
          </Button>
        ) : undefined
      }
    >
      {messageFor(error)}
    </Alert>
  );
}
