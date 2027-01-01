/**
 * J065 (feature 90 FR-030): the school's transcript requests for a grant
 * holder, and a requester's own. The server decides who may read and move.
 */
import { useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/shared/PageHeader';
import { useAuth } from '@/contexts/AuthContext';
import {
  fetchTranscriptRequestPage,
  moveTranscriptRequest,
  type TranscriptQueueItem,
} from '@/lib/api/transcript-requests';

/** The server's closed steps; anything else has no button. */
const STEPS: Record<string, readonly string[]> = {
  pending: ['processing', 'rejected'],
  processing: ['ready', 'rejected'],
  ready: ['delivered'],
};
const STEP_LABEL: Record<string, string> = {
  processing: 'Start processing',
  ready: 'Mark ready',
  delivered: 'Mark delivered',
  rejected: 'Reject',
};

function Requests({ own, school }: { own: boolean; school: string }) {
  const client = useQueryClient();
  const [cursors, setCursors] = useState<string[]>([]);
  const cursor = cursors[cursors.length - 1];
  // One intent for one step of one request, through step-up and a lost answer.
  const intents = useRef(new Map<string, string>());
  const key = ['transcript-requests', own, school];
  const page = useQuery({
    queryKey: [...key, cursor],
    queryFn: () => fetchTranscriptRequestPage(own, cursor),
    retry: false,
  });
  const move = useMutation({
    mutationFn: ({ row, to }: { row: TranscriptQueueItem; to: string }) => {
      const act = `${row.id}:${row.status}:${to}`;
      const intent = intents.current.get(act) ?? crypto.randomUUID();
      intents.current.set(act, intent);
      return moveTranscriptRequest(row.id, {
        intent_id: intent,
        from_status: row.status,
        to_status: to,
      });
    },
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
  if (page.isError)
    return (
      <Alert
        severity="error"
        action={<Button onClick={() => void page.refetch()}>Try again</Button>}
      >
        Could not load. Try again.
      </Alert>
    );
  if (!page.data) return <CircularProgress aria-label="Loading transcript requests" />;
  const next = page.data.next_cursor;
  return (
    <Box>
      {move.isError && (
        <Alert severity="error">
          The request was not moved. It may have changed, or you may not move it.
        </Alert>
      )}
      {page.data.items.length === 0 ? (
        <Typography>There are no transcript requests.</Typography>
      ) : (
        <TableContainer>
          <Table aria-label="Transcript requests">
            <TableHead>
              <TableRow>
                <TableCell>Learner</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Purpose</TableCell>
                <TableCell>Status</TableCell>
                {!own && <TableCell>Next step</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {page.data.items.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.student_name}</TableCell>
                  <TableCell>{row.request_type ?? 'Not stated'}</TableCell>
                  <TableCell>{row.purpose ?? 'Not stated'}</TableCell>
                  <TableCell>{row.status}</TableCell>
                  {!own && (
                    <TableCell>
                      {(STEPS[row.status] ?? []).map((to) => (
                        <Button
                          key={to}
                          disabled={move.isPending}
                          aria-label={`${STEP_LABEL[to]} for ${row.student_name}`}
                          onClick={() => move.mutate({ row, to })}
                        >
                          {STEP_LABEL[to]}
                        </Button>
                      ))}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <Button disabled={cursors.length === 0} onClick={() => setCursors(cursors.slice(0, -1))}>
        Previous page
      </Button>
      <Button disabled={!next} onClick={() => next && setCursors([...cursors, next])}>
        Next page
      </Button>
    </Box>
  );
}

function Screen({ own }: { own: boolean }) {
  const { profile } = useAuth();
  const school = profile?.organization_id ?? 'none';
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title={own ? 'My Transcript Requests' : 'Transcript Requests'}
        description={own ? 'The requests you filed.' : 'Requests at this school.'}
      />
      {/* Keyed by school, so no page of another school's list is shown. */}
      <Requests key={school} own={own} school={school} />
    </Box>
  );
}

export default function TranscriptRequestQueue() {
  return <Screen own={false} />;
}

export function MyTranscriptRequests() {
  return <Screen own />;
}
