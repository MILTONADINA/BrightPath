/**
 * US-86.4 late-arrival semantics. They exist only when the approved session
 * policy version defines them: an absent policy reads "No late policy" and no
 * default grace value is ever pre-filled. Any aggregate consequence is the
 * institution's own wording, recorded only; nothing converts lates to absences.
 */
import { useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DoNotDisturbOn from '@mui/icons-material/DoNotDisturbOn';
import Schedule from '@mui/icons-material/Schedule';
import {
  configureTertiaryLatePolicy,
  fetchTertiaryLatePolicy,
  newTertiaryIntentId,
  type TertiaryConfigureLatePolicyInput,
  type TertiaryLatePolicy,
} from '@/lib/api/tertiary-attendance-decisions-api';
import { TERTIARY_QUERY_OPTIONS, tertiaryKeys, type TertiaryDecisionContext } from './decision-context';
import { PanelEmpty, PanelError, PanelSkeleton } from './TertiaryPanelStates';

export const NO_LATE_POLICY_TEXT = 'No late policy: no grace interval and no late conversion';

export interface LateDraft {
  grace: string;
  meaning: string;
  consequence: string;
}

/** Every field starts empty: there is no platform default grace interval. */
export const EMPTY_LATE_DRAFT: LateDraft = { grace: '', meaning: '', consequence: '' };

export function validateLateDraft(draft: LateDraft): Partial<Record<keyof LateDraft, string>> {
  const errors: Partial<Record<keyof LateDraft, string>> = {};
  const grace = draft.grace.trim();
  if (!grace) errors.grace = 'Enter the grace interval your policy approves';
  else if (!/^\d+$/.test(grace)) errors.grace = 'Enter whole minutes (0 or more)';
  if (!draft.meaning.trim()) errors.meaning = 'Describe what "late" means under this policy';
  else if (draft.meaning.length > 500) errors.meaning = 'Use at most 500 characters';
  if (draft.consequence.length > 1000) errors.consequence = 'Use at most 1000 characters';
  return errors;
}

export function hasLateSemantics(policy: TertiaryLatePolicy): boolean {
  return policy.version_no > 0 && policy.late_semantics_active;
}

export function LatePolicyView({ policy }: { policy: TertiaryLatePolicy }) {
  if (!hasLateSemantics(policy)) {
    return (
      <Alert severity="info" icon={<DoNotDisturbOn />} data-testid="no-late-policy">
        {NO_LATE_POLICY_TEXT}
      </Alert>
    );
  }
  return (
    <Table size="small" aria-label="Approved late policy">
      <TableBody>
        <TableRow>
          <TableCell component="th" scope="row">Policy version</TableCell>
          <TableCell>v{policy.version_no}</TableCell>
        </TableRow>
        <TableRow>
          <TableCell component="th" scope="row">Grace interval</TableCell>
          <TableCell>
            <Schedule fontSize="inherit" aria-hidden /> {policy.grace_interval_minutes} minutes
          </TableCell>
        </TableRow>
        <TableRow>
          <TableCell component="th" scope="row">Meaning of late</TableCell>
          <TableCell>{policy.late_state_meaning}</TableCell>
        </TableRow>
        <TableRow>
          <TableCell component="th" scope="row">Aggregate consequence</TableCell>
          <TableCell>
            {policy.aggregate_consequence
              ? `${policy.aggregate_consequence} (recorded wording only; BrightPath converts nothing)`
              : 'None'}
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
}

export function LatePolicyPanel({ context }: { context: TertiaryDecisionContext }) {
  const queryClient = useQueryClient();
  const id = context.sessionPolicyId;
  const query = useQuery({
    queryKey: tertiaryKeys.latePolicy(id),
    queryFn: () => fetchTertiaryLatePolicy(id),
    enabled: Boolean(id),
    ...TERTIARY_QUERY_OPTIONS,
  });
  const [draft, setDraft] = useState<LateDraft>(EMPTY_LATE_DRAFT);
  const [touched, setTouched] = useState(false);
  const intentRef = useRef(newTertiaryIntentId());

  const mutation = useMutation({
    mutationFn: (input: TertiaryConfigureLatePolicyInput) =>
      configureTertiaryLatePolicy(id, intentRef.current, input),
    onSuccess: (saved) => {
      intentRef.current = newTertiaryIntentId();
      setDraft(EMPTY_LATE_DRAFT);
      setTouched(false);
      queryClient.setQueryData(tertiaryKeys.latePolicy(id), saved);
    },
  });

  const edit = (key: keyof LateDraft, value: string) => {
    intentRef.current = newTertiaryIntentId();
    mutation.reset();
    setDraft((d) => ({ ...d, [key]: value }));
  };

  const errors = validateLateDraft(draft);
  const save = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!query.data || Object.keys(errors).length > 0) return;
    mutation.mutate({
      base_version: query.data.version_no,
      remove: false,
      grace_interval_minutes: Number(draft.grace.trim()),
      late_state_meaning: draft.meaning.trim(),
      ...(draft.consequence.trim() ? { aggregate_consequence: draft.consequence.trim() } : {}),
    });
  };
  const remove = () => {
    if (!query.data) return;
    intentRef.current = newTertiaryIntentId();
    mutation.mutate({ base_version: query.data.version_no, remove: true });
  };
  const err = (key: keyof LateDraft) => (touched ? errors[key] : undefined);

  return (
    <Box component="section" aria-labelledby="tertiary-late-heading">
      <Typography id="tertiary-late-heading" variant="h6" component="h2" gutterBottom>
        Late policy
      </Typography>
      {!id ? (
        <PanelEmpty text="Choose a session policy" hint="Late semantics belong to one approved session policy." />
      ) : query.isPending ? (
        <PanelSkeleton label="late policy" />
      ) : query.isError ? (
        <PanelError error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Stack spacing={2}>
          <LatePolicyView policy={query.data} />
          <Stack component="form" spacing={2} onSubmit={save} noValidate aria-label="Configure late policy">
            <Typography variant="subtitle1" component="h3">Record a new policy version</Typography>
            <TextField
              required
              label="Grace interval (minutes)"
              value={draft.grace}
              onChange={(e) => edit('grace', e.target.value)}
              error={Boolean(err('grace'))}
              helperText={err('grace') ?? 'There is no default. Enter the value your approved policy states.'}
              inputProps={{ inputMode: 'numeric', 'data-testid': 'late-grace-input' }}
            />
            <TextField
              required
              multiline
              minRows={2}
              label="Meaning of late"
              value={draft.meaning}
              onChange={(e) => edit('meaning', e.target.value)}
              error={Boolean(err('meaning'))}
              helperText={err('meaning') ?? ' '}
            />
            <TextField
              multiline
              minRows={2}
              label="Aggregate consequence (optional)"
              value={draft.consequence}
              onChange={(e) => edit('consequence', e.target.value)}
              error={Boolean(err('consequence'))}
              helperText={err('consequence') ?? 'Recorded as your wording only. BrightPath never turns lates into absences.'}
            />
            {mutation.isError && <PanelError error={mutation.error} onRetry={() => void query.refetch()} />}
            {mutation.isSuccess && <Alert severity="success">Saved as policy version v{mutation.data.version_no}.</Alert>}
            <Stack direction="row" spacing={1}>
              <Button type="submit" variant="contained" disabled={mutation.isPending} sx={{ minHeight: 44 }}>
                Save policy version
              </Button>
              {hasLateSemantics(query.data) && (
                <Button color="warning" onClick={remove} disabled={mutation.isPending} sx={{ minHeight: 44 }}>
                  Remove late semantics
                </Button>
              )}
            </Stack>
          </Stack>
        </Stack>
      )}
    </Box>
  );
}
