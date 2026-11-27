/**
 * One exit custody work item with its own status and retry (feature-16 FR-008).
 * Items never share state: one item failing or being interrupted does not block
 * another. An interrupted completion is shown as "Interrupted" with a Resume
 * action that re-sends the same idempotency key.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ListItem from '@mui/material/ListItem';
import Typography from '@mui/material/Typography';
import { completeCustodyItem, type CustodyItem } from '../../employmentApi';
import { classifyEmploymentError, errorMessage, type EmploymentErrorKind } from '../../employmentErrors';
import { StatusChip } from '../PageStates';
import { beginCompletion, finishCompletion, pendingKey } from './resumeKeys';

export const ITEM_KIND_LABELS: Record<string, string> = {
  asset_return: 'Return of school property',
  handover: 'Work handover',
  retention: 'Record retention',
  payslip_access: 'Payslip access kept available',
  disputed_debt: 'Disputed amount (recorded only; never holds pay)',
  missing_asset: 'Missing property (recorded only; never holds pay)',
};

export function ExitItemRow({
  item,
  online,
  onDone,
}: {
  item: CustodyItem;
  online: boolean;
  onDone: (updated: CustodyItem) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<EmploymentErrorKind | null>(null);
  const done = item.status === 'done';
  const interrupted = !done && !busy && pendingKey(item.id) !== null;
  const shownStatus = done ? 'done' : interrupted ? 'interrupted' : item.status;
  const label = ITEM_KIND_LABELS[item.item_kind] ?? item.item_kind.replace(/_/g, ' ');
  const messageId = `exit-item-${item.id}-message`;

  const complete = async () => {
    setBusy(true);
    setFailure(null);
    const key = beginCompletion(item.id);
    try {
      const updated = await completeCustodyItem(item.id, key);
      finishCompletion(item.id);
      onDone({ ...item, ...updated, status: 'done' });
    } catch (error) {
      const kind = classifyEmploymentError(error).kind;
      // A definite refusal is not an interruption: drop the key so a later try is a new intent.
      if (kind !== 'offline' && kind !== 'unknown') finishCompletion(item.id);
      setFailure(kind);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ListItem divider data-testid={`exit-item-${item.id}`} sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
      <Box sx={{ flex: 1, minWidth: 220 }}>
        <Typography sx={{ fontWeight: 600 }}>{label}</Typography>
        {item.evidence_ref && <Typography sx={{ color: 'text.secondary' }}>Reference: {item.evidence_ref}</Typography>}
        {interrupted && (
          <Typography sx={{ color: 'text.secondary' }}>
            The last attempt was interrupted before we heard back. Resume to finish it; it will not be recorded twice.
          </Typography>
        )}
        {failure && (
          <Typography id={messageId} role="alert" sx={{ color: 'error.main', mt: 0.5 }}>
            {errorMessage(failure)}
          </Typography>
        )}
      </Box>
      <StatusChip status={shownStatus} />
      {!done && (
        <Button
          size="small"
          variant="outlined"
          disabled={busy || !online}
          onClick={() => void complete()}
          aria-describedby={failure ? messageId : undefined}
        >
          {busy ? 'Saving…' : interrupted ? 'Resume' : failure ? 'Try again' : 'Mark done'}
        </Button>
      )}
    </ListItem>
  );
}
