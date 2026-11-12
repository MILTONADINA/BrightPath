/**
 * Feature 40 FR-015: optimistic pending work is never shown as success.
 *
 * One polite live region, always mounted (so the first change is announced),
 * announces exactly one status per phase. Callers must not ALSO raise a toast
 * for the same change: a double announcement is a defect (Edge Cases).
 * "Saved" appears only for the `confirmed` phase, which a caller may set only
 * from the backend's authoritative answer, never from an optimistic update.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { mutationLabel, type UxMutationPhase } from '@/lib/ux/ux-contracts';
import { UX_COPY } from '@/lib/ux/ux-copy';
import { StatusChip, type UxStatusTone } from './StatusChip';

const TONE: Record<Exclude<UxMutationPhase, 'idle'>, UxStatusTone> = {
  pending: 'pending',
  confirmed: 'success',
  failed: 'error',
  unknown: 'warning',
};

export interface PendingMutationStatusProps {
  phase: UxMutationPhase;
  /** Original reference shown when the outcome is unknown. */
  reference?: string | null;
  /** Reconcile by reference; only offered for the unknown phase. */
  onCheckStatus?: () => void;
  id?: string;
}

export function PendingMutationStatus({ phase, reference, onCheckStatus, id }: PendingMutationStatusProps) {
  const label = mutationLabel(phase);
  return (
    <Box
      id={id}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      aria-label={UX_COPY.pending.region}
      aria-busy={phase === 'pending'}
      data-ux-mutation-phase={phase}
      sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, minHeight: 32 }}
    >
      {phase !== 'idle' && label ? <StatusChip tone={TONE[phase]} label={label} /> : null}
      {phase === 'unknown' && reference ? (
        <Box component="span" sx={{ fontFamily: 'monospace', userSelect: 'all' }} dir="ltr">
          {UX_COPY.outcomeUnknown.referenceLabel}: {reference}
        </Box>
      ) : null}
      {phase === 'unknown' && onCheckStatus ? (
        <Button variant="outlined" onClick={onCheckStatus} sx={{ minHeight: 48, minWidth: 48 }}>
          {UX_COPY.outcomeUnknown.checkStatus}
        </Button>
      ) : null}
    </Box>
  );
}

export default PendingMutationStatus;
