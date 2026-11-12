/**
 * Disclosure request dialog (US-10.4). Reason, recipient, lawful basis and at
 * least one field are all required; submit stays disabled until all four are
 * present. An emergency label never replaces a lawful basis. The lawful basis
 * options come from the active policy version; the backend has no read route
 * for it yet, so with no options the dialog says so and cannot submit.
 * Focus returns to the trigger when the dialog closes (MUI restores focus).
 */
import { useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import FormLabel from '@mui/material/FormLabel';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import {
  classifyCounselingError,
  newIntentId,
  type DisclosureRequestResult,
} from '@/lib/api/counseling-cases';
import { useRequestDisclosure } from '@/hooks/useCounselingCases';
import { TOUCH_TARGET } from '../CounselingStates';

/**
 * Provisional field checklist: the case elements this system holds. The spec
 * names no closed field list (open question).
 */
export const DISCLOSURE_FIELDS = [
  { code: 'case_status', label: 'Case status' },
  { code: 'support_plan_goals', label: 'Support plan goals' },
  { code: 'safety_actions', label: 'Safety actions taken' },
] as const;

const TEXT_MAX = 500;

export function disclosureReady(input: {
  reason: string;
  recipient: string;
  basis: string;
  fields: string[];
}): boolean {
  return Boolean(input.reason.trim() && input.recipient.trim() && input.basis && input.fields.length > 0);
}

const ERROR_TEXT: Record<string, string> = {
  'COUNSELING.DISCLOSURE.INCOMPLETE': 'Reason, recipient, lawful basis and fields are all required.',
  'COUNSELING.LAWFUL_BASIS.UNLISTED': 'That lawful basis is not listed in the active counseling policy.',
  'COUNSELING.POLICY.ABSENT': 'No counseling policy is published for this school, so disclosure is disabled.',
};

export default function DisclosureDialog({
  caseId,
  open,
  lawfulBases,
  onClose,
  onRequested,
}: {
  caseId: string;
  open: boolean;
  lawfulBases: readonly string[];
  onClose: () => void;
  onRequested: (result: DisclosureRequestResult) => void;
}) {
  const request = useRequestDisclosure(caseId);
  const intentRef = useRef<string | null>(null);
  const [reason, setReason] = useState('');
  const [recipient, setRecipient] = useState('');
  const [basis, setBasis] = useState('');
  const [fields, setFields] = useState<string[]>([]);
  const [emergency, setEmergency] = useState(false);

  const ready = disclosureReady({ reason, recipient, basis, fields }) && !request.isPending;
  const failure = request.error ? classifyCounselingError(request.error) : null;
  const edit = (apply: () => void) => {
    intentRef.current = null;
    apply();
  };
  const toggleField = (code: string) =>
    edit(() => setFields((current) => (current.includes(code) ? current.filter((f) => f !== code) : [...current, code])));

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    intentRef.current = intentRef.current ?? newIntentId();
    request.mutate(
      {
        input: {
          reason: reason.trim(),
          recipient: recipient.trim(),
          lawful_basis_code: basis,
          fields,
          urgency: emergency ? 'EMERGENCY' : 'ROUTINE',
        },
        intentId: intentRef.current,
      },
      {
        onSuccess: (result) => {
          intentRef.current = null;
          onRequested(result);
          onClose();
        },
      }
    );
  };

  return (
    <Dialog open={open} onClose={onClose} aria-labelledby="disclosure-dialog-title" fullWidth maxWidth="sm">
      <form onSubmit={onSubmit} noValidate>
        <DialogTitle id="disclosure-dialog-title">Request a disclosure</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {lawfulBases.length === 0 ? (
              <Alert severity="info" role="status">
                No lawful basis is available from an active counseling policy, so a disclosure cannot be
                requested.
              </Alert>
            ) : null}
            {failure ? (
              <Alert severity="error" role="alert">
                {failure.kind === 'denied'
                  ? 'You cannot request a disclosure for this case.'
                  : (failure.code && ERROR_TEXT[failure.code]) ||
                    'The request could not be sent. Nothing was disclosed.'}
              </Alert>
            ) : null}
            <TextField
              label="Reason"
              value={reason}
              onChange={(e) => edit(() => setReason(e.target.value.slice(0, TEXT_MAX)))}
              required
              multiline
              minRows={2}
            />
            <TextField
              label="Recipient"
              value={recipient}
              onChange={(e) => edit(() => setRecipient(e.target.value.slice(0, TEXT_MAX)))}
              required
            />
            <FormControl fullWidth required disabled={lawfulBases.length === 0}>
              <InputLabel id="disclosure-basis-label">Lawful basis</InputLabel>
              <Select
                labelId="disclosure-basis-label"
                label="Lawful basis"
                value={basis}
                onChange={(e) => edit(() => setBasis(String(e.target.value)))}
                sx={TOUCH_TARGET}
              >
                {lawfulBases.map((code) => (
                  <MenuItem key={code} value={code} sx={TOUCH_TARGET}>
                    {code}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl component="fieldset" required>
              <FormLabel component="legend">Fields to disclose</FormLabel>
              <FormGroup>
                {DISCLOSURE_FIELDS.map((field) => (
                  <FormControlLabel
                    key={field.code}
                    control={
                      <Checkbox
                        checked={fields.includes(field.code)}
                        onChange={() => toggleField(field.code)}
                        sx={TOUCH_TARGET}
                      />
                    }
                    label={field.label}
                  />
                ))}
              </FormGroup>
            </FormControl>
            <FormControlLabel
              control={
                <Checkbox
                  checked={emergency}
                  onChange={(e) => edit(() => setEmergency(e.target.checked))}
                  sx={TOUCH_TARGET}
                />
              }
              label="Emergency (a lawful basis is still required)"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} sx={TOUCH_TARGET}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={!ready} sx={TOUCH_TARGET}>
            Submit request
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
