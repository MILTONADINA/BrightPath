/**
 * Staff assignments (BP-ACADEMIC-ASSIGNMENT-001, FR-001/FR-002). An assignment
 * ties one staff member to one subject and cohort version over an effective
 * date range. A change is a new version that supersedes the prior one; history
 * is kept. Dependent grade and attendance writes revalidate server-side.
 */
import { useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import {
  academicVersionErrorCode,
  academicVersionsApi,
  intentForPayload,
  type AssignmentBody,
  type AssignmentVersion,
} from '@/lib/api/academic-versions';
import { assignmentFormProblem, type AssignmentForm } from './assignment-form';

const OFFLINE_TEXT = 'This needs a connection. Nothing is saved on this device.';
const EMPTY_FORM: AssignmentForm = {
  staffId: '',
  cohortVersionId: '',
  subjectCode: '',
  effectiveFrom: '',
  effectiveTo: '',
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function StaffAssignmentsPage() {
  const { profile } = useAuth();
  const organizationId = profile?.organization_id ?? null;
  const [form, setForm] = useState<AssignmentForm>(EMPTY_FORM);
  const [assignmentKey, setAssignmentKey] = useState('');
  const [historyKey, setHistoryKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const saveIntent = useRef<{ key: string; id: string } | null>(null);
  const queryClient = useQueryClient();
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const problem = useMemo(() => assignmentFormProblem(form), [form]);
  const keyProblem =
    assignmentKey !== '' && !UUID.test(assignmentKey.trim())
      ? 'The assignment key must be a UUID.'
      : null;

  const history = useQuery({
    queryKey: ['academic-assignment-history', organizationId, historyKey],
    queryFn: () =>
      academicVersionsApi.assignmentHistory(historyKey as string, organizationId as string),
    enabled: Boolean(organizationId && historyKey),
  });

  const save = useMutation({
    mutationFn: (args: { key: string | null; payload: AssignmentBody }) => {
      const intent = intentForPayload(saveIntent, { key: args.key, payload: args.payload });
      const body = { ...args.payload, intent_id: intent };
      return args.key
        ? academicVersionsApi.supersedeAssignment(args.key, body)
        : academicVersionsApi.createAssignment(body);
    },
    onSuccess: (version: AssignmentVersion) => {
      saveIntent.current = null;
      setAssignmentKey(version.assignment_key);
      setHistoryKey(version.assignment_key);
      setNotice(`Assignment version ${version.version_no} saved for ${version.effective_from}.`);
      void queryClient.invalidateQueries({ queryKey: ['academic-assignment-history'] });
    },
    onError: (error) => setNotice(academicVersionErrorCode(error)),
  });

  const submit = () => {
    if (problem || keyProblem || !organizationId) return;
    save.mutate({
      key: assignmentKey.trim() || null,
      payload: {
        intent_id: '',
        organization_id: organizationId,
        staff_id: form.staffId.trim(),
        cohort_version_id: form.cohortVersionId.trim(),
        subject_code: form.subjectCode.trim(),
        effective_from: form.effectiveFrom,
        ...(form.effectiveTo ? { effective_to: form.effectiveTo } : {}),
      },
    });
  };

  const rows = history.data?.items ?? [];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: 2 }}>
      <Typography variant="h4" component="h1">
        Staff assignments
      </Typography>
      {offline && <Alert severity="warning">{OFFLINE_TEXT}</Alert>}
      {notice && (
        <Alert severity="info" role="status" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}

      <Stack spacing={2} component="section" aria-labelledby="assignment-form-heading">
        <Typography variant="h6" component="h2" id="assignment-form-heading">
          {assignmentKey.trim() ? 'Change this assignment (new version)' : 'Assign a staff member'}
        </Typography>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <TextField
            label="Staff member ID"
            value={form.staffId}
            onChange={(event) => setForm((f) => ({ ...f, staffId: event.target.value }))}
          />
          <TextField
            label="Cohort version ID"
            helperText="The current published cohort version"
            value={form.cohortVersionId}
            onChange={(event) => setForm((f) => ({ ...f, cohortVersionId: event.target.value }))}
          />
          <TextField
            label="Subject code"
            value={form.subjectCode}
            onChange={(event) => setForm((f) => ({ ...f, subjectCode: event.target.value }))}
            inputProps={{ maxLength: 32 }}
          />
        </Stack>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <TextField
            label="First day"
            type="date"
            InputLabelProps={{ shrink: true }}
            value={form.effectiveFrom}
            onChange={(event) => setForm((f) => ({ ...f, effectiveFrom: event.target.value }))}
          />
          <TextField
            label="Last day (optional, open-ended if empty)"
            type="date"
            InputLabelProps={{ shrink: true }}
            value={form.effectiveTo}
            onChange={(event) => setForm((f) => ({ ...f, effectiveTo: event.target.value }))}
          />
        </Stack>
        <TextField
          label="Existing assignment key (leave empty to create)"
          value={assignmentKey}
          onChange={(event) => setAssignmentKey(event.target.value)}
          error={Boolean(keyProblem)}
          helperText={keyProblem ?? 'Shown after an assignment is saved.'}
        />
        <Stack direction="row" spacing={2}>
          <Button
            variant="contained"
            disabled={
              Boolean(problem) ||
              Boolean(keyProblem) ||
              !organizationId ||
              offline ||
              save.isPending
            }
            onClick={submit}
          >
            Save assignment
          </Button>
          <Button
            variant="outlined"
            disabled={!assignmentKey.trim() || offline}
            onClick={() => setHistoryKey(assignmentKey.trim())}
          >
            Show history
          </Button>
        </Stack>
        {problem && (
          <Alert severity="warning" role="alert">
            {problem}
          </Alert>
        )}
      </Stack>

      <Box component="section" aria-labelledby="assignment-history-heading">
        <Typography variant="h6" component="h2" id="assignment-history-heading">
          Assignment history
        </Typography>
        {!historyKey && (
          <Typography color="text.secondary">
            Save an assignment or enter its key to see its versions.
          </Typography>
        )}
        {historyKey && history.isLoading && (
          <CircularProgress size={28} aria-label="Loading assignment history" />
        )}
        {historyKey && history.isError && (
          <Alert severity="error">
            Could not load history ({academicVersionErrorCode(history.error)}).
          </Alert>
        )}
        {historyKey && history.data && rows.length === 0 && (
          <Typography color="text.secondary">
            No versions found for this assignment in this school.
          </Typography>
        )}
        {rows.length > 0 && (
          <Table size="small" aria-label="Assignment versions">
            <TableHead>
              <TableRow>
                <TableCell>Version</TableCell>
                <TableCell>Subject</TableCell>
                <TableCell>From</TableCell>
                <TableCell>To</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.version_no}</TableCell>
                  <TableCell>{row.subject_code}</TableCell>
                  <TableCell>{row.effective_from}</TableCell>
                  <TableCell>{row.effective_to ?? 'Open-ended'}</TableCell>
                  <TableCell>{row.status}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Box>
    </Box>
  );
}
