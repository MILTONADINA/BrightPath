/**
 * Record-settlement entry fields (spec Screen Requirements, "Record
 * settlement"). Cash and bank references each live in their own reference
 * type; the field label changes with the method so the two are never mixed.
 */
import Typography from '@mui/material/Typography';
import { LEDGER_CURRENCIES } from '@/lib/api/financial/finance-adjustments/money';
import { SETTLEMENT_KINDS, SETTLEMENT_NAMESPACE } from '@/lib/api/financial/finance-adjustments/types';
import {
  PAYER_TEXT_MAX_LENGTH,
  SETTLEMENT_KIND_TEXT,
  type SettlementField,
  type SettlementFormErrors,
  type SettlementFormValues,
} from '../settlement-form-helper';
import type { StatementLearners } from '../useStatementLearners';
import { SelectInput, TextInput } from './FormFields';
import { LearnerPicker } from './LearnerPicker';

const KIND_OPTIONS = SETTLEMENT_KINDS.map((k) => [k, SETTLEMENT_KIND_TEXT[k].label] as const);
const CURRENCY_OPTIONS = LEDGER_CURRENCIES.map((c) => [c, c] as const);

export function SettlementFormFields(props: {
  values: SettlementFormValues;
  errors: SettlementFormErrors;
  onChange: (field: SettlementField, value: string) => void;
  disabled: boolean;
  learners: StatementLearners;
}) {
  const { values, errors, onChange, disabled, learners } = props;
  const common = (field: SettlementField) => ({
    id: `settlement-${field}`,
    value: values[field],
    onChange: (value: string) => onChange(field, value),
    error: errors[field],
    disabled,
  });
  const referenceLabel = values.kind ? SETTLEMENT_KIND_TEXT[values.kind].reference : 'Reference';
  return (
    <>
      <Typography variant="h6" component="h2" sx={{ mt: 2 }}>
        What was received
      </Typography>
      <SelectInput
        {...common('kind')}
        label="Method"
        placeholder="Choose cash or bank"
        options={KIND_OPTIONS}
        required
      />
      <TextInput
        {...common('reference')}
        label={referenceLabel}
        required
        maxLength={64}
        help={
          values.kind
            ? `Reference type: ${SETTLEMENT_NAMESPACE[values.kind]}. Cash and bank references are checked separately.`
            : 'Choose the method first. Cash and bank references are checked separately.'
        }
      />
      <TextInput
        {...common('captured_on')}
        label="Date received"
        required
        placeholder="YYYY-MM-DD"
        help="Format: YYYY-MM-DD."
      />
      <SelectInput
        {...common('currency')}
        label="Currency"
        placeholder="Choose the currency"
        options={CURRENCY_OPTIONS}
        required
        help="There is no default currency."
      />
      <TextInput
        {...common('amount')}
        label="Amount received"
        required
        inputMode="decimal"
        help="Digits and an optional decimal point. Amounts are never rounded."
      />
      <Typography variant="h6" component="h2" sx={{ mt: 2 }}>
        Who it is for
      </Typography>
      <TextInput
        {...common('payer_text')}
        label="Payer name"
        required
        maxLength={PAYER_TEXT_MAX_LENGTH}
        help="As written on the receipt. It does not give this person any access."
      />
      <LearnerPicker {...common('student_id')} learners={learners} />
      <Typography variant="body2" sx={{ mt: 1 }}>
        School: set by the server from your sign-in. It cannot be changed here.
      </Typography>
      <Typography variant="h6" component="h2" sx={{ mt: 2 }}>
        Custody and allocation
      </Typography>
      <TextInput
        {...common('custody_evidence_ref')}
        label="Custody evidence reference"
        required
        maxLength={200}
        help="For example the cash book page or the deposit slip number."
      />
      <Typography variant="body2" sx={{ mt: 1 }}>
        Custody holder: you. The server records your own staff record from your sign-in.
      </Typography>
      <TextInput
        {...common('proposed_obligation_id')}
        label="Invoice to propose for allocation (optional)"
        help="This only proposes an allocation. Allocating is a separate step."
      />
    </>
  );
}
