/**
 * US-88.8 / FR-018: staff placement of one learner in one section of a
 * published offering under the programme's versioned placement policy.
 * Learner-facing section choice is out of scope for this staff screen; under
 * a learner-choice policy the server answers with a typed refusal.
 */
import { useState, type FormEvent } from 'react';
import { Alert, Box, Button, Stack, TextField } from '@mui/material';
import { allocateSection } from '@/lib/api/tertiary-staff';
import { UUID_PATTERN, parseWhole } from './staff-intent';
import { LiveResult, StaffErrorAlert } from './StaffStates';
import { useStaffAction } from './useStaffAction';

const FIELDS = [
  ['offering_id', 'Offering id'],
  ['student_id', 'Learner id'],
  ['section_id', 'Section id'],
] as const;

export function SectionPlacementPanel({ organizationId, online }: { organizationId: string; online: boolean }) {
  const [values, setValues] = useState({ offering_id: '', student_id: '', section_id: '', policy_version: '' });
  const valid =
    FIELDS.every(([f]) => UUID_PATTERN.test(values[f].trim())) && (parseWhole(values.policy_version) ?? 0) >= 1;
  const action = useStaffAction(allocateSection, JSON.stringify(values));

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!valid || !online) return;
    await action.run({
      organization_id: organizationId,
      offering_id: values.offering_id.trim(),
      student_id: values.student_id.trim(),
      section_id: values.section_id.trim(),
      policy_version: Number(values.policy_version),
    });
  };

  return (
    <Box component="form" noValidate onSubmit={(ev) => { void submit(ev); }} aria-label="Place learner in section">
      <Stack spacing={2}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          {FIELDS.map(([f, label]) => (
            <TextField
              key={f}
              id={`placement-${f}`}
              label={label}
              value={values[f]}
              onChange={(e) => setValues((p) => ({ ...p, [f]: e.target.value }))}
              size="small"
              fullWidth
            />
          ))}
          <TextField
            id="placement-policy-version"
            label="Placement policy version"
            helperText="The version you read; a changed policy refuses."
            value={values.policy_version}
            onChange={(e) => setValues((p) => ({ ...p, policy_version: e.target.value }))}
            size="small"
            fullWidth
            slotProps={{ htmlInput: { inputMode: 'numeric' } }}
          />
        </Stack>
        <StaffErrorAlert error={action.error} />
        <LiveResult>
          {action.result ? (
            <Alert severity="success" data-testid="placement-result">
              {action.result.status === 'replayed' ? 'Already placed (same request).' : 'Learner placed.'} Section{' '}
              {action.result.section_id} under policy version {action.result.policy_version}.
            </Alert>
          ) : null}
        </LiveResult>
        <Box>
          <Button type="submit" variant="contained" disabled={!valid || !online || action.pending} sx={{ minHeight: 44 }}>
            {action.pending ? 'Placing…' : 'Place learner'}
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}
