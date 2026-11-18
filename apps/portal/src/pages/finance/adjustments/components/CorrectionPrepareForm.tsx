/**
 * Corrections step 2 (preparer): kind, amount in the source currency, base
 * version, reason and evidence. Preparing only creates a correction that
 * waits for a different person to approve it.
 */
import type { FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import type { SettlementRecord } from '@/lib/api/financial/finance-adjustments/types';
import {
  CORRECTION_KIND_OPTIONS,
  type CorrectionField,
  type CorrectionFormErrors,
  type CorrectionFormValues,
} from '../correction-form-helper';
import { LoadingState } from './AdjustmentsStatus';
import { SelectInput, TextInput } from './FormFields';

export function CorrectionPrepareForm(props: {
  source: SettlementRecord;
  values: CorrectionFormValues;
  errors: CorrectionFormErrors;
  onChange: (field: CorrectionField, value: string) => void;
  onSubmit: (event: FormEvent) => void;
  pending: boolean;
  online: boolean;
  retryLabel: boolean;
}) {
  const { values, errors, onChange } = props;
  const common = (field: CorrectionField) => ({
    id: `correction-${field}`,
    value: values[field],
    onChange: (value: string) => onChange(field, value),
    error: errors[field],
    disabled: props.pending,
  });
  return (
    <Box component="form" noValidate onSubmit={props.onSubmit} aria-label="Prepare correction">
      <Typography variant="h6" component="h2" sx={{ mt: 3 }}>
        Step 2: Prepare the correction
      </Typography>
      <SelectInput
        {...common('kind')}
        label="Kind of correction"
        placeholder="Choose the kind"
        options={CORRECTION_KIND_OPTIONS}
        required
      />
      <TextInput
        {...common('amount')}
        label={`Amount (${props.source.money.currency})`}
        required
        inputMode="decimal"
        help={`Currency is fixed to the source currency, ${props.source.money.currency}.`}
      />
      <TextInput
        {...common('base_version')}
        label="Base version"
        required
        inputMode="numeric"
        help="The number of approved corrections on this source when you started. If it is out of date the server refuses with a conflict."
      />
      <TextInput {...common('reason')} label="Reason" required multiline maxLength={500} />
      <TextInput
        {...common('evidence_ref')}
        label="Evidence reference"
        required
        maxLength={200}
        help="For example the signed request form number."
      />
      <TextInput
        {...common('destination_ref')}
        label="Destination reference (optional)"
        maxLength={200}
        help="Where a refund is sent, if this is a refund."
      />
      <TextInput
        {...common('prior_correction_id')}
        label="Earlier correction ID this follows (optional)"
      />
      {props.pending ? <LoadingState label="Sending the correction for approval." /> : null}
      <Button type="submit" variant="contained" sx={{ mt: 2 }} disabled={props.pending || !props.online}>
        {props.retryLabel ? 'Try again with the same details' : 'Send for approval'}
      </Button>
    </Box>
  );
}
