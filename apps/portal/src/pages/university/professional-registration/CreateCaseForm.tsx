import { useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  createCase,
  messageFor,
  newAttempt,
  type Attempt,
  type RegistrationCase,
} from './professionalRegistrationApi';

interface Props {
  organizationId: string;
  online: boolean;
  onCreated: (created: RegistrationCase) => void;
}

const EMPTY = { learner: '', regulator: '', jurisdiction: '', route: '', checklist: '', supersedes: '' };

/**
 * FR-019 create (or supersede) a preparation case. Regulator, jurisdiction,
 * route and checklist version are entered explicitly: nothing is defaulted, so
 * no Kenyan (or any other) regulator is assumed. The checklist version the
 * advisor reviewed must equal the server's effective checklist; a mismatch is
 * shown and the case is not opened for evidence binding.
 */
export function CreateCaseForm({ organizationId, online, onCreated }: Props) {
  const [values, setValues] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const attempt = useRef<Attempt | null>(null);

  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) => {
    attempt.current = null;
    setValues((v) => ({ ...v, [key]: e.target.value }));
  };

  const jurisdiction = values.jurisdiction.trim().toUpperCase();
  const complete =
    values.learner.trim() && values.regulator.trim() && /^[A-Z]{2}$/.test(jurisdiction) &&
    values.route.trim() && values.checklist.trim();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!complete || busy || !online) return;
    setBusy(true);
    setError(null);
    attempt.current ??= newAttempt();
    try {
      const created = await createCase(attempt.current, {
        organization_id: organizationId,
        learner_student_id: values.learner.trim(),
        regulator_ref: values.regulator.trim(),
        jurisdiction_code: jurisdiction,
        route_ref: values.route.trim(),
        supersedes_case_id: values.supersedes.trim() || null,
      });
      if (created.checklist_version_ref !== values.checklist.trim()) {
        setError(
          `The effective checklist is ${created.checklist_version_ref}, not the version you selected ` +
            `(${values.checklist.trim()}). Review the current checklist before binding evidence.`,
        );
        return;
      }
      attempt.current = null;
      onCreated(created);
    } catch (err) {
      setError(messageFor(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Box component="form" onSubmit={(e) => { void submit(e); }} noValidate aria-labelledby="create-case-heading">
      <Typography id="create-case-heading" variant="h6" component="h2" gutterBottom>
        Create a preparation case
      </Typography>
      <Stack spacing={2} sx={{ maxWidth: 520 }}>
        <TextField label="Learner student id" required value={values.learner} onChange={set('learner')} size="small" />
        <TextField
          label="Regulator reference"
          required
          value={values.regulator}
          onChange={set('regulator')}
          size="small"
          helperText="The exact regulator you selected. No regulator is assumed."
        />
        <TextField
          label="Jurisdiction (two-letter country code)"
          required
          value={values.jurisdiction}
          onChange={set('jurisdiction')}
          size="small"
          inputProps={{ maxLength: 2, autoCapitalize: 'characters' }}
          error={values.jurisdiction.length > 0 && !/^[A-Z]{2}$/.test(jurisdiction)}
        />
        <TextField label="Professional route reference" required value={values.route} onChange={set('route')} size="small" />
        <TextField
          label="Checklist version"
          required
          value={values.checklist}
          onChange={set('checklist')}
          size="small"
          helperText="Enter the checklist version you reviewed. There is no default."
        />
        <TextField
          label="Supersedes case id (correction only)"
          value={values.supersedes}
          onChange={set('supersedes')}
          size="small"
        />
        {error && (
          <Alert severity="error" role="alert">
            {error}
          </Alert>
        )}
        <Box>
          <Button type="submit" variant="contained" disabled={!complete || busy || !online}>
            {busy ? 'Creating…' : 'Create preparation case'}
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}
