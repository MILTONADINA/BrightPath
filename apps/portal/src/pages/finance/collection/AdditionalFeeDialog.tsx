/** FR-019.j: "This is an additional fee", with a reason, for one refused learner. */
import { useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { CollectionFailureNotice } from './CollectionStates';
import { TARGET_SX } from './CollectionStates.helpers';
import { recordFeeAddition } from './fee-addition-api';
import type { NamedFee, RefusedReplacement } from './fee-replacement-api';
import { useCollectionAction } from './use-collection-action';

function FeeSelect({
  id,
  label,
  fees,
  value,
  onChange,
}: {
  id: string;
  label: string;
  fees: NamedFee[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <TextField
      select
      id={id}
      label={label}
      value={value}
      slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
      onChange={(event) => onChange(event.target.value)}
    >
      {fees.map((fee) => (
        <option key={fee.id} value={fee.id}>
          {fee.name}
        </option>
      ))}
    </TextField>
  );
}

export function AdditionalFeeDialog({
  year,
  refusal,
  onClose,
}: {
  year: string;
  refusal: RefusedReplacement;
  onClose: (saved?: boolean) => void;
}) {
  const [fee, setFee] = useState(refusal.new_fees[0].id);
  const [billed, setBilled] = useState(refusal.old_fees[0].id);
  const [reason, setReason] = useState('');
  const action = useCollectionAction((intentId) =>
    recordFeeAddition(
      intentId,
      { refusedItem: refusal.item_id, year },
      refusal.new_fees.find((row) => row.id === fee)!,
      refusal.old_fees.find((row) => row.id === billed)!,
      reason
    ), [refusal.item_id,year,fee,billed,reason]
  );
  const changed = () => {
    if (action.phase === 'failed') action.reset();
  };
  const save = async () => {
    if (await action.execute()) onClose(true);
  };

  return (
    <Dialog open onClose={() => onClose()} fullWidth maxWidth="xs" aria-labelledby="addition-title">
      <DialogTitle id="addition-title">This is an additional fee</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
        <FeeSelect
          id="addition-new"
          label="Additional fee"
          fees={refusal.new_fees}
          value={fee}
          onChange={(value) => {
            changed();
            setFee(value);
          }}
        />
        <FeeSelect
          id="addition-old"
          label="Charged beside"
          fees={refusal.old_fees}
          value={billed}
          onChange={(value) => {
            changed();
            setBilled(value);
          }}
        />
        <TextField
          id="addition-reason"
          label="Reason"
          value={reason}
          slotProps={{ htmlInput: { maxLength: 500 } }}
          onChange={(event) => {
            changed();
            setReason(event.target.value);
          }}
        />
        <Typography variant="body2">
          A second person with the publish permission must approve it before anyone is billed.
        </Typography>
        {action.failure && (
          <CollectionFailureNotice
            failure={action.failure}
            onRetry={action.failure.kind === 'indeterminate' ? () => void save() : undefined}
          />
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => onClose()} sx={TARGET_SX}>
          Cancel
        </Button>
        <Button
          variant="contained"
          sx={TARGET_SX}
          disabled={reason.trim().length < 3 || !action.online || action.phase === 'running'}
          onClick={() => void save()}
        >
          Send for approval
        </Button>
      </DialogActions>
    </Dialog>
  );
}
