/**
 * Shared outcome notices for the Feature 07 clinical action screens. Status is
 * always text plus icon, never colour alone; async outcomes are announced in a
 * live region; the envelope code appears only as a support reference.
 */
import type { ReactElement, ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import type { ClinicalError } from './clinicalActionShared';

/** Shared message catalogue, keyed by id (English, draft profile). */
export const SHARED_MESSAGES = {
  releaseUnavailableTitle: 'Not available in this release',
  releaseUnavailableBody:
    'This clinical action is not available in this release. Nothing was saved.',
  notConfirmedTitle: 'Not confirmed',
  notConfirmedBody:
    "We couldn't confirm whether this was saved. Retry sends the same request again and can't create a second record.",
  retrySame: 'Retry the same request',
  offline: "You're offline. Nothing was saved. Reconnect and try again.",
  denied:
    "You don't have the clinical permission for this action at this school. Ask your clinical lead.",
  notFound: "We couldn't find that record for your school. Check the reference and try again.",
  conflict:
    'This changed since you opened it, or this request was already used for something else. Nothing new was saved.',
  invalid: 'Some details are missing or not in the expected format. Check the form and try again.',
  rateLimited: 'Too many attempts in a short time. Wait a moment, then try again.',
  failed: 'Something went wrong. Nothing new was confirmed. Try again shortly.',
  reference: 'Support reference',
} as const;

export function SupportReference({ code }: { code: string | null }) {
  if (!code) return null;
  return (
    <Typography variant="caption" component="p" sx={{ mt: 0.5 }}>
      {SHARED_MESSAGES.reference}: {code}
    </Typography>
  );
}

/** Live region wrapper so screen readers hear async outcomes. */
export function OutcomeRegion({ children }: { children: ReactNode }) {
  return (
    <Box role="status" aria-live="polite" sx={{ marginBlock: 2 }}>
      {children}
    </Box>
  );
}

const GENERIC_COPY: Record<Exclude<ClinicalError['kind'], 'release_unavailable' | 'not_confirmed' | 'refused'>, string> = {
  denied: SHARED_MESSAGES.denied,
  not_found: SHARED_MESSAGES.notFound,
  conflict: SHARED_MESSAGES.conflict,
  invalid: SHARED_MESSAGES.invalid,
  rate_limited: SHARED_MESSAGES.rateLimited,
  failed: SHARED_MESSAGES.failed,
};

interface ClinicalErrorNoticeProps {
  error: ClinicalError;
  /** Screen-specific copy for a code (typed refusals, screen conflicts). */
  copyFor?: (error: ClinicalError) => string | null;
  onRetrySame?: () => void;
  retryDisabled?: boolean;
}

/** One notice per failure kind. Release-disabled reads "not available in this release". */
export function ClinicalErrorNotice({
  error,
  copyFor,
  onRetrySame,
  retryDisabled,
}: ClinicalErrorNoticeProps) {
  if (error.kind === 'release_unavailable') {
    return (
      <Alert severity="info" icon={<BlockIcon />} data-testid="release-unavailable">
        <AlertTitle>{SHARED_MESSAGES.releaseUnavailableTitle}</AlertTitle>
        {SHARED_MESSAGES.releaseUnavailableBody}
        <SupportReference code={error.code} />
      </Alert>
    );
  }
  if (error.kind === 'not_confirmed') {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    return (
      <Alert severity="warning" icon={<HelpOutlineIcon />} data-testid="not-confirmed">
        <AlertTitle>{SHARED_MESSAGES.notConfirmedTitle}</AlertTitle>
        {offline ? SHARED_MESSAGES.offline : SHARED_MESSAGES.notConfirmedBody}
        <SupportReference code={error.code} />
        {onRetrySame && (
          <Box sx={{ mt: 1 }}>
            <Button
              variant="outlined"
              onClick={onRetrySame}
              disabled={retryDisabled}
              sx={{ minHeight: 48 }}
            >
              {SHARED_MESSAGES.retrySame}
            </Button>
          </Box>
        )}
      </Alert>
    );
  }
  const specific = copyFor?.(error) ?? null;
  const text =
    specific ?? (error.kind === 'refused' ? SHARED_MESSAGES.failed : GENERIC_COPY[error.kind as keyof typeof GENERIC_COPY]);
  return (
    <Alert severity="error" icon={<BlockIcon />} role="alert" data-testid={`error-${error.kind}`}>
      {text}
      <SupportReference code={error.code} />
    </Alert>
  );
}

export type StateTone = 'done' | 'waiting' | 'unknown' | 'refused';

const TONE_ICON: Record<StateTone, ReactElement> = {
  done: <CheckCircleOutlineIcon />,
  waiting: <HourglassEmptyIcon />,
  unknown: <HelpOutlineIcon />,
  refused: <BlockIcon />,
};

const TONE_COLOR: Record<StateTone, 'success' | 'info' | 'warning' | 'error'> = {
  done: 'success',
  waiting: 'info',
  unknown: 'warning',
  refused: 'error',
};

/** A state chip: icon plus text, colour only as reinforcement. */
export function StateChip({
  label,
  tone,
  testId,
}: {
  label: string;
  tone: StateTone;
  testId?: string;
}) {
  return (
    <Chip
      icon={TONE_ICON[tone]}
      label={label}
      color={TONE_COLOR[tone]}
      variant="outlined"
      data-testid={testId}
      sx={{ minHeight: 32, marginInlineEnd: 1, marginBlockEnd: 1 }}
    />
  );
}
