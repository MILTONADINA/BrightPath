import Alert from '@mui/material/Alert';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { AUDIT_EXPORT_PURPOSES, type AuditExportPurpose } from '@/lib/api/auditEvidence';
import { AUDIT_EVIDENCE_COPY } from './audit-evidence-copy';
import {
  disclosureWarning,
  formatAuditDate,
  windowIsValid,
  type AuditExportForm,
} from './audit-export-form';

const E = AUDIT_EVIDENCE_COPY.exports;

interface StepProps {
  form: AuditExportForm;
  onChange: (next: AuditExportForm) => void;
  operator: boolean;
  /** The school is the acting school and is not typed. */
  fixedSchool?: boolean;
}

function PurposeStep({ form, onChange }: StepProps) {
  return (
    <Stack spacing={2}>
      <TextField
        select
        required
        label={E.purpose}
        value={form.purpose}
        onChange={(e) => onChange({ ...form, purpose: e.target.value as AuditExportPurpose })}
      >
        {AUDIT_EXPORT_PURPOSES.map((purpose) => (
          <MenuItem key={purpose} value={purpose}>
            {E.purposes[purpose]}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        required
        label={E.purposeReference}
        value={form.purpose_reference}
        onChange={(e) => onChange({ ...form, purpose_reference: e.target.value })}
        slotProps={{ htmlInput: { maxLength: 200 } }}
      />
    </Stack>
  );
}

function ScopeStep({ form, onChange, operator, fixedSchool }: StepProps) {
  const windowError = !!form.window_start && !!form.window_end && !windowIsValid(form);
  const set = (key: keyof AuditExportForm) => (e: { target: { value: string } }) =>
    onChange({ ...form, [key]: e.target.value });
  return (
    <Stack spacing={2}>
      {operator ? (
        <TextField required label={E.tenant} value={form.tenant_id} onChange={set('tenant_id')} />
      ) : null}
      {fixedSchool ? null : (
        <TextField label={E.school} value={form.organization_id} onChange={set('organization_id')} />
      )}
      <TextField
        required
        type="datetime-local"
        label={E.windowStart}
        value={form.window_start}
        onChange={set('window_start')}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      <TextField
        required
        type="datetime-local"
        label={E.windowEnd}
        value={form.window_end}
        onChange={set('window_end')}
        error={windowError}
        helperText={windowError ? E.windowInvalid : undefined}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      <TextField
        required
        label={E.recipient}
        value={form.recipient}
        onChange={set('recipient')}
        slotProps={{ htmlInput: { maxLength: 200 } }}
      />
      <TextField
        required
        label={E.destination}
        value={form.destination}
        onChange={set('destination')}
        slotProps={{ htmlInput: { maxLength: 200 } }}
      />
    </Stack>
  );
}

function RedactionStep(_props: StepProps) {
  return (
    <Stack spacing={1}>
      <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
        {E.redactionTitle}
      </Typography>
      <List dense>
        {E.redaction.map((line) => (
          <ListItem key={line} sx={{ display: 'list-item', listStyleType: 'disc', ml: 3 }}>
            {line}
          </ListItem>
        ))}
      </List>
    </Stack>
  );
}

function WarningStep({ form, onChange }: StepProps) {
  return (
    <Stack spacing={2}>
      <Alert severity="warning" role="note" id="audit-export-disclosure-warning">
        {disclosureWarning(form)}
      </Alert>
      <FormControlLabel
        control={
          <Checkbox
            checked={form.acknowledged}
            onChange={(e) => onChange({ ...form, acknowledged: e.target.checked })}
            slotProps={{ input: { 'aria-describedby': 'audit-export-disclosure-warning' } }}
          />
        }
        label={E.acknowledge}
      />
    </Stack>
  );
}

function ConfirmStep({ form, operator }: StepProps) {
  const rows: Array<[string, string]> = [
    [E.purpose, form.purpose ? E.purposes[form.purpose] : ''],
    [E.purposeReference, form.purpose_reference],
    ...(operator ? ([[E.tenant, form.tenant_id]] as Array<[string, string]>) : []),
    [E.school, form.organization_id || E.scopeTenant],
    [E.windowStart, formatAuditDate(form.window_start)],
    [E.windowEnd, formatAuditDate(form.window_end)],
    [E.recipient, form.recipient],
    [E.destination, form.destination],
  ];
  return (
    <Stack spacing={1}>
      <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
        {E.confirmTitle}
      </Typography>
      <Stack component="dl" spacing={0.5} sx={{ m: 0 }}>
        {rows.map(([label, value]) => (
          <Stack key={label} direction="row" spacing={1}>
            <Typography component="dt" sx={{ fontWeight: 600 }}>
              {label}:
            </Typography>
            <Typography component="dd" sx={{ m: 0, wordBreak: 'break-word' }}>
              {value}
            </Typography>
          </Stack>
        ))}
      </Stack>
      <Alert severity="warning" role="note">
        {disclosureWarning(form)}
      </Alert>
    </Stack>
  );
}

const STEPS = [PurposeStep, ScopeStep, RedactionStep, WarningStep, ConfirmStep] as const;

export function AuditExportStepBody({ step, ...props }: StepProps & { step: number }) {
  const Body = STEPS[step] ?? ConfirmStep;
  return <Body {...props} />;
}
