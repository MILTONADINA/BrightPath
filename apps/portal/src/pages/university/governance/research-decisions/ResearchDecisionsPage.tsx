import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  CircularProgress,
  Stack,
  Typography,
} from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { FieldsDialog } from '@/components/governed/FieldsDialog';
import { LoadFailure } from '../research/DraftsList';
import {
  capabilityLabel,
  endDecision,
  loadChoices,
  loadDecisions,
  newDecision,
  type Decision,
} from './decision-api';

type Open = { kind: 'appoint' | 'issue' } | { kind: 'end'; row: Decision } | null;

function DecisionCard({ row, onEnd }: { row: Decision; onEnd: () => void }) {
  const panel = row.action === 'appoint';
  const who = row.subject_name ?? 'Name not recorded';
  const what = panel
    ? `Panel member: ${row.project_title ?? 'Project not found'}`
    : capabilityLabel(row.capability);
  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="subtitle1">{who}</Typography>
        <Typography variant="body2">{what}</Typography>
        <Typography variant="body2" color="text.secondary">
          {new Date(row.valid_from).toLocaleString()} to {new Date(row.valid_to).toLocaleString()}
        </Typography>
        {row.ended && <Typography variant="body2">Ended</Typography>}
      </CardContent>
      {!row.ended && (
        <CardActions>
          <Button sx={{ minHeight: 48 }} onClick={onEnd}>
            {panel ? `End appointment of ${who}` : `Revoke capability of ${who}`}
          </Button>
        </CardActions>
      )}
    </Card>
  );
}

/** Research panel and capability decisions of one school (feature 77 FR-031, FR-032). */
export default function ResearchDecisionsPage() {
  const organizationId = useAuth().getCurrentOrganizationId() ?? '';
  const [cursor, setCursor] = useState<string | null>(null);
  const [open, setOpen] = useState<Open>(null);
  const [done, setDone] = useState<string | null>(null);
  const key = ['research-decisions', organizationId];
  const list = useQuery({
    queryKey: [...key, cursor],
    enabled: !!organizationId,
    retry: false,
    gcTime: 0,
    queryFn: () => loadDecisions(organizationId, cursor),
  });
  const choosing = open?.kind === 'appoint' || open?.kind === 'issue';
  const people = useQuery({
    queryKey: ['research-decision-people', organizationId],
    enabled: choosing,
    retry: false,
    gcTime: 0,
    queryFn: () => loadChoices(organizationId, 'person'),
  });
  const projects = useQuery({
    queryKey: ['research-decision-projects', organizationId],
    enabled: open?.kind === 'appoint',
    retry: false,
    gcTime: 0,
    queryFn: () => loadChoices(organizationId, 'project'),
  });
  if (!organizationId) return <Alert severity="info">Select a school to continue.</Alert>;

  const failed = people.error ?? projects.error;
  const ready = people.data && (open?.kind !== 'appoint' || projects.data);
  const act =
    open?.kind === 'end'
      ? endDecision(open.row, organizationId)
      : open && ready
        ? newDecision(open.kind, organizationId, projects.data ?? [], people.data)
        : null;
  const start = (next: Open) => {
    setDone(null);
    setOpen(next);
  };

  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 2 }}>
        Research panels and capabilities
      </Typography>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mb: 2 }}>
        <Button sx={{ minHeight: 48 }} variant="contained" onClick={() => start({ kind: 'appoint' })}>
          Appoint panel member
        </Button>
        <Button sx={{ minHeight: 48 }} variant="outlined" onClick={() => start({ kind: 'issue' })}>
          Issue research capability
        </Button>
      </Stack>
      {done && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {done}: saved.
        </Alert>
      )}
      {choosing && failed && (
        <LoadFailure
          error={failed}
          onRetry={() => {
            void people.refetch();
            if (open?.kind === 'appoint') void projects.refetch();
          }}
        />
      )}
      {list.isPending && <CircularProgress aria-label="Loading" />}
      {list.isError && <LoadFailure error={list.error} onRetry={() => void list.refetch()} />}
      {list.data?.items.length === 0 && (
        <Typography color="text.secondary">No decision is recorded yet.</Typography>
      )}
      <Stack spacing={1}>
        {list.data?.items.map((row) => (
          <DecisionCard key={row.id} row={row} onEnd={() => start({ kind: 'end', row })} />
        ))}
      </Stack>
      {cursor !== null && (
        <Button sx={{ minHeight: 48 }} onClick={() => setCursor(null)}>
          First page
        </Button>
      )}
      {list.data?.next_cursor && (
        <Button sx={{ minHeight: 48 }} onClick={() => setCursor(list.data.next_cursor)}>
          Next page
        </Button>
      )}
      {act && (
        <FieldsDialog
          title={act.title}
          submitLabel={act.title}
          fields={act.fields}
          invalidate={key}
          onClose={() => setOpen(null)}
          onSubmit={async (values, intentId) => {
            await act.send(values, intentId);
            setDone(act.title);
          }}
        />
      )}
    </Box>
  );
}
