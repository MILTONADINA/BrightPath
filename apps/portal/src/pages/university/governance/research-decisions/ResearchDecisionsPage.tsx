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
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import BlockIcon from '@mui/icons-material/Block';
import { useAuth } from '@/contexts/AuthContext';
import { FieldsDialog, type Field } from '@/components/governed/FieldsDialog';
import { LoadFailure } from '../research/DraftsList';
import {
  endDecision,
  loadChoices,
  loadDecisions,
  recordDecision,
  type Choice,
  type Decision,
} from './decision-api';

const CAPABILITIES = [
  { value: 'research.ethics.approve', label: 'Approve research ethics' },
  { value: 'research.supervisor.assign', label: 'Assign supervisors' },
  { value: 'research.result.issue', label: 'Issue research results' },
  { value: 'research.examiner.appoint', label: 'Appoint examiners' },
  { value: 'research.grant.issue', label: 'Issue data access grants' },
];

const EVIDENCE: Field[] = [
  { name: 'reason', label: 'Reason', multiline: true },
  { name: 'evidence', label: 'Evidence reference' },
  { name: 'provenance', label: 'Evidence provenance' },
];

const WINDOW: Field[] = [
  { name: 'valid_from', label: 'Valid from (in the future)', type: 'datetime' },
  { name: 'valid_to', label: 'Valid to', type: 'datetime' },
];

const options = (choices: Choice[] | undefined) =>
  (choices ?? []).map((c) => ({ value: c.id, label: c.label }));

const capabilityName = (id: string | null) => CAPABILITIES.find((c) => c.value === id)?.label ?? id;

type Open = { kind: 'appointments' | 'capability-issues' } | { row: Decision };

/** Panel appointments and research capabilities of one school (FR-031, FR-035). */
export default function ResearchDecisionsPage() {
  const organizationId = useAuth().getCurrentOrganizationId();
  const [open, setOpen] = useState<Open | null>(null);
  const key = ['research-decisions', organizationId] as const;
  const decisions = useQuery({
    queryKey: [...key, 'list'],
    enabled: !!organizationId,
    retry: false,
    queryFn: () => loadDecisions(organizationId ?? ''),
  });
  const projects = useQuery({
    queryKey: [...key, 'projects'],
    enabled: !!organizationId,
    retry: false,
    queryFn: () => loadChoices(organizationId ?? '', 'project'),
  });
  const people = useQuery({
    queryKey: [...key, 'people'],
    enabled: !!organizationId,
    retry: false,
    queryFn: () => loadChoices(organizationId ?? '', 'person'),
  });
  if (!organizationId) return <Alert severity="info">Select a school to continue.</Alert>;
  const person: Field = {
    name: 'person',
    label: 'Person',
    type: 'select',
    options: options(people.data),
  };
  const failed = [decisions, projects, people].find((q) => q.isError);
  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 2 }}>
        Research panels and capabilities
      </Typography>
      {failed && <LoadFailure error={failed.error} onRetry={() => void failed.refetch()} />}
      <Stack direction="row" spacing={1} sx={{ mb: 2 }} useFlexGap flexWrap="wrap">
        <Button
          variant="contained"
          sx={{ minHeight: 48 }}
          disabled={!projects.data || !people.data}
          onClick={() => setOpen({ kind: 'appointments' })}
        >
          Appoint to a panel
        </Button>
        <Button
          variant="outlined"
          sx={{ minHeight: 48 }}
          disabled={!people.data}
          onClick={() => setOpen({ kind: 'capability-issues' })}
        >
          Issue a capability
        </Button>
      </Stack>
      {decisions.isLoading && <CircularProgress aria-label="Loading" />}
      {decisions.data?.length === 0 && (
        <Typography color="text.secondary">Nothing has been recorded yet.</Typography>
      )}
      <Stack spacing={1}>
        {(decisions.data ?? []).map((row) => {
          const over = row.ended || Date.parse(row.valid_to) <= Date.now();
          return (
            <Card key={row.id} variant="outlined">
              <CardContent>
                <Typography variant="subtitle1">
                  {row.subject_name ?? 'Name not recorded'}:{' '}
                  {row.action === 'appoint'
                    ? `panel of ${row.project_title ?? 'a project'}`
                    : capabilityName(row.capability)}
                </Typography>
                <Typography variant="body2">
                  {new Date(row.valid_from).toLocaleString()} to{' '}
                  {new Date(row.valid_to).toLocaleString()}
                </Typography>
                <Stack direction="row" spacing={1} alignItems="center">
                  {over ? (
                    <BlockIcon fontSize="small" />
                  ) : (
                    <CheckCircleOutlineIcon fontSize="small" />
                  )}
                  <Typography variant="body2">{over ? 'Ended' : 'Not ended'}</Typography>
                </Stack>
              </CardContent>
              {!over && (
                <CardActions>
                  <Button sx={{ minHeight: 48 }} onClick={() => setOpen({ row })}>
                    {row.action === 'appoint' ? 'End appointment' : 'Revoke capability'}
                  </Button>
                </CardActions>
              )}
            </Card>
          );
        })}
      </Stack>
      {open && 'kind' in open && (
        <FieldsDialog
          title={open.kind === 'appointments' ? 'Appoint to a panel' : 'Issue a capability'}
          submitLabel="Record"
          invalidate={key}
          onClose={() => setOpen(null)}
          fields={[
            open.kind === 'appointments'
              ? {
                  name: 'project',
                  label: 'Project',
                  type: 'select',
                  options: options(projects.data),
                }
              : { name: 'capability', label: 'Capability', type: 'select', options: CAPABILITIES },
            person,
            ...WINDOW,
            ...EVIDENCE,
          ]}
          onSubmit={(v, intentId) => recordDecision(open.kind, organizationId, v, intentId)}
        />
      )}
      {open && 'row' in open && (
        <FieldsDialog
          title={open.row.action === 'appoint' ? 'End appointment' : 'Revoke capability'}
          submitLabel="Record"
          invalidate={key}
          onClose={() => setOpen(null)}
          fields={EVIDENCE}
          onSubmit={(v, intentId) => endDecision(organizationId, open.row, v, intentId)}
        />
      )}
    </Box>
  );
}
