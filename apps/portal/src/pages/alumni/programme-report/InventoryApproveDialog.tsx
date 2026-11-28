// Approve a mentorship event inventory (FR-007): purpose, covered measures,
// denominator, nonresponse semantics, retention and effective window. Every
// field the backend DTO requires is required here; nothing is defaulted, so a
// missing purpose can never be approved by omission.

import { useCallback, useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  FormGroup,
  FormLabel,
  Stack,
  TextField,
} from '@mui/material';
import {
  createEventInventory,
  PROGRAMME_MEASURE_KINDS,
  type EventInventory,
  type EventInventoryInput,
  type ProgrammeMeasureKind,
} from '@/lib/api/alumni-programme-report';
import { useMentorshipIntent } from '../mentorship/useMentorshipIntent';
import { CONTROL_SX, TARGET_SX } from '../mentorship/mentorship-ui.helpers';
import type { ReportError } from './programme-report-ui';
import { MEASURE_LABEL, REPORT_ERROR_TEXT } from './programme-report-ui.helpers';

const TEXT_FIELDS = [
  ['purpose', 'Purpose', 'Why these measures are collected'],
  ['denominator_rule', 'Denominator', 'Which recorded events each measure is counted against'],
  ['nonresponse_rule', 'Nonresponse semantics', 'How an event that was not observed is recorded and reported'],
  ['retention_rule', 'Retention', 'How long recorded events are kept, and how they are removed'],
] as const;
type TextKey = (typeof TEXT_FIELDS)[number][0];

export interface InventoryApproveDialogProps {
  open: boolean;
  onClose: () => void;
  onApproved: (inventory: EventInventory) => void;
  onDenied: (error: ReportError) => void;
}

function toIso(date: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const t = Date.parse(`${date}T00:00:00Z`);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

export default function InventoryApproveDialog({ open, onClose, onApproved, onDenied }: InventoryApproveDialogProps) {
  const send = useCallback((i: EventInventoryInput, id: string) => createEventInventory(i, id), []);
  const intent = useMentorshipIntent<EventInventoryInput, EventInventory>(send);
  const [text, setText] = useState<Record<TextKey, string>>({
    purpose: '',
    denominator_rule: '',
    nonresponse_rule: '',
    retention_rule: '',
  });
  const [kinds, setKinds] = useState<ProgrammeMeasureKind[]>([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [touched, setTouched] = useState(false);
  const busy = intent.status === 'submitting';
  const checking = intent.status === 'checking';

  const fromIso = toIso(from);
  const toIsoValue = to ? toIso(to) : null;
  const textInvalid = (k: TextKey) => text[k].trim().length < 3 || text[k].trim().length > 300;
  const windowInvalid = !fromIso || (to !== '' && (!toIsoValue || toIsoValue <= fromIso));
  const invalid = TEXT_FIELDS.some(([k]) => textInvalid(k)) || kinds.length === 0 || windowInvalid;

  const toggle = (k: ProgrammeMeasureKind) =>
    setKinds((prev) => (prev.includes(k) ? prev.filter((x) => x !== k) : PROGRAMME_MEASURE_KINDS.filter((x) => x === k || prev.includes(x))));

  const submit = async () => {
    setTouched(true);
    if (!checking && (invalid || !fromIso)) return;
    const input: EventInventoryInput = {
      purpose: text.purpose.trim(),
      measure_kinds: kinds,
      denominator_rule: text.denominator_rule.trim(),
      nonresponse_rule: text.nonresponse_rule.trim(),
      retention_rule: text.retention_rule.trim(),
      effective_from: fromIso ?? '',
      ...(toIsoValue ? { effective_to: toIsoValue } : {}),
    };
    const out = checking ? await intent.checkStatus() : await intent.submit(input);
    if (out.result) {
      intent.reset();
      onApproved(out.result);
    } else if (out.error && (out.error.kind === 'capability' || out.error.kind === 'release-disabled')) {
      onDenied(out.error);
    }
  };

  const close = () => {
    if (busy) return;
    if (!checking) intent.reset();
    onClose();
  };

  return (
    <Dialog open={open} onClose={close} aria-labelledby="inventory-approve-title" fullWidth maxWidth="sm">
      <DialogTitle id="inventory-approve-title">Approve an event inventory</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {TEXT_FIELDS.map(([key, label, help]) => (
            <TextField
              key={key}
              label={label}
              value={text[key]}
              onChange={(e) => setText((t) => ({ ...t, [key]: e.target.value }))}
              required
              multiline
              minRows={2}
              disabled={busy || checking}
              error={touched && textInvalid(key)}
              helperText={touched && textInvalid(key) ? `${label} is required (3 to 300 characters).` : help}
              slotProps={{ htmlInput: { maxLength: 300 } }}
            />
          ))}
          <FormGroup sx={CONTROL_SX}>
            <FormLabel component="legend" required>
              Measures this inventory covers
            </FormLabel>
            {PROGRAMME_MEASURE_KINDS.map((k) => (
              <FormControlLabel
                key={k}
                control={<Checkbox checked={kinds.includes(k)} onChange={() => toggle(k)} disabled={busy || checking} />}
                label={MEASURE_LABEL[k]}
              />
            ))}
            {touched && kinds.length === 0 && (
              <Alert severity="error" role="alert">Choose at least one measure.</Alert>
            )}
          </FormGroup>
          <TextField
            label="Effective from"
            type="date"
            required
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            disabled={busy || checking}
            error={touched && !fromIso}
            helperText={touched && !fromIso ? 'Effective from is required.' : 'First day collection may start (UTC).'}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            label="Effective to (optional)"
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            disabled={busy || checking}
            error={touched && to !== '' && windowInvalid}
            helperText={touched && to !== '' && windowInvalid ? 'Must be after the start date.' : 'Leave empty for no end date.'}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          {intent.error && (
            <Alert severity={checking ? 'warning' : 'error'} role="alert" data-error-kind={intent.error.kind}>
              {REPORT_ERROR_TEXT[intent.error.kind]}
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={close} disabled={busy} sx={TARGET_SX}>
          Cancel
        </Button>
        <Button variant="contained" onClick={() => void submit()} disabled={busy} sx={TARGET_SX}>
          {busy ? 'Approving…' : checking ? 'Check status' : 'Approve inventory'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
