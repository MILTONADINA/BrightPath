/** FR-019.d: the old and new fee of one refused learner, and the act that links them. */
import { useState } from 'react';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { AdditionalFeeDialog } from './AdditionalFeeDialog';
import { TARGET_SX } from './CollectionStates.helpers';
import { FeeReplacementDialog } from './FeeReplacementDialog';
import type { RefusedReplacement } from './fee-replacement-api';

const names = (fees: RefusedReplacement['new_fees']) => fees.map((fee) => fee.name).join(', ');

export function ReplacementRefusal({
  school,
  year,
  refusal,
}: {
  school?: string;
  year?: string;
  refusal?: RefusedReplacement;
}) {
  const [open, setOpen] = useState(false);
  const [recorded, setRecorded] = useState(false);
  const [adding, setAdding] = useState(false);
  const [sent, setSent] = useState(false);
  const canAdd = school && year && refusal && refusal.old_fees.length > 0;
  return (
    <>
      {refusal && refusal.old_fees.length > 0 && (
        <Typography variant="body2">
          {`Billed before: ${names(refusal.old_fees)}. New fee: ${names(refusal.new_fees)}.`}
        </Typography>
      )}
      {recorded ? (
        <Typography role="status" variant="body2">
          Recorded. Issue a new batch to decide this learner again.
        </Typography>
      ) : (
        <Button size="small" sx={TARGET_SX} onClick={() => setOpen(true)}>
          Record which fee it replaces
        </Button>
      )}
      {sent ? (
        <Typography role="status" variant="body2">
          Sent for approval. The learner is billed only after a second person approves.
        </Typography>
      ) : (
        canAdd &&
        !recorded && (
          <Button size="small" sx={TARGET_SX} onClick={() => setAdding(true)}>
            This is an additional fee
          </Button>
        )
      )}
      {adding && canAdd && (
        <AdditionalFeeDialog
          year={year}
          refusal={refusal}
          onClose={(saved) => {
            setSent(Boolean(saved));
            setAdding(false);
          }}
        />
      )}
      {open && (
        <FeeReplacementDialog
          title="Record which fee it replaces"
          start={{ school, year, fee: refusal?.new_fees[0], replaced: refusal?.old_fees[0] }}
          onClose={(saved) => {
            setRecorded(Boolean(saved));
            setOpen(false);
          }}
        />
      )}
    </>
  );
}
