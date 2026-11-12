/**
 * Shared presentation for the grade lifecycle: refusal alerts, the
 * "one current state" banner and value formatting. A value that was never
 * entered is shown as "Not entered", never as zero (FR-001, FR-018).
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Chip from '@mui/material/Chip';
import type { GradeVersionState } from '@/lib/api/academic-publication/grade-publication';
import type { LifecycleErrorView } from './lifecycle-errors';

export function formatGradeValue(value: string | null, maxValue?: string | null): string {
  if (value === null || value === undefined) return 'Not entered';
  return maxValue ? `${value} / ${maxValue}` : value;
}

const STATE_COLOR: Record<
  GradeVersionState,
  'default' | 'info' | 'success' | 'warning' | 'error' | 'secondary'
> = {
  DRAFT: 'default',
  SUBMITTED: 'info',
  RETURNED: 'warning',
  MODERATED: 'info',
  APPROVED: 'secondary',
  REJECTED: 'error',
  PUBLISHED: 'success',
  WITHDRAWN: 'warning',
};

export function GradeStateChip({ state }: { state: GradeVersionState }) {
  return (
    <Chip
      size="small"
      label={state.charAt(0) + state.slice(1).toLowerCase()}
      color={STATE_COLOR[state] ?? 'default'}
      data-testid={`grade-state-${state}`}
    />
  );
}

export function LifecycleErrorAlert({ error }: { error: LifecycleErrorView | null }) {
  if (!error) return null;
  return (
    <Alert
      severity={error.kind === 'indeterminate' ? 'warning' : 'error'}
      role="alert"
      data-testid={`lifecycle-error-${error.kind}`}
      sx={{ mt: 1 }}
    >
      <AlertTitle>{error.title}</AlertTitle>
      {error.message}
      {error.code ? ` (${error.code})` : ''}
    </Alert>
  );
}

/**
 * FR-011 / US-01.11: every channel exposes ONE current state per learner.
 * The published table lists only the current published version; withdrawn,
 * superseded and unpublished versions appear only in authorized history.
 */
export function OneCurrentStateBanner() {
  return (
    <Alert severity="info" data-testid="one-current-state-banner" sx={{ mb: 2 }}>
      One current state per learner: this list shows only the current published version.
      Withdrawn, superseded and unpublished versions are kept as history and are never shown
      as current. Publication is visible to authorized staff only.
    </Alert>
  );
}
