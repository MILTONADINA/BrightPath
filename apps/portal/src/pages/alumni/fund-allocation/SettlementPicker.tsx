// Feature 48 SL-5: pick a settled donation that still has money to allocate.
// Loading, failed, not in the release and none are four different states.

import { useId } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { alumniErrorCode } from '@/lib/api/alumni-onboarding';
import { formatAllocationMoney, type AllocatableSettlement } from '@/lib/api/fund-allocations';
import { TOUCH_TARGET_SX } from './AlumniOutcomeAlert.helpers';

export function ReadFailure({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const code = alumniErrorCode(error);
  if (code === 'RELEASE.OPERATION.DISABLED' || code === 'RELEASE_AUTHORITY_UNAVAILABLE') {
    return <Alert severity="info">This is not available in your school&apos;s release.</Alert>;
  }
  return (
    <Alert
      severity="error"
      role="alert"
      action={
        <Button color="inherit" sx={TOUCH_TARGET_SX} onClick={onRetry}>
          Retry
        </Button>
      }
    >
      Could not load. Try again.
    </Alert>
  );
}

function optionText(row: AllocatableSettlement): string {
  const name = `${row.receipt_number}, ${row.payment_date}`;
  if (row.blocked || row.remaining_minor === null || row.settled_minor === null) {
    return `${name}: ${row.currency} cannot be allocated yet`;
  }
  const left = formatAllocationMoney(row.remaining_minor, row.currency);
  return `${name}: ${left} unallocated of ${formatAllocationMoney(row.settled_minor, row.currency)}`;
}

export interface SettlementPickerProps {
  rows: AllocatableSettlement[];
  selectedId: string;
  onPick: (row: AllocatableSettlement) => void;
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  hasMore: boolean;
  onMore: () => void;
  /** SL-8: locked while a request is being sent or its outcome is unknown. */
  disabled?: boolean;
}

export function SettlementPicker({ rows, selectedId, onPick, loading, error, onRetry, hasMore, onMore, disabled }: SettlementPickerProps) {
  const fieldId = useId();
  if (loading) return <CircularProgress aria-label="Loading settled donations" />;
  if (error) return <ReadFailure error={error} onRetry={onRetry} />;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      {rows.length === 0 && !hasMore ? (
        <Alert severity="info" role="status">
          No settled donation has an unallocated amount.
        </Alert>
      ) : null}
      {rows.length > 0 ? (
        <TextField
          select
          disabled={disabled}
          id={fieldId}
          label="Settled donation"
          value={selectedId}
          onChange={(event) => {
            const row = rows.find((each) => each.settlement_id === event.target.value);
            if (row) onPick(row);
          }}
          slotProps={{ select: { MenuProps: { disablePortal: false } } }}
        >
          {rows.map((row) => (
            <MenuItem key={row.settlement_id} value={row.settlement_id} disabled={!!row.blocked} sx={TOUCH_TARGET_SX}>
              {optionText(row)}
            </MenuItem>
          ))}
        </TextField>
      ) : null}
      {rows.some((row) => row.blocked) ? (
        <Alert severity="info">
          Amounts in TND or LYD cannot be allocated yet: settlements are stored with two decimals and these
          currencies have three.
        </Alert>
      ) : null}
      {hasMore ? (
        <Button variant="outlined" onClick={onMore} sx={TOUCH_TARGET_SX}>
          Load more donations
        </Button>
      ) : null}
    </Box>
  );
}
