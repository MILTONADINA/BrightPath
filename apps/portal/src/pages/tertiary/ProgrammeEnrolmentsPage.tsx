import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Stack, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { backendApi } from '@/lib/api/backendApi';
import { ReadFailure, WriteFailure } from '@/components/tertiary/request-feedback';
import { useIntentId } from './staff/staff-intent';

const base = '/tertiary/enrolments';
interface Entry {
  case_id: string;
  enrolment_id: string | null;
  learner_ref: string | null;
  learner: string | null;
  programme: string | null;
  admission_number: string | null;
  refusal: string | null;
}
interface Page { data: Entry[]; next_cursor: string | null }

function Offer({ row, school }: { row: Entry; school: string }) {
  const client = useQueryClient();
  const { intentId } = useIntentId(JSON.stringify([school, row.case_id, row.enrolment_id]));
  const sending = useRef(false);
  const save = useMutation({
    onSettled: () => { sending.current = false; },
    mutationFn: async () => {
      const intent = { organization_id: school, intent_id: intentId };
      if (row.enrolment_id) {
        await backendApi.post(`${base}/${row.enrolment_id}/admission-identifier`, intent);
      } else {
        await backendApi.post(base, { ...intent, case_id: row.case_id, learner_ref: row.learner_ref });
      }
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['programme-enrolments', school] }),
  });
  return (
    <Card variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={1}>
        <Typography component="h3" variant="h6">{row.learner} {row.programme}</Typography>
        {row.refusal && <Alert severity="warning">{row.refusal}</Alert>}
        {row.admission_number ? <Typography>Admission number: {row.admission_number}</Typography> : !row.refusal && (
          <>
            {row.enrolment_id && <Typography>Number pending. The school must publish its admission number format first.</Typography>}
            <Button variant="outlined" disabled={save.isPending} onClick={() => {
              if (sending.current) return;
              sending.current = true;
              save.mutate();
            }}>
              {row.enrolment_id ? 'Allocate admission number' : 'Commit enrolment'}
            </Button>
          </>
        )}
        <WriteFailure error={save.error} />
      </Stack>
    </Card>
  );
}

function Entries({ school, committed }: { school: string; committed: boolean }) {
  const [pages, setPages] = useState<string[]>([]);
  const after = pages[pages.length - 1];
  const list = useQuery({
    queryKey: ['programme-enrolments', school, committed, after],
    queryFn: async (): Promise<Page> => (await backendApi.get(committed ? base : `${base}/offers`, {
      params: { organization_id: school, after, limit: 20 },
    })).data,
  });
  if (list.isError) return <ReadFailure error={list.error} onRetry={() => void list.refetch()} />;
  if (list.isPending) return <Typography role="status">Loading…</Typography>;
  const next = list.data.next_cursor;
  return (
    <Stack spacing={2}>
      {!list.data.data.length && <Typography role="status">No {committed ? 'enrolments' : 'pending offers'} on this page.</Typography>}
      {list.data.data.map(row => <Offer key={row.case_id} row={row} school={school} />)}
      <Stack direction="row">
        <Button disabled={!after} onClick={() => setPages(pages.slice(0, -1))}>Previous</Button>
        <Button disabled={!next} onClick={() => next && setPages([...pages, next])}>Next</Button>
      </Stack>
    </Stack>
  );
}

export default function ProgrammeEnrolmentsPage() {
  const school = useAuth().getCurrentOrganizationId();
  return (
    <Stack spacing={2} sx={{ p: 3, maxWidth: 900 }}>
      <Typography component="h1" variant="h4">Programme enrolments</Typography>
      {school ? <Stack key={school} spacing={2}>
        <Typography component="h2" variant="h5">Accepted offers</Typography>
        <Entries school={school} committed={false} />
        <Typography component="h2" variant="h5">Committed enrolments</Typography>
        <Entries school={school} committed />
      </Stack> : <Alert severity="info">Choose a school first.</Alert>}
    </Stack>
  );
}
