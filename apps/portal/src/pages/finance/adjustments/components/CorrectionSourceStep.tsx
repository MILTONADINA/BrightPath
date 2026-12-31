/**
 * Corrections step 1: load the source settlement by its ID. The correction
 * form appears only for a source the server returned to this user.
 */
import { useState, type FormEvent } from 'react';
import { useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import type { SettlementRecord } from '@/lib/api/financial/finance-adjustments/types';
import { LoadingState, ValueList } from './AdjustmentsStatus';
import { TextInput } from './FormFields';
import { formatLedgerMoney, UUID_V4 } from './money-format-helper';

export function CorrectionSourceStep(props: {
  source: SettlementRecord | null;
  loading: boolean;
  online: boolean;
  onLoad: (id: string) => void;
}) {
  const [id, setId] = useState('');
  const [error, setError] = useState<string | undefined>();
  useUnsavedInputGuard(props.loading || (id.trim() !== '' && props.source?.id !== id.trim().toLowerCase()), id);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = id.trim();
    if (!UUID_V4.test(trimmed)) {
      setError('Enter the full settlement ID (format xxxxxxxx-xxxx-4xxx-xxxx-xxxxxxxxxxxx).');
      return;
    }
    setError(undefined);
    props.onLoad(trimmed.toLowerCase());
  };

  return (
    <Box component="form" noValidate onSubmit={submit} aria-label="Source settlement">
      <Typography variant="h6" component="h2" sx={{ mt: 2 }}>
        Step 1: Source settlement
      </Typography>
      <TextInput
        id="correction-source-id"
        label="Source settlement ID"
        value={id}
        onChange={(value) => {
          setId(value);
          setError(undefined);
        }}
        error={error}
        help="The settlement being corrected. Its recorded facts are never changed."
        required
      />
      <Button type="submit" variant="outlined" disabled={props.loading || !props.online}>
        Load source
      </Button>
      {props.loading ? <LoadingState label="Loading the source settlement." /> : null}
      {props.source ? (
        <ValueList
          items={[
            ['Settlement ID', props.source.id],
            ['Method', props.source.kind],
            ['Reference', `${props.source.reference_namespace}: ${props.source.reference}`],
            ['Date received', props.source.captured_on],
            ['Amount received', formatLedgerMoney(props.source.money)],
            ['Payer', props.source.payer_text ?? props.source.payer_ref],
            ['Learner ID', props.source.student_id],
          ]}
        />
      ) : null}
    </Box>
  );
}
