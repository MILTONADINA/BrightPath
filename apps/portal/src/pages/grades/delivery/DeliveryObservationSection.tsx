/**
 * Feature 31 FR-047: record a pending or failed delivery of one issued report
 * card to one linked guardian. Student, issue, guardian and channel are picked
 * from published lists; no id is typed.
 */
import { useState } from 'react';
import { Button, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { useStudents } from '@/hooks/useStudents';
import {
  DELIVERY_BASE,
  unwrap,
  useDeliveryList,
  useDeliveryWrite,
  type DeliveryObservation,
  type DeliveryPolicy,
  type GuardianRow,
  type ReportCardIssueRow,
} from './delivery-api';
import { EMPTY_WHY, LoadMore, ReadFailure, WhyFields, WriteFailure, whyComplete } from './DeliveryParts';

interface Option {
  value: string;
  label: string;
}

function Pick({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
}) {
  return (
    <TextField select label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((option) => (
        <MenuItem key={option.value} value={option.value}>
          {option.label}
        </MenuItem>
      ))}
    </TextField>
  );
}

const STATES: Option[] = [
  { value: 'PENDING', label: 'Pending (outcome unknown)' },
  { value: 'FAILED', label: 'Failed' },
];

export function DeliveryObservationSection() {
  const students = useStudents();
  const [studentId, setStudentId] = useState('');
  const [issueId, setIssueId] = useState('');
  const [guardianId, setGuardianId] = useState('');
  const [channel, setChannel] = useState('');
  const [state, setState] = useState('PENDING');
  const [failureCode, setFailureCode] = useState('');
  const [why, setWhy] = useState(EMPTY_WHY);
  const issues = useDeliveryList<ReportCardIssueRow>(
    '/report-cards/issues',
    { student_id: studentId },
    !!studentId,
  );
  const guardians = useQuery({
    queryKey: ['report-card-deliveries', 'guardians', studentId],
    queryFn: async () =>
      unwrap<GuardianRow[]>((await backendApi.get(`/guardians/student/${encodeURIComponent(studentId)}`)).data),
    enabled: !!studentId,
    retry: false,
  });
  const versions = useDeliveryList<DeliveryPolicy>(`${DELIVERY_BASE}/policy-versions`);
  const observations = useDeliveryList<DeliveryObservation>(
    `${DELIVERY_BASE}/observations`,
    { issue_id: issueId },
    !!issueId,
  );
  const record = useDeliveryWrite(`${DELIVERY_BASE}/observations`);

  // The server decides which version is in force; these are only the choices.
  const channels = [...new Set(versions.data?.pages.flatMap((p) => p.items).flatMap((v) => v.channels))];
  const issueRows = issues.data?.pages.flatMap((p) => p.items).filter((i) => !i.superseded_by_id) ?? [];
  const observed = observations.data?.pages.flatMap((p) => p.items) ?? [];
  const failed = state === 'FAILED';
  const valid =
    !!issueId &&
    !!guardianId &&
    !!channel &&
    (!failed || /^[A-Z0-9_.]{1,80}$/.test(failureCode)) &&
    whyComplete(why);
  const submit = () =>
    record.mutate({
      issue_id: issueId,
      recipient_guardian_id: guardianId,
      channel,
      state,
      ...(failed ? { failure_code: failureCode } : {}),
      ...why,
    });

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography component="h2" variant="h6" sx={{ mb: 1 }}>
        Delivery observation
      </Typography>
      <Stack spacing={2}>
        <ReadFailure error={students.isError} onRetry={() => void students.refetch()} />
        <Pick
          label="Student"
          value={studentId}
          options={(students.data ?? []).map((s) => ({
            value: s.id,
            label: `${s.first_name ?? ''} ${s.last_name ?? ''} ${s.admission_number ?? ''}`.trim(),
          }))}
          onChange={(value) => {
            setStudentId(value);
            setIssueId('');
            setGuardianId('');
          }}
        />
        <ReadFailure error={issues.error} onRetry={() => void issues.refetch()} />
        {issues.isSuccess && issueRows.length === 0 && (
          <Typography>No current report card has been issued for this student.</Typography>
        )}
        <Pick
          label="Issued report card"
          value={issueId}
          options={issueRows.map((i) => ({
            value: i.id,
            label: `${i.template_id} (${i.locale}) ${i.content_digest?.slice(0, 8) ?? ''}`.trim(),
          }))}
          onChange={setIssueId}
        />
        <LoadMore show={!!issues.hasNextPage} onMore={() => void issues.fetchNextPage()} />
        <ReadFailure error={guardians.error} onRetry={() => void guardians.refetch()} />
        {guardians.isSuccess && guardians.data.length === 0 && (
          <Typography>No guardian is linked to this student.</Typography>
        )}
        <Pick
          label="Guardian"
          value={guardianId}
          options={(guardians.data ?? []).map((g) => ({ value: g.id, label: `${g.first_name} ${g.last_name}` }))}
          onChange={setGuardianId}
        />
        <Pick label="Channel" value={channel} options={channels.map((c) => ({ value: c, label: c }))} onChange={setChannel} />
        <Pick label="State" value={state} options={STATES} onChange={setState} />
        {failed && (
          <TextField
            label="Failure code"
            helperText="Capital letters, digits, dot or underscore"
            value={failureCode}
            onChange={(e) => setFailureCode(e.target.value)}
          />
        )}
        <WhyFields
          value={why}
          onChange={setWhy}
          labels={['Observation reason', 'Observation evidence reference', 'Observation provenance']}
        />
        <WriteFailure error={record.error} />
        <Button
          variant="contained"
          onClick={submit}
          disabled={!valid || record.isPending}
          sx={{ minHeight: 48, alignSelf: 'flex-start' }}
        >
          Record observation
        </Button>
        {issueId && (
          <>
            <Typography component="h3" variant="subtitle1">
              Observations of this report card
            </Typography>
            <ReadFailure error={observations.error} onRetry={() => void observations.refetch()} />
            {observations.isSuccess && observed.length === 0 && <Typography>No observations yet.</Typography>}
            {observed.map((row) => (
              <Typography key={row.id}>
                {row.channel}: {row.state}
                {row.failure_code ? ` (${row.failure_code})` : ''}, {new Date(row.recorded_at).toLocaleString()}
              </Typography>
            ))}
            <LoadMore show={!!observations.hasNextPage} onMore={() => void observations.fetchNextPage()} />
          </>
        )}
      </Stack>
    </Paper>
  );
}
