/**
 * US-46.3 / FR-006: a fee is a separate exact-money obligation in the finance
 * ledger; the event holds only its reference. There is deliberately no
 * "paid", "free" or amount control: the backend resolves the reference in the
 * finance ledger and refuses one it cannot find.
 */
import TextField from '@mui/material/TextField';
import { STATE_COPY } from './alumniEventEditorCopy';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isFeeReferenceValid(value: string): boolean {
  return value.trim() === '' || UUID.test(value.trim());
}

interface Props {
  value: string;
  disabled?: boolean;
  onChange: (next: string) => void;
}

export function EventFeeObligationField({ value, disabled, onChange }: Props) {
  const valid = isFeeReferenceValid(value);
  return (
    <TextField
      label="Fee obligation reference (optional)"
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      error={!valid}
      helperText={valid ? STATE_COPY.feeObligation : 'Enter the obligation reference from the finance ledger.'}
      fullWidth
    />
  );
}
