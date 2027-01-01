/**
 * Staff subject/cohort assignments (BP-ACADEMIC-ASSIGNMENT-001; feature 31
 * FR-001, FR-002). The administrator assigns one staff member to one subject
 * of one published cohort version for an effective range. The server checks
 * the staff member's employment for the whole range and the cohort's school;
 * grade saves and attendance commits are revalidated against the current
 * assignment on the server, never here. Online-only: nothing is queued.
 *
 * Calls (backend/openapi.json): GET /academic/assignments, POST
 * /academic/assignments, GET /academic/assignments/staff-choices and
 * GET /academic/cohorts (the lists to choose from). The staff record an
 * assignment needs is added by the hire act (AddStaffRecord).
 */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  academicFailure,
  fetchAssignments,
  newAcademicIntentId,
  publishAssignment,
} from '@/lib/api/academic-versions';
import {
  AcademicEmpty,
  AcademicFailureNotice,
  AcademicLoading,
  AcademicOfflineBanner,
} from './AcademicVersionStates';
import { useOnline } from './academic-version-helpers';
import { useCohortChoices, useStaffChoices } from './academic-choice-hooks';
import { ClassTeachersPanel } from './ClassTeachersPanel';
import { ServerChoiceField } from './ServerChoiceField';
import { AddStaffRecord } from './AddStaffRecord';
import { AssignmentEndAction, AssignmentSupersedeAction } from './AcademicTransitionActions';

const SUBJECT_CODE = /^[A-Za-z0-9_-]{1,32}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export default function StaffAssignmentsPage() {
  const online = useOnline();
  const queryClient = useQueryClient();
  const [staffId, setStaffId] = useState('');
  const [cohortVersionId, setCohortVersionId] = useState('');
  const [subjectCode, setSubjectCode] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [effectiveTo, setEffectiveTo] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [intentId, setIntentId] = useState(newAcademicIntentId);

  const assignments = useQuery({
    queryKey: ['academic-assignments'],
    enabled: online,
    queryFn: () => fetchAssignments(),
    retry: false,
  });

  const staff = useStaffChoices(online);
  const cohorts = useCohortChoices(online);

  const publish = useMutation({
    mutationFn: publishAssignment,
    onSuccess: (row) => {
      setIntentId(newAcademicIntentId());
      setMessage(`Assignment for ${row.subject_code} saved as version ${row.version_no}, from ${row.effective_from}.`);
      void queryClient.invalidateQueries({ queryKey: ['academic-assignments'] });
    },
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setMessage(null);
    const to = effectiveTo.trim();
    if (!staffId) return setFormError('Choose the staff member.');
    if (!cohortVersionId) return setFormError('Choose the published cohort version.');
    if (!SUBJECT_CODE.test(subjectCode.trim())) return setFormError('Enter the subject code (letters, digits, _ or -).');
    if (!DAY.test(effectiveFrom.trim())) return setFormError('Enter the first day as YYYY-MM-DD.');
    if (to && !DAY.test(to)) return setFormError('Enter the last day as YYYY-MM-DD, or leave it empty.');
    publish.mutate({
      intent_id: intentId,
      staff_id: staffId,
      cohort_version_id: cohortVersionId,
      subject_code: subjectCode.trim(),
      effective_from: effectiveFrom.trim(),
      ...(to ? { effective_to: to } : {}),
    });
  };

  const rows = assignments.data?.data ?? [];
  return (
    <Box component="main" aria-labelledby="staff-assignments-title" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography id="staff-assignments-title" variant="h4" component="h1" gutterBottom>
        Teaching assignments
      </Typography>
      <AcademicOfflineBanner online={online} />
      {message && (
        <Alert severity="success" role="status" sx={{ mb: 2 }} onClose={() => setMessage(null)}>
          {message}
        </Alert>
      )}
      {assignments.isLoading && <AcademicLoading label="Loading assignments" />}
      {assignments.isError && <AcademicFailureNotice failure={academicFailure(assignments.error)} />}
      {assignments.isSuccess && rows.length === 0 && <AcademicEmpty>No current assignments yet.</AcademicEmpty>}
      {rows.length > 0 && (
        <Table aria-label="Current assignments" size="small" sx={{ mb: 3 }}>
          <TableHead>
            <TableRow>
              <TableCell scope="col">Subject</TableCell>
              <TableCell scope="col">Staff member id</TableCell>
              <TableCell scope="col">Cohort version id</TableCell>
              <TableCell scope="col">From</TableCell>
              <TableCell scope="col">Until</TableCell>
              <TableCell scope="col">Version</TableCell>
              <TableCell scope="col">Version actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((a) => (
              <TableRow key={a.id}>
                <TableCell>{a.subject_code}</TableCell>
                <TableCell sx={{ overflowWrap: 'anywhere' }}>{a.staff_id}</TableCell>
                <TableCell sx={{ overflowWrap: 'anywhere' }}>{a.cohort_version_id}</TableCell>
                <TableCell>{a.effective_from}</TableCell>
                <TableCell>{a.effective_to ?? 'Open-ended'}</TableCell>
                <TableCell>{a.version_no}</TableCell>
                <TableCell>{a.status === 'published' && <>
                  <AssignmentSupersedeAction row={a} online={online} cohorts={cohorts} />
                  <AssignmentEndAction row={a} online={online} />
                </>}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {assignments.data?.meta.hasMore && (
        <Typography variant="body2" role="status" sx={{ mb: 2 }}>
          Showing the first {rows.length} assignments.
        </Typography>
      )}
      <Box component="form" noValidate onSubmit={submit} aria-labelledby="assign-staff-title">
        <Typography id="assign-staff-title" component="h2" variant="h6" gutterBottom>
          Assign a staff member
        </Typography>
        <Stack spacing={2} sx={{ maxWidth: 560 }}>
          <ServerChoiceField
            label="Staff member"
            value={staffId}
            onChange={setStaffId}
            list={staff}
            emptyText="No staff records at this school yet."
          />
          <AddStaffRecord online={online} />
          <ServerChoiceField
            label="Published cohort version"
            value={cohortVersionId}
            onChange={setCohortVersionId}
            list={cohorts}
            emptyText="No published cohort yet. Publish one under Classes and cohorts."
          />
          <TextField label="Subject code" value={subjectCode} onChange={(e) => setSubjectCode(e.target.value)} />
          <TextField
            label="First day (YYYY-MM-DD)"
            value={effectiveFrom}
            onChange={(e) => setEffectiveFrom(e.target.value)}
            inputProps={{ inputMode: 'numeric' }}
          />
          <TextField
            label="Last day (YYYY-MM-DD, optional)"
            value={effectiveTo}
            onChange={(e) => setEffectiveTo(e.target.value)}
            inputProps={{ inputMode: 'numeric' }}
          />
          {formError && (
            <Alert severity="error" role="alert">
              {formError}
            </Alert>
          )}
          {publish.isError && <AcademicFailureNotice failure={academicFailure(publish.error)} />}
          <Button type="submit" variant="contained" disabled={!online || publish.isPending}>
            {publish.isPending ? 'Saving…' : 'Save assignment'}
          </Button>
        </Stack>
      </Box>
      <ClassTeachersPanel online={online} />
    </Box>
  );
}
