/**
 * FR-019.b: a person records that one fee replaces another, so a price
 * correction is not billed twice. Both fees are chosen from the list of the
 * school and year: structures and fee items of the same category.
 */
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
import { FeeChoice } from './FeeChoice';
import { recordFeeReplacement } from './fee-replacement-api';
import { ReplacesSelect } from './ReplacesSelect';
import { feeValue, useReplacementTargets, type FeeKind } from './replacement-targets';
import { useCollectionAction } from './use-collection-action';
import { useFeeChoices, useFeeSession } from './use-fee-choices';

export interface ReplacementStart {
  school?: string;
  year?: string;
  fee?: { kind: FeeKind; id: string };
  replaced?: { kind: FeeKind; id: string };
}

export function FeeReplacementDialog({ title, start, onClose }: {
  title: string;
  start: ReplacementStart;
  onClose: (recorded?: boolean) => void;
}) {
  const session = useFeeSession();
  const [school, setSchool] = useState(start.school ?? session.single);
  const [year, setYear] = useState(start.year ?? '');
  const [fee, setFee] = useState(start.fee ? feeValue(start.fee) : '');
  const [replaced, setReplaced] = useState(start.replaced ? feeValue(start.replaced) : '');
  const [reason, setReason] = useState('');
  const { schools, years } = useFeeChoices(session, school, year, false, false);
  const targets = useReplacementTargets(school, year);
  const chosen = targets.fees.find((row) => feeValue(row) === fee);
  const action = useCollectionAction((intentId) =>
    recordFeeReplacement(intentId, chosen!, replaced, reason),
    [session.key, school, year, fee, replaced, reason],
  );
  const changed = () => {
    if (action.phase === 'failed') action.reset();
  };
  const save = async () => {
    if (await action.execute()) onClose(true);
  };

  return (
    <Dialog open onClose={() => onClose()} fullWidth maxWidth="xs" aria-labelledby="replacement-title">
      <DialogTitle id="replacement-title">{title}</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
        {!start.school && session.schools.length > 1 && (
          <FeeChoice id="replacement-school" label="School" list={schools} value={school}
            onChange={(value) => { changed(); setSchool(value); setFee(''); setReplaced(''); }} />
        )}
        {!start.year && (
          <FeeChoice id="replacement-year" label="Academic year" list={years} value={year}
            onChange={(value) => { changed(); setYear(value); setFee(''); setReplaced(''); }} />
        )}
        <TextField
          select
          id="replacement-fee"
          label="New fee"
          slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          value={chosen ? fee : ''}
          disabled={Boolean(start.fee)}
          onChange={(event) => { changed(); setFee(event.target.value); setReplaced(''); }}
        >
          <option value="">Choose the new fee</option>
          {targets.fees.map((row) => (
            <option key={feeValue(row)} value={feeValue(row)}>
              {[row.name, row.gradeName].filter(Boolean).join(' · ')}
            </option>
          ))}
        </TextField>
        <ReplacesSelect targets={targets} category={chosen?.category ?? ''} exclude={chosen?.id}
          value={replaced} onChange={(value) => { changed(); setReplaced(value); }} />
        <TextField
          id="replacement-reason"
          label="Reason"
          value={reason}
          onChange={(event) => { changed(); setReason(event.target.value); }}
          slotProps={{ htmlInput: { maxLength: 500 } }}
        />
        <Typography variant="body2">This is recorded once and cannot be changed.</Typography>
        {action.failure && (
          <CollectionFailureNotice failure={action.failure}
            onRetry={action.failure.kind === 'indeterminate' ? () => void save() : undefined} />
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => onClose()} sx={TARGET_SX}>Cancel</Button>
        <Button
          variant="contained"
          sx={TARGET_SX}
          disabled={!chosen || !replaced || reason.trim().length < 3 || !action.online || action.phase === 'running'}
          onClick={() => void save()}
        >
          Record replacement
        </Button>
      </DialogActions>
    </Dialog>
  );
}
