/**
 * Shared loading / empty / typed-error / denied states for the feature 87
 * staff screens (Screen Requirements: Loading / empty / error / denied /
 * offline). Status is always text plus icon, never colour only.
 */
import { Alert, AlertTitle, Box, Skeleton, Stack, Typography } from '@mui/material';
import BlockIcon from '@mui/icons-material/Block';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import InboxIcon from '@mui/icons-material/Inbox';
import PolicyIcon from '@mui/icons-material/Policy';
import {
  DENIED_MESSAGE,
  type TertiaryExamApiError,
} from '@/lib/api/tertiary-exams-results';

export function ExamLoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <Stack spacing={1} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} variant="rounded" height={40} />
      ))}
    </Stack>
  );
}

export function ExamEmptyState({ message }: { message: string }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 3 }} role="status">
      <InboxIcon aria-hidden />
      <Typography>{message}</Typography>
    </Box>
  );
}

/** Non-disclosing denied page: never says whether the resource exists. */
export function ExamDeniedNotice() {
  return (
    <Alert severity="warning" icon={<BlockIcon />} role="alert">
      <AlertTitle>Access denied</AlertTitle>
      {DENIED_MESSAGE} If you think you need access, ask your examinations office administrator.
    </Alert>
  );
}

export function ExamErrorAlert({ error }: { error: TertiaryExamApiError }) {
  if (error.kind === 'denied') return <ExamDeniedNotice />;
  if (error.kind === 'policy_missing') {
    return (
      <Alert severity="warning" icon={<PolicyIcon />} role="alert">
        <AlertTitle>Policy not configured</AlertTitle>
        {error.message} This action stays unavailable until the policy is set.
        {error.correlationId ? ` Reference: ${error.correlationId}` : ''}
      </Alert>
    );
  }
  const title: Record<TertiaryExamApiError['kind'], string> = {
    denied: 'Access denied',
    policy_missing: 'Policy not configured',
    conflict: 'Conflict',
    validation: 'Check your entries',
    not_found: 'Not found',
    offline: 'Connection needed',
    server: 'Something went wrong',
  };
  return (
    <Alert severity="error" icon={<ErrorOutlineIcon />} role="alert">
      <AlertTitle>{title[error.kind]}</AlertTitle>
      {error.message}
      {error.code ? ` (${error.code})` : ''}
      {error.correlationId ? ` Reference: ${error.correlationId}` : ''}
    </Alert>
  );
}
