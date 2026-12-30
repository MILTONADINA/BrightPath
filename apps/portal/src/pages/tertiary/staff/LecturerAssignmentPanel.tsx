/**
 * US-88.8 / FR-017: assign a lecturer to an offering within the effective
 * workload rule, or end an assignment (history is kept). An override is only
 * the effective rule version the server will accept from an authorised user.
 */
import { useState, type FormEvent } from 'react';
import { Alert, Box, Button, Stack, TextField } from '@mui/material';
import {
  assignLecturer,
  endLecturerAssignment,
  type AssignLecturerInput,
  type EndLecturerAssignmentInput,
} from '@/lib/api/tertiary-staff';
import { UUID_PATTERN, parseWhole } from './staff-intent';
import { LiveResult, StaffErrorAlert } from './StaffStates';
import { useStaffAction } from './useStaffAction';

interface Props {
  organizationId: string;
  online: boolean;
  /** Called after a confirmed change so the projection can be re-read. */
  onChanged: (staffId: string) => void;
}

export function LecturerAssignmentPanel({ organizationId, online, onChanged }: Props) {
  const [staffId, setStaffId] = useState('');
  const [offeringId, setOfferingId] = useState('');
  const [overrideVersion, setOverrideVersion] = useState('');
  const [assignmentId, setAssignmentId] = useState('');

  const assignValid =
    UUID_PATTERN.test(staffId.trim()) &&
    UUID_PATTERN.test(offeringId.trim()) &&
    (!overrideVersion.trim() || (parseWhole(overrideVersion) ?? 0) >= 1);
  const endValid = UUID_PATTERN.test(assignmentId.trim());

  const assign = useStaffAction(assignLecturer, JSON.stringify([staffId, offeringId, overrideVersion]));
  const end = useStaffAction(endLecturerAssignment, assignmentId);

  const submitAssign = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!assignValid || !online) return;
    const input: AssignLecturerInput = {
      organization_id: organizationId,
      staff_id: staffId.trim(),
      offering_id: offeringId.trim(),
      ...(overrideVersion.trim() ? { override_rule_version: parseWhole(overrideVersion) } : {}),
    };
    const result = await assign.run(input);
    if (result) onChanged(result.staff_id);
  };

  const submitEnd = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!endValid || !online) return;
    const input: EndLecturerAssignmentInput = {
      organization_id: organizationId,
      assignment_id: assignmentId.trim(),
    };
    const result = await end.run(input);
    if (result) onChanged(result.staff_id);
  };

  return (
    <Stack spacing={3}>
      <Box component="form" noValidate onSubmit={(ev) => { void submitAssign(ev); }} aria-label="Assign lecturer">
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            <TextField
              id="assign-staff-id"
              label="Lecturer staff id"
              value={staffId}
              onChange={(e) => setStaffId(e.target.value)}
              size="small"
              fullWidth
            />
            <TextField
              id="assign-offering-id"
              label="Offering id"
              value={offeringId}
              onChange={(e) => setOfferingId(e.target.value)}
              size="small"
              fullWidth
            />
            <TextField
              id="assign-override-version"
              label="Override for rule version (optional)"
              helperText="Only an authorised override of the effective rule version is accepted."
              value={overrideVersion}
              onChange={(e) => setOverrideVersion(e.target.value)}
              size="small"
              fullWidth
              slotProps={{ htmlInput: { inputMode: 'numeric' } }}
            />
          </Stack>
          <StaffErrorAlert error={assign.error} />
          <LiveResult>
            {assign.result ? (
              <Alert severity="success" data-testid="assign-result">
                {assign.result.status === 'replayed' ? 'Already assigned (same request).' : 'Lecturer assigned.'}{' '}
                Assignment {assign.result.assignment_id} under rule version {assign.result.rule_version}.
              </Alert>
            ) : null}
          </LiveResult>
          <Box>
            <Button
              type="submit"
              variant="contained"
              disabled={!assignValid || !online || assign.pending}
              sx={{ minHeight: 44 }}
            >
              {assign.pending ? 'Assigning…' : 'Assign lecturer'}
            </Button>
          </Box>
        </Stack>
      </Box>

      <Box component="form" noValidate onSubmit={(ev) => { void submitEnd(ev); }} aria-label="End lecturer assignment">
        <Stack spacing={2}>
          <TextField
            id="end-assignment-id"
            label="Assignment id to end"
            helperText="Ending keeps the assignment and its historical workload; only the current projection changes."
            value={assignmentId}
            onChange={(e) => setAssignmentId(e.target.value)}
            size="small"
            fullWidth
          />
          <StaffErrorAlert error={end.error} />
          <LiveResult>
            {end.result ? (
              <Alert severity="success" data-testid="end-result">
                {end.result.status === 'already_ended' ? 'This assignment had already ended.' : 'Assignment ended.'}
              </Alert>
            ) : null}
          </LiveResult>
          <Box>
            <Button
              type="submit"
              variant="outlined"
              disabled={!endValid || !online || end.pending}
              sx={{ minHeight: 44 }}
            >
              {end.pending ? 'Ending…' : 'End assignment'}
            </Button>
          </Box>
        </Stack>
      </Box>
    </Stack>
  );
}
