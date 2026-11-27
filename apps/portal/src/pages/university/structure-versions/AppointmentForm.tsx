import { useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import {
  QUALIFICATION_MISSING,
  VERSION_CONFLICT,
  errorCode,
  newAttempt,
  recordAppointment,
  type Attempt,
} from './structureVersionsApi';

const OFFICES = [
  { code: 'DEAN', label: 'Dean', unit: 'faculty' },
  { code: 'ASSOCIATE_DEAN', label: 'Associate dean', unit: 'faculty' },
  { code: 'DEPARTMENT_CHAIR', label: 'Department chair', unit: 'department' },
  { code: 'DEPUTY_DEPARTMENT_CHAIR', label: 'Deputy department chair', unit: 'department' },
] as const;

const FAILURES: Record<string, string> = {
  [QUALIFICATION_MISSING]: 'The office policy does not confirm the required qualification.',
  [VERSION_CONFLICT]: 'This office changed at the same time. Reload and try again.',
  'TERTIARY.OFFICE.CONFLICT': 'This office already has a current holder. Replace that appointment instead.',
  'TERTIARY.OFFICE.ASSIGNMENT_INVALID': 'This staff member has no valid assignment to this school for the whole period.',
};

interface Props {
  organizationId: string;
}

/**
 * FR-018 screen: an appointment records an office fact only. The form says so
 * and links to the separate access-grant screen.
 */
export function AppointmentForm({ organizationId }: Props) {
  const [office, setOffice] = useState<(typeof OFFICES)[number]['code']>('DEAN');
  const [unitVersionId, setUnitVersionId] = useState('');
  const [staffId, setStaffId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [result, setResult] = useState<{ severity: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const attempt = useRef<Attempt | null>(null);

  const unitKind = OFFICES.find((o) => o.code === office)?.unit ?? 'faculty';

  const submit = async () => {
    if (!unitVersionId || !staffId || !from) {
      setResult({ severity: 'error', text: 'Choose the unit version, the staff member and the start date.' });
      return;
    }
    setBusy(true);
    attempt.current ??= newAttempt();
    try {
      await recordAppointment(attempt.current, {
        organization_id: organizationId,
        office_code: office,
        unit_kind: unitKind,
        unit_version_id: unitVersionId,
        staff_id: staffId,
        effective_from: new Date(from).toISOString(),
        ...(to ? { effective_to: new Date(to).toISOString() } : {}),
      });
      attempt.current = null;
      setResult({ severity: 'success', text: 'Appointment recorded. No access was granted.' });
    } catch (error) {
      const code = errorCode(error);
      if (code !== null) attempt.current = null;
      setResult({ severity: 'error', text: (code && FAILURES[code]) || 'The appointment was not recorded.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack spacing={2} component="form" aria-label="Record an appointment" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <Alert severity="info">
        This does not grant access. Access is issued separately on the{' '}
        <Link component={RouterLink} to="/admin/users-roles">
          access grants screen
        </Link>
        .
      </Alert>
      <TextField select label="Office" value={office} onChange={(e) => setOffice(e.target.value as typeof office)} size="small">
        {OFFICES.map((o) => (
          <MenuItem key={o.code} value={o.code}>
            {o.label}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        label={unitKind === 'faculty' ? 'Published faculty version' : 'Published department version'}
        value={unitVersionId}
        onChange={(e) => setUnitVersionId(e.target.value)}
        size="small"
      />
      <TextField label="Staff member" value={staffId} onChange={(e) => setStaffId(e.target.value)} size="small" />
      <TextField label="Starts" type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} size="small" InputLabelProps={{ shrink: true }} />
      <TextField label="Ends (optional)" type="datetime-local" value={to} onChange={(e) => setTo(e.target.value)} size="small" InputLabelProps={{ shrink: true }} />
      {result && <Alert severity={result.severity}>{result.text}</Alert>}
      <Button type="submit" variant="contained" disabled={busy}>
        Record appointment
      </Button>
    </Stack>
  );
}
