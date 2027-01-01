import { Assignments } from './Assignments';
import { useStepUp } from '@/components/web-session/useStepUp';
import { useState } from 'react';
import { Alert, Button, LinearProgress, Stack, TextField, Typography } from '@mui/material';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { backendApi } from '@/lib/api/backendApi';
import { fetchAllRows } from '@/lib/api/pagination';

const ROOT = '/university/research';
type Person = { id: string; label: string };
type Choices = { staff: Person[]; learners: Person[]; codes: string[] };
type Qualification = {
  pending: boolean;
  id: string;
  code: string;
  valid_from: string;
  valid_to: string | null;
};
type Conflict = { id: string; person_id: string };

type ChoicePage = Choices & { next_cursor: string | null };

/** A page may hold no choice and still have a next one, so pages are counted, at most 100. */
async function choices(school: string): Promise<Choices> {
  const pages = await fetchAllRows<ChoicePage>(
    async (cursor) => {
      const { data } = await backendApi.get<ChoicePage>(`${ROOT}/supervisor-choices`, {
        params: { organization_id: school, ...(cursor ? { cursor } : {}) },
      });
      return { data: [data], meta: { hasMore: !!data.next_cursor, nextCursor: data.next_cursor } };
    },
    { maxRows: 100, resource: 'Supervisor choices' }
  );
  return {
    staff: pages.flatMap((page) => page.staff),
    learners: pages.flatMap((page) => page.learners),
    codes: [...new Set(pages.flatMap((page) => page.codes))].sort(),
  };
}

function Picker({
  label,
  options,
  value,
  change,
}: {
  label: string;
  options: Person[];
  value: string;
  change: (id: string) => void;
}) {
  return (
    <TextField
      select
      label={label}
      value={value}
      onChange={(e) => change(e.target.value)}
      slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
    >
      <option value="">Choose…</option>
      {options.map((row) => (
        <option key={row.id} value={row.id}>
          {row.label}
        </option>
      ))}
    </TextField>
  );
}

function ReadError({ retry }: { retry: () => void }) {
  return (
    <Alert severity="error" action={<Button onClick={retry}>Retry</Button>}>
      Could not load records. Check your school permission and second factor.
    </Alert>
  );
}

function Records({ school, staff, options }: { school: string; staff: string; options: Choices }) {
  const { runWithStepUp } = useStepUp();
  const [reason, setReason] = useState('');
  const [code, setCode] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [person, setPerson] = useState('');
  const people = [...options.staff, ...options.learners].filter((row) => row.id !== staff);
  const base = `${ROOT}/staff/${staff}`;
  const records = useQuery({
    queryKey: ['supervisor-records', school, staff],
    queryFn: async () => {
      const [qualifications, conflicts] = await Promise.all([
        backendApi.get<{ data: Qualification[] }>(`${base}/qualifications`),
        backendApi.get<{ data: Conflict[] }>(`${base}/conflicts`),
      ]);
      return { qualifications: qualifications.data.data, conflicts: conflicts.data.data };
    },
    retry: false,
  });
  const save = useMutation({
    mutationFn: ({ path, body }: { path: string; body: object }) =>
      runWithStepUp('ROLE_GRANT', () => backendApi.post(`${base}/${path}`, body)),
    onSuccess: async () => {
      setCode('');
      setReason('');
      setPerson('');
      setStart('');
      setEnd('');
      await records.refetch();
    },
  });
  if (records.isError) return <ReadError retry={() => void records.refetch()} />;
  if (!records.data) return <LinearProgress aria-label="Loading records" />;
  const { qualifications, conflicts } = records.data;
  const busy = save.isPending || records.isFetching;
  return (
    <Stack spacing={2}>
      {save.isError && (
        <Alert severity="error">
          Save not confirmed. Check your permission and the selected people, then reload before
          retrying.
        </Alert>
      )}
      {save.isSuccess && <Alert severity="success">Record saved.</Alert>}
      <Typography variant="h6" component="h2">
        Qualifications
      </Typography>
      <Typography>Another holder must approve a qualification before it counts.</Typography>
      {!qualifications.length && <Typography>No qualifications recorded.</Typography>}
      {qualifications.some(
        (r) => !r.pending && (!r.valid_to || Date.parse(r.valid_to) > Date.now())
      ) && (
        <TextField
          label="Qualification ending reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      )}
      {qualifications.map((row) => (
        <Stack key={row.id} direction="row" alignItems="center" spacing={1}>
          <Typography>
            {row.code} · {new Date(row.valid_from).toLocaleString()} –{' '}
            {row.valid_to ? new Date(row.valid_to).toLocaleString() : 'Ongoing'}
          </Typography>
          {row.pending ? (
            <Button
              disabled={busy}
              onClick={() => save.mutate({ path: `qualifications/${row.id}/approve`, body: {} })}
            >
              Approve {row.code}
            </Button>
          ) : (
            (!row.valid_to || Date.parse(row.valid_to) > Date.now()) && (
              <Button
                disabled={busy || !reason.trim()}
                onClick={() =>
                  save.mutate({
                    path: `qualifications/${row.id}/end`,
                    body: { reason: reason.trim() },
                  })
                }
              >
                End {row.code}
              </Button>
            )
          )}
        </Stack>
      ))}
      {!options.codes.length ? (
        <Alert severity="info">
          Recording is unavailable until the institution publishes its supervision rules.
        </Alert>
      ) : (
        <>
          <Picker
            label="Qualification"
            value={code}
            change={setCode}
            options={options.codes.map((id) => ({ id, label: id }))}
          />
          <TextField
            type="datetime-local"
            label="Valid from"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            type="datetime-local"
            label="Valid until (optional)"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <Button
            variant="contained"
            disabled={
              busy || !code || !start || Date.parse(start) >= Date.now() || (!!end && end <= start)
            }
            onClick={() =>
              save.mutate({
                path: 'qualifications',
                body: {
                  code,
                  valid_from: new Date(start).toISOString(),
                  ...(end ? { valid_to: new Date(end).toISOString() } : {}),
                },
              })
            }
          >
            Record qualification
          </Button>
        </>
      )}
      <Typography variant="h6" component="h2">
        Conflicts
      </Typography>
      {!conflicts.length && <Typography>No declarations recorded.</Typography>}
      {conflicts.map((row) => (
        <Typography key={row.id}>
          {people.find((p) => p.id === row.person_id)?.label ?? 'Person no longer listed'}
        </Typography>
      ))}
      <Alert severity="warning">Conflict declarations are permanent.</Alert>
      <Picker label="Other person" value={person} change={setPerson} options={people} />
      <Button
        variant="contained"
        disabled={busy || !person}
        onClick={() => save.mutate({ path: 'conflicts', body: { person_id: person } })}
      >
        Record conflict
      </Button>
      <Assignments school={school} staff={staff} />
    </Stack>
  );
}

function SchoolRecords({ school }: { school: string }) {
  const [staff, setStaff] = useState('');
  const query = useQuery({
    queryKey: ['supervisor-choices', school],
    queryFn: () => choices(school),
    retry: false,
  });
  if (query.isError) return <ReadError retry={() => void query.refetch()} />;
  if (!query.data) return <LinearProgress aria-label="Loading choices" />;
  if (!query.data.staff.length) return <Alert severity="info">No staff to choose from.</Alert>;
  return (
    <Stack spacing={2}>
      <Picker label="Supervisor" options={query.data.staff} value={staff} change={setStaff} />
      {staff && <Records key={staff} school={school} staff={staff} options={query.data} />}
    </Stack>
  );
}

export default function ResearchSupervisorsPage() {
  const school = useAuth().getCurrentOrganizationId();
  return (
    <Stack spacing={3} sx={{ p: 3, maxWidth: 720 }}>
      <Typography variant="h4" component="h1">
        Research supervisors
      </Typography>
      {school ? (
        <SchoolRecords key={school} school={school} />
      ) : (
        <Alert severity="info">Select a school first.</Alert>
      )}
    </Stack>
  );
}
